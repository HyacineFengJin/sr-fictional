// SRE / SRZ · both spellings lower to the same nodes. Source is always data.
function srError(node,message){
 const t=node.at??node
 throw Object.assign(new Error(t.file+':'+t.line+':'+t.col+' · '+message),{srLocated:true})
}
function srLex(file,source){
 if(typeof source!=='string'||source.length>200000)throw Error(file+' · 单文件限 20 万字符')
 const toks=[],pattern=/\s+|\/\/[^\n]*|"(?:[^"\\\r\n]|\\.)*"|[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?%?|[\p{L}_][\p{L}\p{N}_]*|\.\.\.|\?\?=|\?\?|\?\.|\+\+|--|==|!=|>=|<=|\+=|-=|\*=|\/=|%=|->|&&|\|\||[{}()[\];,:.+*\/?<>=!%-]|[≥≤≠×÷]/uy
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
     toks.push({at,kind,v,raw,offset:pos})
   }
   const lines=raw.split('\n')
   line+=lines.length-1;col=lines.length>1?lines.at(-1).length+1:col+raw.length
   pos+=raw.length
   if(toks.length>30000)srError(at,'文件过长')
 }
 toks.push({at:{file,line,col},kind:'end',v:'<end>'})
 return toks
}
function srParse(file,source,visit){
 const ts=srLex(file,source)
 let i=0,depth=0
 const peek=()=>ts[i],next=()=>ts[i++]
 const is=(...names)=>['id','symbol'].includes(peek().kind)&&names.includes(peek().v)
 const eat=(...names)=>{
   if(!is(...names))return null
   const t=next()
   visit?.(t,...names)
   return t
 }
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
 const props={命途:'path',path:'path',属性:'element',element:'element',名称:'name',name:'name',联动身份:'identity',identity:'identity',秘技:'techName',technique:'techName',说明:'coverage',coverage:'coverage'}
 const uses=[]
 while(eat('use','引用'))uses.push({at:ts[i-1].at,name:id()})
 const t=need('library','库','role','角色','path','命途')
 const kind=['library','库'].includes(t.v)?'library':['role','角色'].includes(t.v)?'role':'path'
 const name=id(),key=kind==='role'?text():name
 const extending=eat('extends','继承')
 const builtinId=extending&&peek().kind==='text'?text():null
 const parent=extending&&builtinId===null?id():null
 if(builtinId!==null&&kind!=='role')srError(t,'只有角色可以继承内置脚本')
 const members=[],sections=[],gear=[]
 const skills={...moves,天赋:'talent',talent:'talent',欢愉技:'show',show:'show',忆灵技:'memoSkill',memoSkill:'memoSkill',忆灵天赋:'memoTalent',memoTalent:'memoTalent'}
 const slot=()=>{
   if(peek().kind==='text')return text()
   const t=peek(),key=id()
   if(!Object.hasOwn(skills,key))srError(t,'未知技能槽 '+key)
   return skills[key]
 }
 const values=()=>list('{','}',()=>{const at=peek().at,name=id();need(':');return {at,name,n:number()}})
 // Equipment is project data, independent of library exports and battle callbacks.
 // Preserve field locations and duplicates for cross-module validation by srGearDeclarations.
 function equipment(k,at){
   const idAt=peek().at,id=text(),nameAt=peek().at,name=text(),fields=[]
   need('{')
   while(!eat('}')){
     const field=peek(),at=field.at
     if(eat('description','描述','说明')){
       fields.push({at,k:'description',valueAt:peek().at,value:text()})
     }else if(k==='relicSet'&&eat('slot','部位')){
       const valueAt=peek().at
       let value
       if(eat('outer','外圈'))value='outer'
       else if(eat('inner','内圈'))value='inner'
       else srError(peek(),'套装部位需要 outer / 外圈 或 inner / 内圈')
       fields.push({at,k:'slot',valueAt,value})
     }else if(k==='lightcone'&&eat('path','命途')){
       fields.push({at,k:'path',valueAt:peek().at,value:text()})
     }else if(eat('panel','常驻')){
       const countAt=peek().at,count=k==='relicSet'?number():0
       if(k==='relicSet'&&!['2','4'].includes(ts[i-1].raw))srError(countAt,'套装常驻需要件数 2 或 4')
       const values=list('{','}',()=>{
         const at=peek().at,name=typed('id','常驻属性')
         need(':')
         if(k==='lightcone'){
           need('rankParam','叠影参数')
           const valueAt=peek().at
           if(!/^[1-9]\d*$/.test(peek().raw))srError(valueAt,'叠影参数从 1 开始编号')
           return {at,name,valueAt,index:number()}
         }
         const sign=eat('-')?-1:1,valueAt=peek().at
         if(!peek().raw?.endsWith('%'))srError(valueAt,'套装常驻属性需要百分数，如 12%')
         return {at,name,valueAt,n:sign*number()}
       })
       if(!values.length)srError(at,'常驻属性不能为空')
       fields.push({at,k:'panel',count,countAt,values})
     }else if(k==='lightcone'&&eat('baseStats','基础属性')){
       fields.push({at,k:'baseStats',values:list('{','}',()=>{
         const at=peek().at,name=typed('id','白值属性')
         need(':')
         const valueAt=peek().at
         if(peek().raw?.endsWith('%'))srError(peek(),'光锥白值不能用百分数')
         return {at,name,valueAt,n:number()}
       })})
     }else if(k==='lightcone'&&eat('rank','叠影')){
       const indexAt=peek().at
       if(!/^\d+$/.test(peek().raw))srError(peek(),'叠影等级需要 1 至 5 的整数')
       const index=number(),values=list('{','}',()=>{
         const at=peek().at,sign=eat('-')?-1:1
         return {at,n:sign*number()}
       })
       fields.push({at,k:'rank',indexAt,index,values})
     }else srError(field,'未知的'+(k==='lightcone'?'光锥':'套装')+'字段 '+field.v)
   }
   return {k,at,idAt,id,nameAt,name,fields,end:ts[i-1].at}
 }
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
   if(is('lightcone','光锥','relicSet','遗器套装','套装')){
     if(kind!=='library'||section)srError(token,'光锥和遗器套装只能在库顶层声明')
     const cone=eat('lightcone','光锥')
     if(!cone)need('relicSet','遗器套装','套装')
     gear.push(equipment(cone?'lightcone':'relicSet',at))
     continue
   }
   if(eat('battle','战斗规则')){
     if(!['role','library'].includes(kind)||section)srError(token,'战斗规则只能在角色或库内直接声明')
     const parsed=srBattleParse(ts,i,visit)
     m={k:'battle',members:parsed.members,end:parsed.end.at};i=parsed.next
   }
   else if(eat('参数','paramValue')){const name=id();need('=');m={k:'constant',name,n:number()}}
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
     let start,precision
     while(true){
       const opt=peek()
       if(eat('start','初始')){
         if(start!==undefined)srError(opt,'重复声明资源初始值 '+name)
         start=number()
       }else if(eat('precision','精度')){
         if(precision!==undefined)srError(opt,'重复声明资源精度 '+name)
         precision=number()
       }else break
     }
     m={k:'resource',name,cap,start:start??0,precision:precision??0,label:peek().kind==='text'?text():name}
   }
   else if(eat('status','状态')){
     const name=id();need('cap','上限');const cap=number()
     need('turns','持续');const turns=number()
     m={k:'status',name,cap,turns,values:list('{','}',()=>{
       const at=peek().at,name=id();need(':')
       return {at,name,n:(eat('-')?-1:1)*number()}
     })}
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
 return {file,at:t.at,kind,name,key,uses,parent,builtinId,members,sections,gear}
}

