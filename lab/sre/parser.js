// SRE / SRZ · both spellings lower to the same nodes. Source is always data.
function srError(node,message){
 const t=node.at??node
 throw Object.assign(new Error(t.file+':'+t.line+':'+t.col+' · '+message),{srLocated:true})
}
function srLex(file,source){
 if(typeof source!=='string'||source.length>200000)throw Error(file+' · 单文件限 20 万字符')
 const toks=[],pattern=/\s+|\/\/[^\n]*|"(?:[^"\\\r\n]|\\.)*"|[0-9]+(?:\.[0-9]+)?%?|[\p{L}_][\p{L}\p{N}_]*|==|!=|>=|<=|\+=|-=|->|&&|\|\||[{}(),:.+*\/?<>=!%-]|[≥≤≠×÷]/uy
 const math={'≥':'>=','≤':'<=','≠':'!=','×':'*','÷':'/','且':'&&','或':'||','and':'&&','or':'||','not':'!','非':'!'}
 let pos=0,line=1,col=1
 while(pos<source.length){
   const at={file,line,col},m=pattern.exec(source)
   if(!m)srError(at,'无法识别的字符或未闭合文本 '+source[pos])
   const raw=m[0]
   if(!/^\s|^\/\//u.test(raw)){
     let kind='symbol',v=Object.hasOwn(math,raw)?math[raw]:raw
     if(raw.startsWith('"')){
       try{v=JSON.parse(raw)}catch{srError(at,'字符串转义错误')}
       kind='text'
     }else if(/^\d/.test(raw)){
       kind='number';v=raw.endsWith('%')?Number(raw.slice(0,-1))/100:Number(raw)
       if(raw.endsWith('%')&&/[0-9]/.test(source[pos+raw.length]||''))srError(at,'取余运算符两侧请留空格')
       if(!Number.isFinite(v))srError(at,'数字超出范围')
     }else if(/^[\p{L}_]/u.test(v)){
       if(v in Object.prototype||['prototype','then'].includes(v))srError(at,'保留名称 '+v)
       kind='id'
     }
     toks.push({at,kind,v})
   }
   const lines=raw.split('\n')
   line+=lines.length-1;col=lines.length>1?lines.at(-1).length+1:col+raw.length
   pos+=raw.length
   if(toks.length>30000)srError(at,'文件过长')
 }
 toks.push({at:{file,line,col},kind:'end',v:'<end>'})
 return toks
}
function srParse(file,source){
 const ts=srLex(file,source)
 let i=0,depth=0
 const peek=()=>ts[i],next=()=>ts[i++]
 const is=(...names)=>['id','symbol'].includes(peek().kind)&&names.includes(peek().v)
 const eat=(...names)=>is(...names)?next():null
 const need=(...names)=>eat(...names)??srError(peek(),'此处需要 '+names.join(' / ')+'，读到 '+peek().v)
 const typed=(kind,label)=>peek().kind===kind?next().v:srError(peek(),'此处需要'+label+'，读到 '+peek().v)
 const id=()=>typed('id','名称'),text=()=>typed('text','双引号文本'),number=()=>typed('number','数值')
 const enter=()=>{if(++depth>80)srError(peek(),'嵌套过深')}
 function list(left,right,read){
   need(left);const result=[]
   if(!is(right))do{result.push(read())}while(eat(',')&&!is(right))
   need(right);return result
 }
 const args=()=>list('(',')',()=>{
   const at=peek().at
   let name
   if(peek().kind==='id'&&ts[i+1]?.v===':'){name=id();need(':')}
   return {at,name,value:expr()}
 })
 const priorities={'||':1,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6}
 function expr(min=0){
   enter()
   const t=peek(),at=t.at
   let a
   if(eat('(')){a=expr();need(')')}
   else if(eat('-','!'))a={at,k:'unary',op:t.v,x:expr(7)}
   else if(t.kind==='number'||t.kind==='text'){next();a={at,k:'lit',v:t.v}}
   else if(eat('true','真','false','假'))a={at,k:'lit',v:['true','真'].includes(t.v)}
   else{
     const name=id()
     a=is('(')?{at,k:'call',name,args:args()}:{at,k:'ref',name}
   }
   let ops=0
   while(true){
     if(++ops>120)srError(peek(),'表达式过长')
     if(eat('.')){const at=peek().at;a={at,k:'field',x:a,name:id()};continue}
     const p=peek().kind==='symbol'?priorities[peek().v]:0
     if(!p||p<=min)break
     const op=next()
     a={at:op.at,k:'binary',op:op.v,x:a,y:expr(p)}
   }
   if(!min&&eat('?')){const x=expr();need(':');a={at,k:'if',test:a,x,y:expr()}}
   depth--
   return a
 }
 function block(){
   enter();need('{');const out=[]
   while(!eat('}')){
     const at=peek().at
     if(eat('let','令')){const name=id();need('=');out.push({at,k:'let',name,x:expr()})}
     else if(eat('if','若','如果'))out.push({at,k:'if',test:expr(),yes:block(),no:eat('else','否则')?block():[]})
     else if(eat('for','遍历')){const name=id();need('in','属于');out.push({at,k:'for',name,x:expr(),body:block()})}
     else if(eat('repeat','重复')){
       const count=expr();eat('次');const name=eat('as','记为')?id():null
       out.push({at,k:'repeat',count,name,body:block()})
     }
     else if(eat('attack','攻击')){
       const tag=text(),enhanced=eat('enhanced','强化')?(is('(')?expr():{at,k:'lit',v:true}):{at,k:'lit',v:false}
       out.push({at,k:'attack',tag,enhanced,body:block()})
     }
     else if(eat('queue','排队')){
       const kind=text(),label=expr(),priority=eat('priority','优先级')?number():20
       out.push({at,k:'queue',kind,label,priority,body:block()})
     }
     else if(eat('emit','发出'))out.push({at,k:'emit',name:id(),args:args()})
     else if(eat('return','返回'))out.push({at,k:'return',x:expr()})
     else if(eat('stop','结束'))out.push({at,k:'stop'})
     else if(peek().kind==='id'&&['=','+=','-='].includes(ts[i+1]?.v)){
       const name=id(),op=next().v;out.push({at,k:'set',name,op,x:expr()})
     }else{
       const x=expr()
       if(x.k!=='call')srError(x,'需要调用、赋值或控制语句')
       out.push({at,k:'call',x})
     }
   }
   depth--;return out
 }
 const params=()=>list('(',')',()=>{const at=peek().at,name=id();need(':');return {at,name,type:id()}})
 const moves={普攻:'basic',战技:'skill',强化战技:'enhanced',终结技:'ultimate',basic:'basic',skill:'skill',enhanced:'enhanced',ultimate:'ultimate'}
 const props={命途:'path',path:'path',属性:'element',element:'element',名称:'name',name:'name',秘技:'techName',technique:'techName',说明:'coverage',coverage:'coverage'}
 const uses=[]
 while(eat('use','引用'))uses.push({at:ts[i-1].at,name:id()})
 const t=need('library','库','role','角色','path','命途')
 const kind=['library','库'].includes(t.v)?'library':['role','角色'].includes(t.v)?'role':'path'
 const name=id(),key=kind==='role'?text():name
 const extending=eat('extends','继承')
 const builtinId=extending&&peek().kind==='text'?text():null
 const parent=extending&&builtinId===null?id():null
 if(builtinId!==null&&(kind!=='role'||builtinId!==key))srError(t,'内置脚本只能由同编号角色继承')
 const members=[],sections=[]
 const skills={...moves,天赋:'talent',talent:'talent'}
 const slot=()=>{const t=peek(),key=id();return skills[key]??srError(t,'未知技能槽 '+key)}
 const values=()=>list('{','}',()=>{const at=peek().at,name=id();need(':');return {at,name,n:number()}})
 function declarations(section=null){
 need('{')
 while(!eat('}')){
   const token=peek(),at=token.at
   let m
   const group={星魂:'rank',eidolon:'rank',天赋:'talent',talent:'talent',额外能力:'trace',trace:'trace',秘技:'tech',technique:'tech'}
   if(token.kind==='id'&&Object.hasOwn(group,token.v)&&(!['technique','秘技'].includes(token.v)||ts[i+2]?.v==='{')){
     if(section||kind!=='role')srError(token,'请在角色顶层声明能力')
     next()
     const category=group[token.v],index=category==='rank'?number():null,title=text()
     const sectionInfo={at,category,index,title}
     sections.push(sectionInfo)
     if(category==='tech')members.push({at,k:'prop',name:'techName',value:title})
     declarations(sectionInfo)
     continue
   }
   if(eat('参数','paramValue')){const name=id();need('=');m={k:'constant',name,n:number()}}
   else if(eat('修正','override')){const name=id();need('=');m={k:'override',name,n:number()}}
   else if(eat('技能参数','skillColumn'))m={k:'column',code:text(),index:number(),values:list('{','}',number)}
   else if(eat('成长','scaling'))m={k:'scale',name:id(),slot:slot(),values:list('{','}',number)}
   else if(eat('加级','boost'))m={k:'boost',slot:slot(),n:number()}
   else if(eat('基础属性','baseStats'))m={k:'base',values:values()}
   else if(eat('小行迹','minor'))m={k:'minor',name:text(),stat:id(),n:number()}
   else if(eat('公开','export')){need('函数','fn');m={k:'fn',published:true,name:id(),params:params(),type:'void',body:block()}}
   else if(eat('fn','函数'))m={k:'fn',name:id(),params:params(),type:eat('->')?id():'void',body:block()}
   else if(eat('resource','资源')){
     const name=id();need('cap','上限');const cap=number()
     m={k:'resource',name,cap,start:eat('start','初始')?number():0,label:peek().kind==='text'?text():name}
   }
   else if(eat('signal','信号'))m={k:'signal',name:id(),params:params(),limit:eat('cap','上限')?number():null}
   else if(eat('on','当')){
     const name=id(),params=is('(')?list('(',')',id):[]
     m={k:'on',name,params,body:block()}
   }
   else if(eat('setup','入场'))m={k:'setup',body:block()}
   else if(eat('passive','被动')){need('(');const name=id();need(')');m={k:'passive',name,body:block()}}
   else if(eat('clock','行动条')){
     const name=text();need('speed','速度');m={k:'clock',name,speed:expr(),body:block()}
   }
   else if(eat('energy','能量')){const max=number();need('start','初始');m={k:'energy',max,start:number()}}
   else if(eat('stats','面板'))m={k:'stats',values:list('{','}',()=>{const at=peek().at,name=id();need(':');return {at,name,n:number()}})}
   else if(token.kind==='id'&&Object.hasOwn(props,token.v)){next();m={k:'prop',name:props[token.v],value:text()}}
   else if(token.kind==='id'&&Object.hasOwn(moves,token.v)){
     next()
     const slot=moves[token.v],name=text()
     const ready=eat('when','可用')?expr():null
     m={k:'move',slot,name,ready,body:block()}
   }
   else srError(token,'未知定义 '+token.v)
   if(section&&!['passive','setup','on','override','boost'].includes(m.k))srError(token,'能力内部允许入场、被动、事件、参数修正及星魂加级')
   members.push({at,...m,section})
 }
 }
 declarations()
 if(peek().kind!=='end')srError(peek(),'每份文件仅允许一个顶层定义')
 return {file,at:t.at,kind,name,key,uses,parent,builtinId,members,sections}
}