// Routines use the same lexer, locations and bilingual keyword visitor as
// the declarative layer. Parsing creates only data, including for closures.
function srBattleParse(ts,from,visit){
 let i=from,depth=0
 const peek=(n=0)=>ts[i+n]||ts[ts.length-1],next=()=>ts[i++]
 const is=(...keys)=>['id','symbol'].includes(peek().kind)&&keys.includes(peek().v)
 function eat(...keys){
   if(!is(...keys))return
   const t=next()
   if(keys.length===2&&t.kind==='id')visit?.(t,...keys)
   return t
 }
 const need=(...keys)=>eat(...keys)||srError(peek(),'战斗规则需要 '+keys.join(' / ')+'，读到 '+peek().v)
 const word=()=>peek().kind==='id'?next().v:srError(peek(),'需要名称')
 const key=()=>['id','text','number'].includes(peek().kind)?String(next().v):srError(peek(),'需要字段名')
 const start=()=>{if(++depth>78)srError(peek(),'战斗规则嵌套过深')}
 function group(open,close,read){
   start()
   need(open)
   const list=[]
   if(!is(close))do{list.push(read())}while(eat(',')&&!is(close))
   need(close);depth--
   return list
 }
 function pattern(allowDefault=true){
   const at=peek().at
   let p
   if(eat('...'))p={k:'rest',at,name:word()}
   else if(is('['))p={k:'unpack',at,items:group('[',']',()=>pattern())}
   else if(is('{')){
     p={k:'pickFields',at,items:group('{','}',()=>{
       const at=peek().at,name=word()
       let value
       if(eat(':'))value=pattern()
       else{
         value={k:'binding',at,name}
         if(eat('='))value.fallback=expr()
       }
       return {at,name,value}
     })}
   }else p={k:'binding',at,name:word()}
   if(allowDefault&&eat('='))p.fallback=expr()
   return p
 }
 const parameters=()=>group('(',')',()=>pattern())
 function lambda(at){
   const params=parameters(),body=block()
   return {at,k:'lambda',params,body,end:ts[i-1].at}
 }
 function record(){
   const at=peek().at
   const items=group('{','}',()=>{
     const at=peek().at
     if(eat('...'))return {k:'spread',at,x:expr()}
     if(is('get','读取')&&peek(1).kind==='id'&&peek(2).v==='('){
       eat('get','读取')
       const name=word(),x=lambda(at)
       if(x.params.length)srError(at,'动态字段不能有参数')
       return {k:'getter',at,key:name,x}
     }
     if(is('set','写入')&&peek(1).kind==='id'&&peek(2).v==='('){
       eat('set','写入')
       const name=word(),x=lambda(at)
       if(x.params.length!==1||x.params[0].k==='rest')srError(at,'写入动态字段需要一个参数')
       return {k:'setter',at,key:name,x}
     }
     if(eat('[')){
       const index=expr()
       need(']');need(':')
       return {k:'pair',at,index,x:expr()}
     }
     const name=key()
     const x=eat(':')?expr():is('(')?lambda(at):{k:'var',at,name}
     return {k:'pair',at,key:name,x}
   })
   return {at,k:'record',items,end:ts[i-1].at}
 }
 const precedence={'=':1,'+=':1,'-=':1,'*=':1,'/=':1,'%=':1,'??=':1,
   '??':3,'||':4,'&&':5,'==':6,'!=':6,'<':7,'>':7,'<=':7,'>=':7,'+':8,'-':8,'*':9,'/':9,'%':9}
 function arg(){
   const at=peek().at
   return eat('...')?{at,k:'spread',x:expr()}:expr()
 }
 function expr(min=1){
   start()
   const t=peek(),at=t.at
   let a
   if(eat('(')){a=expr();need(')')}
   else if(is('{'))a=record()
   else if(is('['))a={at,k:'list',items:group('[',']',arg)}
   else if(eat('fn','函数'))a=lambda(at)
   else if(eat('!','-','+','++','--'))a={at,k:'prefix',op:t.v,x:expr(10)}
   else if(t.kind==='number'||t.kind==='text'){next();a={at,k:'value',v:t.v}}
   else if(eat('true','真'))a={at,k:'value',v:true}
   else if(eat('false','假'))a={at,k:'value',v:false}
   else if(eat('null','空值'))a={at,k:'value',v:null}
   else if(eat('undefined','未定义'))a={at,k:'value',v:undefined}
   else a={at,k:'var',name:word()}
   const steps=[]
   while(true){
     const t=peek()
     if(steps.length>100)srError(t,'取值路径过长')
     const soft=!!eat('?.')
     if(is('('))steps.push({k:'invoke',at:t.at,soft,args:group('(',')',arg)})
     else if(eat('[')){
       const x=expr()
       need(']')
       steps.push({k:'access',at:t.at,soft,x})
     }else if(soft||eat('.'))steps.push({k:'access',at:t.at,soft,name:word()})
     else break
   }
   if(steps.length)a={at,k:'chain',x:a,steps}
   if(peek().at.line===ts[i-1].at.line&&is('++','--'))a={at,k:'postfix',op:next().v,x:a}
   for(let n=0;;n++){
     if(n>100)srError(peek(),'表达式过长')
     if(min<=2&&eat('?')){
       const yes=expr()
       need(':')
       a={at,k:'choice',test:a,yes,no:expr()}
       continue
     }
     const op=peek(),p=op.kind==='symbol'?precedence[op.v]:undefined
     if(!p||p<min)break
     next()
     a={at:op.at,k:p===1?'assign':'op',op:op.v,x:a,y:expr(p===1?1:p+1)}
   }
   depth--
   return a
 }
 function block(){
   start();need('{')
   const body=[]
   while(!eat('}')){
     if(eat(';'))continue
     body.push(statement())
   }
   depth--
   return body
 }
 function branch(at){
   start()
   const test=expr(),yes=block()
   let no=[]
   if(eat('else','否则')){
     const nextIf=eat('if','若')
     no=nextIf?[branch(nextIf.at)]:block()
   }
   depth--
   return {k:'branch',at,test,yes,no}
 }
 function routine(at,kind){
   const name=word(),x=lambda(at)
   return {...x,at,k:'routine',kind,name}
 }
 function binding(at){
   const dest=pattern(false)
   const x=eat('=')?expr():null
   return {k:'let',at,dest,x}
 }
 function statement(){
   const t=peek(),at=t.at
   if(eat('let','令'))return binding(at)
   if(eat('fn','函数'))return routine(at,'fn')
   if(eat('if','若'))return branch(at)
   if(eat('for','遍历')){
     const dest=pattern(false)
     need('in','属于')
     return {k:'each',at,dest,x:expr(),body:block()}
   }
   if(eat('repeat','重复')){
     const x=expr(),dest=eat('as','记为')?pattern(false):null
     return {k:'times',at,x,dest,body:block()}
   }
   if(eat('while','循环'))return {k:'while',at,test:expr(),body:block()}
   if(eat('try','尝试')){
     const body=block()
     need('finally','最终')
     return {k:'ensure',at,body,always:block()}
   }
   if(eat('return','返回'))return {k:'return',at,x:expr()}
   if(eat('stop','结束'))return {k:'return',at,x:null}
   if(eat('continue','继续'))return {k:'continue',at}
   if(eat('break','跳出'))return {k:'break',at}
   if(eat('delete','删除'))return {k:'delete',at,x:expr()}
   if(is('{'))return {k:'block',at,body:block()}
   return {k:'exec',at,x:expr()}
 }
 const members=[],moves={basic:'普攻',skill:'战技',ultimate:'终结技',enhanced:'强化战技',show:'欢愉技'}
 need('{')
 while(!is('}')){
   if(eat(';'))continue
   const t=peek(),at=t.at
   let member
   if(eat('fn','函数'))member=routine(at,'fn')
   else if(eat('hook','响应'))member=routine(at,'hook')
   else if(eat('let','令'))member=binding(at)
   else if(eat('data','数据')){
     const name=word()
     need('=')
     member={at,k:'data',name,x:expr()}
   }else if(eat('system','系统'))member={at,k:'system',name:peek().kind==='text'?next().v:null,x:record()}
   else{
     const slot=Object.keys(moves).find(k=>is(k,moves[k]))
     if(!slot)srError(t,'未知的战斗声明 '+t.v)
     eat(slot,moves[slot])
     if(peek().kind!=='text')srError(peek(),'需要招式名称')
     member={at,k:'move',slot,name:next().v,x:record()}
   }
   member.end=ts[i-1].at
   members.push(member)
 }
 const end=need('}')
 return {members,end,next:i}
}
