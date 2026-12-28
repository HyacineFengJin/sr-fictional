// Readback is a pure projection of the syntax tree. It never runs an author's
// callbacks. Unknown combat values stay symbolic. Only a bounded set of literal
// arithmetic, rank, and trace lookups can become numbers in the player text.
const srReadback=(()=>{
 const api=srAPI()
 const slots={basic:'普攻',skill:'战技',enhanced:'强化战技',ultimate:'终结技',talent:'天赋',tech:'秘技',trace:'额外能力',memoSkill:'忆灵技',memoTalent:'忆灵天赋',show:'欢愉技'}
 const slotFor=kind=>Object.keys(slots).find(k=>slots[k]===kind)
 const stats={atk:'攻击力',def:'防御力',hp:'生命上限',spd:'速度',cr:'暴击率',cd:'暴击伤害',el:'欢愉度',be:'击破特攻',err:'能量恢复效率',dmg:'造成的伤害',pen:'抗性穿透',ignore:'无视防御',vul:'受到的伤害',healing:'治疗量',ehr:'效果命中',effectRes:'效果抵抗',efficiency:'弱点击破效率',defDown:'减防'}
 const keyOf=s=>api.statKey(s)||s
 Object.assign(stats,{hpPct:'生命上限',atkPct:'攻击力',defPct:'防御力',spdPct:'速度',slow:'减速效果',fatigue:'疲软效果',shieldBonus:'护盾量',aggro:'受击权重'})
 const statName=s=>{
   const key=keyOf(s)
   if(/^[物风火冰雷量虚]/.test(key)){
     if(/ResDown$/.test(key))return key.slice(0,-7)+'属性抗性降低效果'
     if(['物理','风','火','冰','雷','量子','虚数'].includes(key))return key+'属性伤害'
   }
   return own(stats,key)??key
 }
 const statSuffix=s=>['hp','atk','def','spd'].includes(keyOf(s))?'点':'%'
 function flatStatChange(stat,value){
   const k=keyOf(stat)
   const inverted=own({defDown:'防御力',slow:'速度',fatigue:'造成的伤害'},k)||(k.endsWith('ResDown')?k.slice(0,-7)+'属性抗性':null)
   const change=inverted?-value:value
   return (inverted||statName(stat))+(change<0?'降低':'提高')+fmt(Math.abs(value))+statSuffix(stat)
 }
 // A resource may retain six decimal places. A literal increment can be
 // smaller still, so don't round it to zero before explaining the write.
 const fmt=n=>Number.isFinite(n)?String(+n.toFixed(10)||n):'未知'
 const percent=n=>fmt(n*100)+'%'
 const fallback='请查看源码'
 const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined
 const clip=(s,n=256)=>s.length>n?s.slice(0,n)+'…':s
 const wrap=s=>'【'+s+'】'
 const fullStop=s=>s&&!/[。！？]$/.test(s)?s+'。':s
 const labels=map=>{
   const names=new Map(),out=new Map()
   for(const [k,v] of map){
     if(!names.has(v))names.set(v,k)
     out.set(k,names.get(v))
   }
   return out
 }
 const refs=labels(api.refs),events=labels(api.events)
 const fields=new Map([...api.fields].map(([t,m])=>[t,labels(m)]))
 const resourceUnit=d=>d?.precision>0?'点':'层'
 const resourceValue=d=>d?.precision>0?'数值':'层数'
 function resourceNumber(d,n){
   const scale=10**(d.precision||0)
   return fmt(api.resourceTicks(n,scale)/scale)
 }
 function resourceText(d,shared){
   const unit=resourceUnit(d),precision=d.precision||0
   const init='初始'+resourceNumber(d,d.start)+unit+'，上限'+resourceNumber(d,d.cap)+unit+'。'
   const policy=precision>0?'每次变动先将结果四舍五入至'+precision+'位小数，超出上限的部分计为溢出量。':''
   const name=d.label!==d.name?'资源名为「'+d.name+'」。':''
   return init+policy+(shared?'由全队共享。':'')+name
 }
 const eventLabels={
   attack:{类别:'攻击类别'},entry:{目标集:'新入场的敌人'},
   controlEvent:{单位:'受控目标',来源:'控制来源',已阻止:'本次控制已被阻止',名称:'控制名称',持续回合:'控制持续回合数'},
   incomingEvent:{单位:'受击目标',来源:'攻击来源',当前伤害:'本段当前伤害',有盾:'目标持有护盾'},
   lethalEvent:{单位:'濒危目标',来源:'伤害来源',已阻止:'目标已获救',恢复值:'本次恢复的生命值'},
   statusEvent:{单位:'施加者',目标:'状态持有者',名称:'状态名称',到期:'状态自然到期',原因:'变化原因'},
   resourceEvent:{名称:'资源名',标签:'显示名称',单位:'写入者',触发者:'触发者',命途:'所属命途',共享:'全队共享',同项目:'属于本项目',原值:'变化前的数值',现值:'变化后的数值',变化量:'实际变化量',上限:'资源上限',精度:'保留的小数位数',溢出:'溢出量'},
   targetEvent:{目标:'被指定的友方'},enemyAttack:{目标集:'受到攻击的目标'},
   gain:{实际:'实际回能',固定:'本次属于固定回能'},spEvent:{实际:'实际恢复的战技点数'},
   heal:{实际:'实际治疗量'},hit:{形式:'伤害形式',标签:'明细标签'}
 }
 function resourcePredicate(op,a,b){
   const is=op==='=='?'为':op==='!='?'不为':''
   if(is&&typeof b.v==='string'){
     if(a.field==='名称')return '资源名'+is+'「'+b.t+'」'
     if(a.field==='标签')return '显示名称'+is+wrap(b.t)
     if(a.field==='命途')return b.v?'所属命途'+is+'「'+b.t+'」':op==='=='?'由角色独立持有':'由命途共享'
   }
   if(is&&typeof b.v==='boolean'&&a.inverse)return (op==='==')===b.v?a.t:a.inverse
   if(a.field==='现值'&&b.eventType==='resourceEvent'&&b.field==='上限'){
     if(op==='=='||op==='>=')return '达到上限'
     if(op==='!='||op==='<')return '未达到上限'
   }
   if(a.field==='变化量'&&b.v===0&&['>','<'].includes(op))return op==='>'?'资源增加':'资源减少'
   if(a.field==='溢出'&&b.v===0&&['>','!=','==','<='].includes(op))return ['>','!='].includes(op)?'有溢出':'未溢出'
   if(a.field==='现值'&&op==='=='&&b.v===0)return '资源清零'
 }
 function highlighted(text){
   // Escape each source fragment before wrapping it. In particular, never apply
   // number highlighting to an HTML entity or to the generated markup itself.
   const fragments=String(text).split(/(【[^【】\n]{1,90}】|[+−-]?\d+(?:\.\d+)?%?)/g)
   return fragments.map((t,i)=>i%2?(t[0]==='【'?'<strong>'+esc(t)+'</strong>':'<em>'+esc(t)+'</em>'):esc(t)).join('')
 }
 function fromBook(s,nums){
   return String(s.text||'').replace(/#\{series_ref_skill_desc:[^}]+\}/g,'详见对应命途的升格效果。').replace(/#(\d+)\[(?:i|f\d*)\](%)?/g,(_,i,p)=>{
     const n=nums[i-1]
     return n==null?'〔参数待补〕':p?percent(n):fmt(n)
   })
 }
 const binary={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b,'%':(a,b)=>a%b,
   '>':(a,b)=>a>b,'<':(a,b)=>a<b,'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b,
   '&&':(a,b)=>a&&b,'||':(a,b)=>a||b}
 const relation={'>':'高于','<':'低于','>=':'至少为','<=':'不超过','==':'为','!=':'不为','&&':'且','||':'或'}
 const symbol={'+':' + ','-':' − ','*':' × ','/':' ÷ ','%':' 取余 ',...relation}
 const priority={'||':1,'&&':2,'==':3,'!=':3,'>':4,'<':4,'>=':4,'<=':4,'+':5,'-':5,'*':6,'/':6,'%':6}
 const inverse={'>':'<=','<':'>=','>=':'<','<=':'>','==':'!=','!=':'=='}
 const num=(v,t)=>({v:Number.isFinite(v)?v:undefined,t:t??fmt(v),pct:percent(v),p:9})
 const word=(t,type='')=>({t:clip(String(t)),type,p:9})
 const lit=v=>typeof v==='number'?num(v):{...word(typeof v==='boolean'?(v?'真':'假'):v),v:typeof v==='string'?clip(v):v}
 const known=a=>a?.v!=null
 const group=t=>'（'+t+'）'
 const term=(a,pct=false,p=0)=>{
   if(!a)return '？'
   const t=pct?(a.pct??group(a.t+' × 100')+'%'):a.t
   return a.p<p?group(t):t
 }
 function ordered(node,fn,values){
   if(!fn)return values
   const result=[]
   node.args.forEach((a,i)=>{
     const pos=a.name?fn.params.findIndex(p=>(p.names||[p.name]).includes(a.name)):i
     if(pos>=0)result[pos]=values[i]
   })
   return result
 }
 // Approved short readings are valid only for an unchanged piece of source.
 // Compare trees instead of checking a character ID, file name, or display
 // name. Growth tables, overrides and the active element still come from the
 // current draft. Editing any related helper restores the full rule traversal.
 const shapes=new WeakMap()
 function shape(d){
   if(!shapes.has(d))shapes.set(d,JSON.stringify(d,(key,x)=>key==='at'?undefined:x))
   return shapes.get(d)
 }
 function shortForms(owners){
   const canonical=new Map(),matches=new Map()
   function same(file,name,scope){
     const src=own(DATA.srLib,file)??own(DATA.srNative,file)??own(DATA.srExamples,file)
     if(typeof src!=='string')return false
     if(!canonical.has(file)){
       const ast=parse(file,src)
       canonical.set(file,new Map(ast.members.filter(x=>x.k==='fn').map(x=>[x.name,x])))
     }
     const ref=canonical.get(file).get(name),def=scope.get(name)
     if(!ref||!def)return false
     if(!matches.has(def))matches.set(def,shape(def)===shape(ref))
     return matches.get(def)
   }
   return (fn,names=[],library=false)=>{
     const scope=owners.get(fn)
     if(!scope)return false
     const isLibrary=library||fn.name==='精英优先重排'||fn.name==='敌方优先组'
     const file=isLibrary?(fn.name==='consumeAll'?'Combat.sre':'战斗.srz'):
       fn.at.file.endsWith('.sre')&&own(DATA.srNative,'1401.sre')?'1401.sre':'大黑塔.srz'
     return [fn.name,...names].every(n=>same(file,n,scope))
   }
 }
 function symbolic(ctx,roots){
   let remaining=1050,partial=false
   const anchors=[],stack=new Set(),notes=new Set(),statuses=new Set(),meters=new Set()
   const memo=a=>{if(a?.at)anchors.push(a.at)}
   const omit=()=>{partial=true;return '…'}
   const safe=(s,n=160)=>{if(s.length<=n)return s;partial=true;return clip(s,n)}
   const cost=depth=>depth<32&&--remaining>=0&&--ctx.capacity.left>=0
   const operation=(op,a,b)=>{
     if(known(a)&&known(b)){
       const res=binary[op](a.v,b.v)
       if((typeof res!=='number'||Number.isFinite(res))&&String(res).length<180)return lit(res)
     }
     if(op==='&&'){if(a.v===true)return b;if(a.v===false||b.v===false)return lit(false);if(b.v===true)return a}
     if(op==='||'){if(a.v===false)return b;if(a.v===true||b.v===true)return lit(true);if(b.v===false)return a}
     if((op==='+'||op==='-')&&b.v===0)return a
     if(op==='+'&&a.v===0)return b
     if((op==='*'||op==='/')&&b.v===1)return a
     if(op==='*'&&(a.v===0||b.v===0))return num(0)
     if(op==='*'&&a.v===1)return b
     if(op==='*'&&a.scale&&typeof b.v==='number')return operation('*',a.scale[0],num(a.scale[1]*b.v))
     if(op==='/'&&a.sheetPercent&&b.v===100)return {...word(a.t+'（按百分比）'),ratioStat:a.t}
     if(a.eventType==='resourceEvent'){
       const label=resourcePredicate(op,a,b)
       if(label)return word(label)
     }
     if(op==='=='||op==='!='){
       const yes=op==='==',is=yes?'为':'不为'
       if(a.field==='支付资源'&&b.v==='sp')return word(yes?'实际消耗战技点':'使用其他资源代替战技点')
       if(a.eventType==='statusEvent'&&a.field==='原因'){
         const label=own({consume:'消耗层数',remove:'移除状态',refresh:'再次施加',apply:'首次施加',expire:'自然到期'},b.v)
         if(label)return word('变化原因'+is+label)
       }
       if(a.eventType==='statusEvent'&&a.field==='名称')return word('变动状态'+is+wrap(b.t))
       if(a.stacks&&a.statusCap===b.v&&known(b))return word(a.stacks+(yes?'已叠满':'未叠满'))
     }
     if(a.hitCount&&b.v===0&&['>','!=','=='].includes(op))return word(op==='=='?'未命中目标':'命中目标')
     if(op==='-'&&a.field==='原层数'&&b.field==='现层数')return word('减少的层数')
     const p=priority[op],r=p+(op==='-'||op==='/'||op==='%'?1:0)
     const pctRight=op==='*'&&typeof a.v!=='number'&&!!b.pct
     let t=term(a,false,p)+symbol[op]+term(b,false,r),pct
     if(op==='*'&&b.v>0&&b.v<=1&&a.type==='stat')t=a.t+'的'+b.pct
     if(op==='*'&&a.v>0&&a.v<=1&&b.type==='stat')t=b.t+'的'+a.pct
     if(op==='*'&&b.v>0&&b.v<1&&(a.stacks||a.ratioStat))t=b.pct+' × '+(a.ratioStat||a.t)
     if(op==='+'||op==='-'||op==='*'||op==='/')pct=safe(term(a,!pctRight,p)+symbol[op]+term(b,op==='+'||op==='-'||pctRight,r))
     if(a.type==='rank'&&op==='>=')t='星魂达到'+b.t+'阶'
     if(a.field==='生命'&&a.owner===b.fractionOfMax)t=a.owner+'的生命值'+symbol[op]+'生命上限的'+percent(b.ratio)
     if(a.field==='生命'&&a.owner===b.fractionOfMax&&b.ratio===0.5&&relation[op])t=a.owner+'的生命值'+symbol[op]+'50%'
     const scale=op==='*'&&typeof b.v==='number'?[a,b.v]:undefined
     const fractionOfMax=a.field==='生命上限'&&(op==='*'||op==='/')&&typeof b.v==='number'?a.owner:undefined
     return {t:safe(t),pct,p,scale,fractionOfMax,ratio:fractionOfMax?(op==='*'?b.v:1/b.v):undefined}
   }
   const eventField={单位:'行动者',目标:'命中目标',目标集:'命中的目标',类别:'招式类别',伤害类型:'伤害类型',属于攻击:'该伤害来自攻击',原生命:'受到伤害前的生命值'}
   function expr(x,scope,depth){
     if(!x||!cost(depth))return word(omit())
     const sub=node=>expr(node,scope,depth+1)
     switch(x.k){
       case 'lit':return lit(x.v)
       case 'ref':{
         if(scope.vars.has(x.name))return scope.vars.get(x.name)
         const def=scope.defs.get(x.name)
         if(def)memo(def)
         if(def?.k==='resource'){
           meters.add(def)
           return {...word(wrap(def.label)+resourceValue(def),'resource'),resource:def}
         }
         if(def?.k==='status'){
           statuses.add(def)
           return {...word(def.name,'status'),status:def}
         }
         if(def&&ctx.values.has(def))return lit(ctx.values.get(def))
         const label=refs.get(x.name)||x.name
         if(label==='星魂')return {...num(ctx.rank,'星魂'),type:'rank'}
         return word(label,api.refs.get(x.name)?.type)
       }
       case 'field':{
         const b=sub(x.x),fieldsOf=fields.get(b.type),f=fieldsOf?.get(x.name)||x.name
         const type=api.fields.get(b.type)?.get(x.name)?.type
         if(b.status){
           if(f==='名称')return lit(b.status.name)
           if(f==='上限')return num(b.status.cap)
           if(f==='持续')return num(b.status.turns)
         }
         if(f==='星魂'&&b.t==='自身')return num(ctx.rank)
         if(b.event){
           if(b.type==='hit'&&f==='自定义')return word('本段为自定义伤害',type)
           const label=own(own(eventLabels,b.type),f)||own(eventField,f)||f
           const inverse=b.type==='resourceEvent'?own({共享:'由角色独立持有',同项目:'属于其他项目'},f):
             f==='已阻止'?(b.type==='controlEvent'?'本次控制尚未被阻止':'目标尚未获救'):
             b.type==='incomingEvent'&&f==='有盾'?'目标未持有护盾':null
           return {...word(label,type),field:f,eventType:b.type,inverse}
         }
         const stat=['生命上限','生命','白值攻击','白值速度','白值防御','白值生命','能量','能量上限','韧性','护盾'].includes(f)
         const names={白值攻击:'基础攻击力',白值速度:'基础速度',白值防御:'基础防御力',白值生命:'基础生命值',生命:'生命值'}
         const flags={精英:'为精英',冻结:'处于冻结状态',已击破:'处于弱点击破状态',我方:'属于我方'}
         if(own(flags,f))return word(b.t+flags[f],type)
         return {...word(b.t+(b.t==='自身'?'':'的')+(own(names,f)||f),stat?'stat':type),owner:b.t,field:f}
       }
       case 'binary':return operation(x.op,sub(x.x),sub(x.y))
       case 'unary':{
         const a=sub(x.x)
         if(known(a))return lit(x.op==='!'?!a.v:-a.v)
         if(x.op==='!'&&a.inverse)return word(a.inverse)
         return {t:safe((x.op==='!'?'不满足':'−')+term(a,false,7)),p:7}
       }
       case 'if':{
         const test=sub(x.test)
         if(known(test))return sub(test.v?x.x:x.y)
         const a=sub(x.x),b=sub(x.y)
         if(known(a)&&a.v===b.v)return a
         const render=p=>safe(test.t+'时为'+term(a,p)+'，否则为'+term(b,p))
         return {t:render(false),pct:render(true),p:0,choice:{test,a,b}}
       }
       case 'call':{
         const {name,def,args}=callInfo(x,scope,depth+1)
         const [a,b,c]=args
         const target=a?.t||'目标',list=target,effect=b?.t||'状态'
         if(def){
           if(name==='敌方优先组'&&ctx.short(def))return word(list+'（有精英时仅选精英）','group')
           const body=def.body
           if(!stack.has(def)&&body?.at(-1)?.k==='return'&&body.slice(0,-1).every(n=>n.k==='let')){
             stack.add(def)
             const frame=bind(def,args,scope)
             for(const n of body.slice(0,-1))frame.vars.set(n.name,expr(n.x,frame,depth+1))
             const value=expr(body.at(-1).x,frame,depth+1)
             stack.delete(def)
             return value
           }
           partial=true
         }
         switch(name){
           case '主目标':return word('指定敌方单体','unit')
           case '指定敌方':return word(list==='敌方全体'?'指定敌方单体':'从'+list+'中选定的敌方单体','unit')
           case '指定友方':return word(['我方全体','可选友方'].includes(list)?'指定我方单体':'从'+list+'中选定的我方单体','unit')
           case '随机目标':return word(list==='敌方全体'?'随机敌方单体':'从'+list+'中随机选取的目标','unit')
           case '随机数':return word('随机数')
           case '等级':return ctx.level(a?.v)
           case '行迹':return ctx.param(a?.v,b?.v,c?.v??0,memo)
           case '属性值':
           case '可转化属性':{
             const prefix=name==='可转化属性'?'可转化的':target==='自身'?'':'的'
             return {...word(target+prefix+statName(b?.t),'stat'),sheetPercent:statSuffix(b?.t)==='%'}
           }
           case '层数':case '来源层数':
           case '状态层数':{
             const source=c?.t??'自身'
             const prefix=c||name==='状态层数'?source+'为'+(source==='自身'&&target==='自身'?'自己':target)+'施加的':target+'持有的'
             const label=prefix+wrap(effect)
             return {...word(label+'层数'),stacks:label,statusCap:b?.status?.cap,target,effect,source}
           }
           case '状态回合':
           case '剩余回合':return word((c?c.t+'为'+target+'施加的':target+'的')+wrap(effect)+'剩余回合数')
           case '有资源':return word(target+'拥有资源'+wrap(effect))
           case '资源值':return word(target+'的'+wrap(effect)+'数量')
           case '持有':return word(target+'持有'+wrap(effect))
           case '自身来源':return word(target+'持有自身施加的'+wrap(effect))
           case '弱点':return word(target+'具有'+effect+'属性弱点')
           case '已解锁':return word('已解锁'+wrap(target))
           case '存在':return word(a?.exists||target+'存在')
           case '数量':return {...word((list==='敌方全体'?'敌方':list==='我方全体'?'我方':list==='命中的目标'?'命中目标':list)+'数量'),hitCount:a?.eventType==='attack'&&a?.field==='目标集'}
           case '包含':return word(['敌方全体','我方全体'].includes(list)?effect+'属于'+list.slice(0,2):list+'中包含'+effect)
           case '存活':return word(list==='我方全体'?'存活的我方全体':list+'中仍存活的目标','group')
           case '精英':return word(list+'中的精英目标','group')
           case '同命途':return word((list==='我方全体'?'我方':list+'中')+'的「'+effect+'」角色','group')
           case '同属性':return word(list+'中的'+effect+'属性目标','group')
           case '按编号':{
             const role=ctx.roles?.get(effect)
             const label=role?'「'+role+'」':'编号为'+effect+'的目标'
             if(!c?.v&&['我方全体','存活的我方全体','可选友方'].includes(list)){
               const present=list==='存活的我方全体'?'在场且存活':list==='可选友方'?'可被指定':'在场'
               return {...word(list+'中的'+label,'group'),first:label,exists:label+present}
             }
             return word(list+'中的'+label+(c?.v?'（含派生角色）':''),'group')
           }
           case '排除':return word(list+'中除'+effect+'外的目标','group')
           case '按生命比例':return {...word('按生命比例升序排列的'+list,'group'),first:list+'中生命比例最低的目标'}
           case '按层排序':return {...word('按'+wrap(effect)+'层数降序排列的'+list+(c?.v?'（优先精英）':''),'group'),first:list+'中'+wrap(effect)+'层数最高的目标'+(c?.v?'（优先精英）':'')}
           case '层数快照':return word(list+'各自的'+wrap(effect)+'层数快照','numbers')
           case '取值':return word(list+'的第'+(typeof b?.v==='number'?b.v+1:group(term(b)+' + 1'))+'项')
           case '相邻':return word(effect+'及与其相距不超过'+term(c)+'个位置的目标','group')
           case '取第':return a?.first&&b?.v===0?{...word(a.first,'unit'),exists:a.exists}:word(list+'中第'+(typeof b?.v==='number'?b.v+1:group(term(b)+' + 1'))+'名目标','unit')
           case '最小':
           case '最大':{
             const isMin=name==='最小'
             if(known(a)&&known(b))return num((isMin?Math.min:Math.max)(a.v,b.v))
             if(known(a)||known(b))return word((known(a)?b.t:a.t)+group((isMin?'上限':'下限')+(known(a)?a.t:b.t)))
             return word('取'+target+'与'+effect+'中较'+(isMin?'小':'大')+'者')
           }
           case '向下取整':return known(a)?num(Math.floor(a.v)):word(group(target)+'向下取整')
         }
         if(!api.methods.has(x.name))partial=true
         return word(name+group(args.map(a=>a?.t).join('、')))
       }
       default:return word(omit())
     }
   }
   function callInfo(x,scope,depth){
     const f=api.methods.get(x.name),def=!f?scope.defs.get(x.name):null
     memo(def)
     const args=ordered(x,f||(def?.k==='fn'?def:null),x.args.map(a=>expr(a.value,scope,depth+1)))
     return {name:f?.names[0]||x.name,def,args}
   }
   function bind(def,args,scope){
     const vars=new Map(def.params.map((p,i)=>[p.name,args[i]??word(p.name,p.type)]))
     return {...scope,vars,defs:ctx.owners.get(def)??scope.defs}
   }
   function logFields(x,scope,depth){
     const fieldsSeen=new Set()
     function visit(n,level){
       if(!n||!cost(level))return
       if(n.k==='field')fieldsSeen.add(expr(n,scope,level+1).t)
       else if(n.k==='binary'){visit(n.x,level+1);visit(n.y,level+1)}
     }
     visit(x.args[0]?.value,depth)
     return fieldsSeen.size?'仅记录'+[...fieldsSeen].join('、'):'仅写入战斗记录'
   }
   function action(x,scope,depth){
     const {name,def,args}=callInfo(x,scope,depth)
     if(def?.body){
       const linked=ctx.owners.get(def)
       const n=key=>{const d=linked.get(key);memo(d);return ctx.values.get(d)}
       if(['消耗全部','consumeAll'].includes(name)&&ctx.short(def,[],true)){
         return '消耗'+term(args[0])+'身上由自身施加的全部'+wrap(term(args[1]))
       }
       if(name==='精英优先重排'&&ctx.short(def)){
         return '将'+term(args[0])+'的'+wrap(term(args[1]))+'按层数从高到低重新分配，优先分配给精英目标'
       }
       if(name==='施加'&&ctx.short(def,['解读','写入'])&&n('解读上限')!=null){
         memo(linked.get('解读'));memo(linked.get('写入'))
         notes.add('【解读】仅对存活目标生效，最多叠加'+n('解读上限')+'层。按实际增加的层数触发【新增解读】')
         const amount=term(args[1],false,1)
         return '对'+term(args[0])+'施加'+(amount.endsWith('层数')?group(amount):amount)+'层【解读】'
       }
       if(name==='施放战技'&&typeof args[0]?.v==='boolean'&&ctx.short(def,['解读','最高','施加','写入','双智识'])){
         const enhanced=args[0].v,raw=enhanced?'强化倍率':'普通倍率'
         const deps=['解读上限',raw,...(enhanced?['终段倍率','主目标每层','其他每层','周围计入比例','满层增伤','重置层数']:[])]
         // These two helpers come from the author's imported combat library.
         const unchanged=['回能','层数最高者'].every(x=>ctx.short(linked.get(x),[],true))
         if(unchanged&&deps.every(k=>n(k)!=null)){
           for(const k of ['解读','施加','写入','回能','最高','层数最高者','双智识'])memo(linked.get(k))
           const kind=ctx.element+'属性伤害'
           let line='消耗1个战技点。对指定敌方单体发动3段攻击，后两段依次向两侧扩展1、2个位置。每段造成等同于自身攻击力'+percent(n(raw))+'的'+kind+'，削韧5点。首段后对存活的主目标施加1层【解读】'
           if(enhanced){
             const around=n('周围计入比例')
             line+='。最后对敌方全体额外造成等同于自身攻击力'+percent(n('终段倍率'))+'的'+kind+'，削韧5点。按攻击前主目标的【解读】层数计入'+
               (around?'，另计入主目标及相邻目标中最高层数的'+percent(around):'')+'。每层使终段对主目标、其他目标的倍率分别提高'+percent(n('主目标每层'))+'、'+percent(n('其他每层'))+'，我方至少有2名「智识」角色时该提升翻倍'
             if(n('满层增伤'))line+='。计入层数达到'+n('解读上限')+'层时，本次伤害提高'+n('满层增伤')+'%'
             line+='。攻击后将存活主目标的【解读】重置至'+n('重置层数')+'层，触发【强化结束】'
           }
           return line+'。自身恢复30点能量'
         }
       }
       if(stack.has(def)||stack.size>=6){partial=true;return '调用'+wrap(name)+'，'+fallback}
       stack.add(def)
       const text=render(def.body,bind(def,args,scope),depth+1)
       stack.delete(def)
       return text
     }
     const at=(i,asPercent=false,p=0)=>term(args[i],asPercent,p)
     const target=at(0),label=at(1),amount=at(2)
     const amountWithUnit=(i,unit='')=>at(i,false,1)+unit
     const scaled=(base,ratio)=>{
       if(!args[base])return '自身攻击力'+at(ratio,true,7)
       if(args[base].type==='stat')return at(base)+at(ratio,true,7)
       return at(base,false,6)+' × '+at(ratio,!!args[ratio]?.pct,7)
     }
     const stat=(i,j)=>{
       if(typeof args[j]?.v==='number')return flatStatChange(at(i),args[j].v)
       const suffix=statSuffix(at(i)),value=at(j,false,1)
       return statName(at(i))+'提高'+value+(suffix==='点'&&value.endsWith('%')?'':suffix)
     }
     const fixed=i=>args[i]?.v===true?'固定':args[i]&&!known(args[i])?group(at(i)+'时固定回能'):''
     switch(name){
       case '记录':return scope.logOnly?logFields(x,scope,depth):''
       case '阻止控制':return '阻止本次控制'
       case '降低受伤':return '使本段当前伤害降低'+at(1,true,7)
       case '抵挡伤害':return '抵挡本段伤害中的'+at(1,false,7)+'点'
       case '免于倒下':return '使目标免于倒下并恢复至'+at(1,false,7)+'点生命值'
       case '行动名称':return ''
       case '伤害':{
         const opt=[]
         if(args[6])opt.push('视为'+at(6)+'伤害')
         if(args[3]&&args[3].v!==0)opt.push('削韧'+amountWithUnit(3,'点'))
         if(args[4]&&args[4].v!==0){
           const rule=args[4].choice
           if(rule?.b.v===0){
             const label=rule.test.t.replaceAll(target,'该目标')
             opt.push('若'+label+'，本次伤害提高'+term(rule.a,false,1)+'%')
           }else opt.push('伤害提高'+amountWithUnit(4,'%'))
         }
         if(args[5]&&args[5].v!==0)opt.push('无视'+amountWithUnit(5,'%')+'防御力')
         if(args[10]?.v===false)opt.push('无法暴击')
         else if(args[10]&&!known(args[10]))opt.push('仅在'+at(10)+'时可暴击')
         if(args[11]?.v!==false&&args[11])opt.push((known(args[11])?'':at(11)+'时')+'无视弱点')
         const element=args[9]?at(9):ctx.element
         const extra=args[7]?.v?'附加':''
         if(args[7]&&!known(args[7]))opt.push(at(7)+'时为附加伤害')
         return '对'+target+'造成等同于'+scaled(8,1)+'的'+(element?element+'属性':'')+extra+'伤害'+(opt.length?'，'+opt.join('，'):'')
       }
       case '自定义伤害':{
         const element=args[10]?at(10):ctx.element,extra=args[8]?.v?'附加':''
         const effects=[]
         if(args[7])effects.push('视为'+at(7)+'伤害')
         if(args[8]&&!known(args[8]))effects.push(at(8)+'时为附加伤害')
         if(args[9]&&args[9].v!==0)effects.push('削韧'+amountWithUnit(9,'点'))
         if(args[11]&&args[11].v!==0)effects.push('无视'+amountWithUnit(11,'%')+'防御力')
         if(args[12]&&args[12]?.v!==false)effects.push((known(args[12])?'':at(12)+'时')+'无视弱点')
         if(args[6]?.v===false)effects.push('无法暴击')
         else if(args[6]&&!known(args[6]))effects.push('仅在'+at(6)+'时可暴击')
         const hit='对'+target+'造成等同于'+scaled(2,3)+'的'+(element?element+'属性':'')+wrap(label)+extra+'伤害'
         const factor=args[5]?at(5,false,6):'1'
         const factorText=known(args[5])||!args[5]?'增益因子 × '+factor:'增益因子为'+factor
         return [hit,...effects].join('，')+'。'+factorText+'，不自动计入一般增伤和属性增伤'
       }
       case '真实伤害':return '对'+target+'造成等同于'+scaled(1,2)+'的真实伤害'
       case '指向友方':return '将'+target+'指定为'+label+'的'+(args[2]?.v?'群体':'单体')+'目标'
       case '支付战技点':return '消耗1个战技点'
       case '恢复战技点':return '恢复'+amountWithUnit(0,'个战技点')
       case '恢复能量':return (target==='自身'?'自身':'为'+target)+fixed(2)+'恢复'+at(1,false,7)+'点能量'
       case '行动提前':return '使'+target+'的行动提前'+amountWithUnit(1,'%')
       case '立即行动':return '使'+target+'立即行动'
       case '额外回合':return '使'+target+'获得1个额外回合'
       case '标记战利品':return '标记'+amountWithUnit(0,'个战利品')
       case '提高':return (scope.subject?scope.subject+(['dmg','vul'].includes(keyOf(target))?'':'的'):'')+stat(0,1)
       case '治疗':return '为'+target+'恢复'+amountWithUnit(1,'点生命值')
       case '消耗生命':return '使'+target+'消耗'+amountWithUnit(1,'点生命值')
       case '提供护盾':return '为'+target+'提供'+amountWithUnit(1,'点护盾')+wrap(at(3))+'，持续'+amount+'回合'
       case '削韧':return '对'+target+(args[2]?.v?'无视弱点':'')+'削韧'+amountWithUnit(1,'点')+(args[2]&&!known(args[2])?'，'+at(2)+'时无视弱点':'')
       case '植入弱点':return '为'+target+'植入'+label+'属性弱点，持续'+amount+'回合'
       case '写入层数':return '将'+target+'的'+wrap(label)+'设为'+amount+'层，上限'+at(3)+'层'
       case '增益':return '使'+target+'获得'+wrap(label)+'，'+stat(3,4)+'，持续'+amount+'回合'+(args[5]?.v?'，该数值不可再次转化':'')
       case '施加状态':{
         const status=args[1]?.status||scope.defs.get(label)
         return (target==='自身'?'自身获得':'对'+target+'施加')+(args[2]?amount:1)+'层'+wrap(label)+(status?.at?.file===ctx.file?statusInfo(status):'')
       }
       case '消耗层数':{
         const count=args[2]
         if(count?.stacks&&count.target===target&&count.effect===label&&count.source==='自身'){
           return '消耗'+target+'身上由自身施加的全部'+wrap(label)
         }
         return '消耗'+target+'的'+(count?amount:1)+'层'+wrap(label)
       }
       case '移除状态':return '移除'+target+'的'+wrap(label)
       default:partial=true;return '调用'+wrap(name)+'，'+fallback
     }
   }
   function condition(x,scope,depth,invert=false){
     if(!cost(depth))return word(omit())
     if(x.k==='unary'&&x.op==='!')return condition(x.x,scope,depth+1,!invert)
     if(invert&&x.k==='binary'&&inverse[x.op])return expr({...x,op:inverse[x.op]},scope,depth+1)
     if(invert&&x.k==='binary'&&(x.op==='||'||x.op==='&&')){
       return operation(x.op==='||'?'&&':'||',condition(x.x,scope,depth+1,true),condition(x.y,scope,depth+1,true))
     }
     const val=expr(x,scope,depth+1)
     return invert?known(val)?lit(!val.v):word(val.inverse||'不满足'+group(val.t)):val
   }
   // A common counter pattern pays out once for each full threshold and
   // carries the remainder forward. Only fold it when both divisors agree.
   function counter(nodes,i,scope){
     const sum=nodes[i],write=nodes[i+1]
     if(sum.x.op!=='+'||write?.k!=='set'||write.op!=='='||write.x.op!=='%')return
     const counter=scope.defs.get(write.name),n=write.x.y
     if(counter?.k!=='resource'||counter.precision>0||sum.x.x?.k!=='ref'||sum.x.x.name!==counter.name||write.x.x?.name!==sum.name)return
     if(n.k!=='lit'||!Number.isInteger(n.v)||n.v<1||counter.cap<n.v-1)return
     let j=i+2
     while(nodes[j]?.k==='call'&&api.methods.get(nodes[j].x.name)?.names[0]==='记录')j++
     const loop=nodes[j],count=loop?.count
     if(loop?.k!=='repeat'||loop.name||count?.k!=='call'||api.methods.get(count.name)?.names[0]!=='向下取整')return
     const div=count.args[0]?.value
     if(div?.op!=='/'||div.x?.k!=='ref'||div.x.name!==sum.name||div.y?.k!=='lit'||div.y.v!==n.v)return
     return {counter,threshold:n.v,body:loop.body,end:j}
   }
   // Fold conjunctive filters at the start of a resource listener. An OR,
   // a side-effecting expression, or two different tests for the same field
   // stays in the ordinary conditional renderer, preserving its actual scope.
   function resourceListener(d){
     const event=d.params[0],rules=new Map(),aliases=fields.get('resourceEvent')
     const field=x=>x?.k==='field'&&x.x.k==='ref'&&x.x.name===event?aliases?.get(x.name):null
     function capture(node,negated,out,level=0){
       if(!cost(level))return false
       if(node.k==='unary'&&node.op==='!')return capture(node.x,!negated,out,level+1)
       if(node.op===(negated?'||':'&&'))return capture(node.x,negated,out,level+1)&&capture(node.y,negated,out,level+1)
       const bool=field(node),key=bool||field(node.x)
       if(!key||out.has(key))return false
       const op=negated?inverse[node.op]:node.op
       const y=node.y,v=y?.k==='lit'?y.v:undefined
       if((key==='共享'||key==='同项目')&&(bool||typeof v==='boolean'&&['==','!='].includes(op))){
         out.set(key,bool?!negated:v===(op==='=='))
       }else if(['名称','标签','命途'].includes(key)&&typeof v==='string'&&op==='=='&&v)out.set(key,v)
       else if(['触发者','单位'].includes(key)&&op==='=='&&y?.k==='ref'&&refs.get(y.name)==='自身')out.set(key,'自身')
       else if(key==='原值'&&op==='<'&&field(y)==='上限')out.set(key,'变化前未满')
       else if(key==='现值'&&['==','>='].includes(op)&&field(y)==='上限')out.set(key,'达到上限')
       else if(key==='现值'&&op==='=='&&v===0)out.set(key,'清零')
       else if(key==='变化量'&&v===0&&['>','<'].includes(op))out.set(key,op==='>'?'增加':'减少')
       else if(key==='溢出'&&v===0&&['>','!='].includes(op))out.set(key,'有溢出')
       else return false
       return true
     }
     let body=d.body
     while(body[0]?.k==='if'&&!body[0].no.length){
       const next=body[0],guard=next.yes.length===1&&next.yes[0].k==='stop'&&body.length>1
       if(!guard&&body.length!==1)break
       const out=new Map(rules)
       if(!capture(next.test,guard,out))break
       for(const [key,v] of out)rules.set(key,v)
       body=guard?body.slice(1):next.yes
     }
     if(!rules.size)return {body,prefix:'资源数值变化后，'}
     const get=k=>rules.get(k)
     const project=get('同项目'),shared=get('共享'),actor=get('触发者'),unit=get('单位')
     const id=get('名称'),name=get('标签'),path=get('命途')
     const ownMeter=shared===false&&unit&&project!==false
     const meter=ownMeter&&id?ctx.defs.get(id):null
     const local=meter?.k==='resource'&&!ctx.paths.has(meter)
     const label=local?meter.label:id
     const who=project===true?(ownMeter?'本项目中，':'本项目的'):project===false?'其他项目的':''
     const type=ownMeter?'自身的'+(label?'':'个人资源'):shared===true?'共享资源':shared===false?'个人资源':'资源'
     const from=path?'「'+path+'」命途的':''
     const subject=who+from+type+(label?wrap(label):'')+(name&&name!==label?group('显示名'+wrap(name)):'')
     const checks=[]
     if(actor&&unit&&!ownMeter)checks.push('由自身触发并写入')
     else if(unit&&!ownMeter)checks.push('由自身写入')
     else if(actor)checks.push('由自身触发')
     if(get('原值')&&get('现值')!=='达到上限')checks.push(get('原值'))
     let result=get('现值')||get('变化量')||'数值变化'
     if(local&&result==='达到上限'){
       memo(meter)
       result='达到'+resourceNumber(meter,meter.cap)+resourceUnit(meter)+'上限'
     }
     if(get('现值')&&get('变化量')&&!(get('现值')==='达到上限'&&get('变化量')==='增加'||get('现值')==='清零'&&get('变化量')==='减少')){
       checks.push('数值'+get('变化量'))
     }
     if(get('溢出'))checks.push('有溢出')
     const prefix=subject+result+'时，'+(checks.length?'若'+checks.join('且')+'，':'')
     return {body,prefix,local}
   }
   function onEvent(trigger,e,body){
     if(!body)return ''
     if(e?.key==='beforeControl')return '控制命中后、生效前，'+body
     if(e?.key==='beforeHurt')return '受击时，在护盾吸收伤害前，'+body
     if(e?.key==='lethal')return '友方即将倒下时，'+body
     if(e?.key==='spent'&&body.startsWith('若实际消耗战技点，')){
       const effects=body.slice('若实际消耗战技点，'.length)
       return '我方每实际消耗1个战技点，'+effects
     }
     if(e?.key==='attackEnd'){
       if(body.startsWith('若行动者属于我方且命中目标，'))return '我方每次攻击结束时，若命中至少1个目标，'+body.slice('若行动者属于我方且命中目标，'.length)
       const hit=body.match(/^若行动者为自身且(攻击类别不为追加攻击且)?命中目标，(且)?/)
       if(hit)return (hit[1]?'自身的非追加攻击':'自身攻击')+'命中目标后，'+(hit[2]?'若':'')+body.slice(hit[0].length)
     }
     if(e?.key==='damage'){
       const custom=body.match(/^若行动者为自身且本段为自定义伤害且伤害形式为([^，]+)，/)
       if(custom)return '自身造成'+wrap(custom[1])+'形式的自定义伤害时，'+body.slice(custom[0].length)
     }
     if(e?.key==='srStatusChange'){
       const spent=body.match(/^若状态持有者为自身且施加者为(「[^「」]+」|自身)且变动状态为(【[^【】]+】)，且变化原因为消耗层数且减少的层数为(\d+)，/)
       if(spent)return '自身的'+spent[3]+'层'+spent[2]+'被'+spent[1]+'一次性消耗时，'+body.slice(spent[0].length)
     }
     return trigger+(/后$/.test(trigger)?'，':'时，')+body
   }
   function logsOnly(nodes,level=0){
     return level<20&&nodes?.every(d=>d.k==='let'||d.k==='stop'||
       d.k==='call'&&api.methods.get(d.x.name)?.names[0]==='记录'||
       d.k==='if'&&logsOnly(d.yes,level+1)&&logsOnly(d.no,level+1))
   }
   function render(nodes,inherited,depth=0,joined=false){
     if(!nodes?.length)return ''
     if(!cost(depth))return omit()
     const scope={...inherited,vars:new Map(inherited.vars)}
     const read=x=>expr(x,scope,depth+1),sub=(list,next={},chain=false)=>render(list,{...scope,...next},depth+1,chain)
     const bindVar=(k,v)=>new Map(scope.vars).set(k,v)
     const pieces=[]
     for(let i=0;i<nodes.length;i++){
       const d=nodes[i]
       if(!cost(depth)){pieces.push(omit());break}
       let text=''
       switch(d.k){
         case 'let':{
           scope.vars.set(d.name,read(d.x))
           const step=counter(nodes,i,scope)
           if(step){
             const delta=read(d.x.y)
             const label=wrap(step.counter.label)
             const value=scope.vars.get(d.name)
             scope.vars.set(d.name,{...value,t:'结算前的'+value.t})
             text=label+'增加'+term(delta,false,1)+'，每累计'+step.threshold+resourceUnit(step.counter)+'触发1次，余量保留。'+sub(step.body)
             i=step.end
           }
           break
         }
         case 'setup':{
           const b=sub(d.body)
           if(b)text='进入战斗时，'+b
           break
         }
         case 'passive':{
           const b=sub(d.body,{subject:'受影响目标',vars:bindVar(d.name,word('受影响目标','unit'))})
           text=b.replace(/^若受影响目标为自身，受影响目标/,'自身').replace(/^若受影响目标的命途为([^，]+)，受影响目标/,'我方「$1」角色')
           break
         }
         case 'on':{
           const e=api.events.get(d.name),signal=scope.defs.get(d.name),vars=new Map(scope.vars)
           const trigger=e?(events.get(d.name)||d.name):wrap(d.name)+'触发'
           for(const [i,n] of d.params.entries()){
             const param=signal?.params?.[i]
             vars.set(n,{...word(param?.name??n,e?.types?.[i]||param?.type),event:!!e})
           }
           const logOnly=logsOnly(d.body)
           if(e?.types?.[0]==='resourceEvent'){
             const {prefix,body,local}=resourceListener(d)
             const b=sub(body,{vars,logOnly},true)
             if(b){
               text=prefix+b
               if(!ctx.resourceNoted){
                 notes.add('初始化或实际数值未变时不触发')
                 ctx.resourceNoted=true
               }
               if(!local&&text.includes('溢出')&&!ctx.overflowNoted){
                 notes.add('溢出量指按指定精度处理后超出上限的部分')
                 ctx.overflowNoted=true
               }
             }
           }else text=onEvent(trigger,e,sub(d.body,{vars,logOnly}))
           break
         }
         case 'attack':{
           const b=sub(d.body,{attack:d.tag})
           const label=d.tag!==scope.tag?'发动'+wrap(d.tag)+'攻击，':''
           if(b)text=label+b
           break
         }
         case 'queue':{
           const b=sub(d.body,{tag:d.kind})
           text='触发'+d.kind+wrap(read(d.label).t)+(b?'，'+b:'')
           break
         }
         case 'clock':text='以'+read(d.speed).t+'点速度独立行动。行动时，'+sub(d.body);break
         case 'for':{
           const list=read(d.x).t
           const b=sub(d.body,{vars:bindVar(d.name,word('该目标','unit'))})
           if(!b)break
           const single=d.body.at(-1)?.k==='call'&&d.body.slice(0,-1).every(x=>x.k==='let')&&!b.includes('。')
           if(single&&/^(对|为|使|将|移除)该目标/.test(b))text=b.replace('该目标',()=>list)
           else text='对'+list+'逐一结算，'+b
           break
         }
         case 'repeat':{
           const count=read(d.count),b=sub(d.body,{vars:d.name?bindVar(d.name,word('本段序号减1')):scope.vars},true)
           text='重复'+term(count,false,1)+'次'+(b?'，每次'+b:'')
           break
         }
         case 'if':{
           // A guard that returns from this scope can be read as a positive
           // condition. A nested loop's early exit still ends the outer call.
           const guard=d.yes.length===1&&d.yes[0].k==='stop'&&!d.no.length&&i+1<nodes.length
           const test=condition(d.test,scope,depth,guard)
           const yes=guard?nodes.slice(i+1):d.yes
           if(known(test))text=sub(test.v?yes:d.no,{},joined)
           else{
             let b=sub(yes,{},true)
             const other=sub(d.no,{},true)
             const present=test.t.match(/^(「[^「」]+」)在场且存活$/)
             if(present&&b.startsWith('对'+present[1]+'施加'))b=b.replace(present[1],'其')
             // An early return guards the rest of the scope, including any
             // nested condition. Never split its following action into an
             // apparently independent sentence.
             const leadingGuard=yes[0]?.k==='if'&&!yes[0].no.length&&yes[0].yes.length===1&&yes[0].yes[0].k==='stop'
             const onlyIf=yes.at(-1)?.k==='if'&&yes.slice(0,-1).every(x=>x.k==='let')
             const paid=yes[0],meter=scope.defs.get(d.test.x?.name)
             if(!other&&d.test.op==='>='&&d.test.x?.k==='ref'&&meter?.k==='resource'&&paid?.k==='set'&&paid.op==='-='&&paid.name===meter.name&&paid.x.k==='lit'&&paid.x.v===d.test.y?.v&&paid.x.v>0){
               const quantity=fmt(paid.x.v)+resourceUnit(meter),tag=wrap(meter.label)
               const start=pieces.at(-1)?.endsWith(tag)?'累计至':tag+'达到'
               text=start+quantity+'时，'+b.replace('消耗'+quantity+tag+'，随后','消耗'+quantity+'并').replace('并自身固定恢复','并固定恢复').replace('并自身恢复','并恢复')
             }else if(!other&&b.startsWith('若')&&(leadingGuard||onlyIf)){
               text='若'+test.t+'，且'+b.slice(1)
             }else if(b){
               const when=test.t.replace(/^(「[^「」]+」)在场且存活且\1为/,'$1在场且存活，并且其为')
               text='若'+when+'，'+b+(other?'。否则，'+other:'')
             }
             else if(other)text='若不满足'+group(test.t)+'，'+other
           }
           if(guard)i=nodes.length
           break
         }
         case 'set':{
           const def=scope.defs.get(d.name),label=wrap(def?.label||d.name),value=read(d.x),n=term(value,false,1)
           memo(def)
           if(def?.k==='resource')meters.add(def)
           const unit=resourceUnit(def),refLabel=label+resourceValue(def)
           const quantity=n+(n.endsWith('层数')||n.endsWith('数值')?'':unit)
           if(d.op==='='&&value.eventType==='resourceEvent'&&value.field==='溢出')text='将'+label+'重置为本次溢出量'
           else if(d.op==='=')text=value.v===0?'清空'+label:'将'+label+'设为'+(known(value)?quantity:n)
           else if(d.op==='-='&&value.resource===def&&def)text='消耗全部'+label
           else text=(d.op==='+='?'获得':'消耗')+quantity+label
           if(def?.precision>0&&def.precision<=6&&typeof value.v==='number'&&Number(value.v.toFixed(def.precision))!==value.v){
             text=d.op==='='?'将'+label+'设为'+n+'点':label+(d.op==='+='?'加上':'减去')+n+'点'
             text+='，再将结果四舍五入至'+def.precision+'位小数'
           }
           if(d.op==='='&&def?.k==='resource'&&typeof value.v==='number'){
             const scale=10**(def.precision||0)
             const ticks=api.resourceTicks(value.v,scale),cap=api.resourceTicks(def.cap,scale)
             if(ticks>cap)text='将'+label+'设至上限'+fmt(cap/scale)+unit+'，超出'+fmt((ticks-cap)/scale)+unit
             else if(ticks/scale!==value.v&&Number.isFinite(ticks))text='将'+label+'设为'+fmt(ticks/scale)+unit+'（由'+n+'四舍五入）'
           }
           // A local binding captures its value at the declaration, even when
           // the resource that contributed to it is reset before the hit lands.
           const before=(d.op==='='&&n==='0'?'清空前的':'变动前的')+refLabel
           const mark=s=>s?.replaceAll(refLabel,()=>before)
           for(const [key,value] of scope.vars){
             if(!known(value)&&value.t.includes(refLabel))scope.vars.set(key,{...value,t:mark(value.t),pct:mark(value.pct),scale:undefined,resource:undefined})
           }
           break
         }
         case 'call':{
           const isCost=node=>node?.k==='call'&&api.methods.get(node.x.name)?.names[0]==='支付战技点'
           if(isCost(d)&&isCost(nodes[i+1])){
             let count=1
             while(isCost(nodes[i+1])){count++;i++}
             text='连续消耗'+count+'次战技点，每次1个'
           }else text=action(d.x,scope,depth+1)
           break
         }
         case 'emit':{
           const args=d.args.map(a=>read(a.value).t).join('、')
           text='触发'+wrap(d.name)+(args?group(args):'')
           break
         }
         case 'stop':text='结束本次结算';break
         case 'return':{
           const value=read(d.x)
           text=value.exists?'若'+value.exists+'，返回该角色，否则返回空目标':'返回'+value.t
           break
         }
         case 'boost':text=slots[d.slot]+'等级提高'+d.n+'级';break
         case 'override':text=d.name+'调整为'+(/倍率|比例|补偿/.test(d.name)?percent(d.n):fmt(d.n));break
         case 'move':{
           const ready=d.ready?read(d.ready):null
           const when=ready?(known(ready)?ready.v?'':'当前条件下无法施放。':ready.t+'时可施放。'):''
           text=when+sub(d.body,{tag:d.slot==='enhanced'?'战技':slots[d.slot]})
           break
         }
         default:partial=true;text=fallback
       }
       if(text)pieces.push(text)
       if(pieces.length>=30){partial=true;break}
     }
     const line=joined?pieces.map((s,i)=>!i?s:(/^(若|累计至)/.test(s)?'，':'，随后')+s).join(''):pieces.join('。')
     return safe(line,1150)
   }
   const body=roots.map(d=>{
     const args=d.k==='fn'?d.params.map(p=>[p.name,word(p.name,p.type)]):[]
     return render(d.k==='fn'?d.body:[d],{defs:ctx.owners.get(d)||ctx.defs,vars:new Map(args)})
   }).filter(Boolean)
   const merged=[]
   for(const line of body){
     const marker=line.indexOf('时，')
     const last=merged.at(-1)
     if(last?.startsWith('进入战斗时，')&&line.startsWith('自身攻击命中目标后，')&&line.slice('自身攻击命中目标后，'.length)===last.slice('进入战斗时，'.length)){
       merged[merged.length-1]='进入战斗时或'+line
     }else if((last?.startsWith('进入战斗时，')&&line.startsWith('换波时，')||last?.startsWith('击杀时，')&&line.startsWith('敌人离场时，'))&&last.slice(last.indexOf('时，'))===line.slice(marker)){
       merged[merged.length-1]=last.slice(0,last.indexOf('时，'))+'或'+line
     }else merged.push(line)
   }
   const links=[]
   for(const d of statuses)if(d.at.file!==ctx.file){
     notes.add(wrap(d.name)+statusText(d))
     links.push({name:d.name,...d.at})
   }
   for(const d of meters)if(d.at.file!==ctx.file&&ctx.paths.has(d)){
     links.push({name:d.label,...d.at})
   }
   return {text:[...merged,...notes].map(fullStop).join('\n')||'当前条件下没有可展示的效果。',partial,anchors,links}
 }
 function statusText(d){
   const changes=d.values.map(p=>flatStatChange(p.name,p.n))
   return (changes.length?'每层使持有者'+changes.join('，')+'，':'')+'最多叠加'+d.cap+'层，持续'+d.turns+'回合。'
 }
 function statusInfo(d){
   return d?.k==='status'?'，持续'+d.turns+'回合，最多叠加'+d.cap+'层':''
 }
 // Resolve direct imports and base definitions only. In particular a custom
 // function named "recharge" is described by its own body, not by its name.
 const cache=new Map(),originals=new Map(),byId=new Map(),byName=new Map()
 const battleSources=new WeakMap(),siteCache=new WeakMap()
 function parseSource(file,text){
   const ast=srParse(file,text)
   for(const d of ast.members)if(d.k==='battle')battleSources.set(d,text)
   return ast
 }
 // Keep the pristine copy separate from a draft using the same filename.
 // Parsing the whole roster on every keystroke would evict the draft cache.
 function builtinModules(){
   for(const [file,text] of Object.entries(DATA.srNative||{})){
     const prev=originals.get(file)
     if(prev?.text===text)continue
     const ast=parseSource(file,text)
     if(prev){byId.delete(prev.ast.key);byName.delete(prev.ast.name)}
     originals.set(file,{text,ast});byId.set(ast.key,ast);byName.set(ast.name,ast)
   }
   return byName
 }
 function original(name){return builtinModules().get(name)}
 function parse(file,text){
   if(own(DATA.srNative,file)===text&&typeof text==='string'){
     builtinModules()
     return originals.get(file).ast
   }
   const hit=cache.get(file)
   if(hit&&hit.text===text)return hit.ast
   const ast=parseSource(file,text)
   cache.set(file,{text,ast})
   if(cache.size>85)cache.delete(cache.keys().next().value)
   return ast
 }
 function resolve(m,opts){
   const modules=new Map(builtinModules()),owners=new Map(),scopes=new Map(),bases=new Map(),issues=[]
   const files=opts.files||{}
   const attached=typeof ruleReading==='undefined'?{}:ruleReading
   for(const [file,source] of Object.entries({...DATA.srLib,...attached,...files})){
     if(file===m.file)continue
     try{
       const other=parse(file,source)
       modules.set(other.name,other)
     }catch{if(Object.hasOwn(files,file))issues.push(file+' 暂时无法解析')}
   }
   modules.set(m.name,m)
   const chain=[],visited=new Set()
   let native=null
   for(let item=m;item;){
     if(visited.has(item)){issues.push('继承链存在循环');break}
     visited.add(item)
     chain.unshift(item)
     if(item.parent){
       const base=modules.get(item.parent)
       if(!base)issues.push('缺少父级角色 '+item.parent)
       bases.set(item,base)
       item=base
     }else if(item.builtinId!=null){
       // Quoted prototype IDs always mean the clean built-in definition.
       const parent=byId.get(item.builtinId)
       if(parent)bases.set(item,parent)
       else native=item.builtinId
       item=parent
     }else break
   }
   function defs(mod){
     if(scopes.has(mod))return scopes.get(mod)
     const map=new Map()
     scopes.set(mod,map)
     if(bases.get(mod))for(const [name,d] of defs(bases.get(mod)))map.set(name,d)
     for(const use of mod.uses){
       const lib=modules.get(use.name)
       if(!lib){issues.push('缺少依赖 '+use.name);continue}
       defs(lib)
       for(const d of lib.members)if(named(d))map.set(d.name,d)
     }
     for(const d of mod.members){
       owners.set(d,map)
       if(named(d))map.set(d.name,d)
     }
     return map
   }
   const named=d=>['resource','fn','signal','constant','status','scale'].includes(d.k)
   return {chain,modules,defs:defs(m),owners,issues,native}
 }
 const clamp=(v,low,high,otherwise)=>Number.isInteger(v)?Math.max(low,Math.min(high,v)):otherwise
 // A move has an execution slot, but the reference book also contains
 // variants, auxiliary attacks and multiple ultimate tiers. Link only the
 // matching declaration, never all entries having the same kind.
 function dataMoves(inner){
   const constants=new Map(inner.filter(d=>d.k==='let'&&d.dest?.name&&d.x?.k==='value').map(d=>[d.dest.name,d.x.v]))
   const moves=new Map()
   // Read literal result branches only. Evaluating a name callback in the IDE
   // would require a live battle, and guessing a branch would hide a variant.
   function choices(x){
     if(!x)return []
     if(x.k==='value')return typeof x.v==='string'?[x.v]:[]
     if(x.k==='var'&&typeof constants.get(x.name)==='string')return [constants.get(x.name)]
     if(x.k==='choice')return [...choices(x.yes),...choices(x.no)]
     if(x.k==='lambda'&&x.body.length===1&&x.body[0].k==='return')return choices(x.body[0].x)
     return []
   }
   for(const d of inner){
     if(d.k!=='data'||d.x.k!=='record')continue
     const fields=new Map(d.x.items.filter(p=>p.k==='pair').map(p=>[p.key,p.x]))
     if(!fields.has('run')||!fields.has('name'))continue
     const title=fields.get('name'),names=[...new Set(choices(title))].filter(Boolean)
     const kind=fields.get('kind')?.v
     const category=d.name==='show'?'欢愉技':typeof kind==='string'?kind:'特殊技能'
     moves.set(d,{k:'move',slot:d.name,at:d.at,end:d.end,category,dynamic:title.k!=='value',names,
       name:names.join(' / ')||'动态名称 · '+d.name})
   }
   return moves
 }
 // Translate only shapes whose meaning is completely visible at the call
 // site. The reader neither executes a hook nor samples a battle. In
 // particular a forked Battle library can give followUp a different meaning.
 function battleReadback(ctx,m,modules,guide,opts){
   const literal=x=>x?.k==='value'?x.v:undefined
   const named=(x,key)=>x?.k==='var'&&x.name===key
   const access=(x,key,...path)=>x?.k==='chain'&&named(x.x,key)&&x.steps.length===path.length&&
     x.steps.every((s,i)=>s.k==='access'&&s.name===path[i])
   function call(x,key,name){
     if(x?.k!=='chain'||!named(x.x,key))return
     const a=x.steps,tail=a.at(-1)
     if(tail?.k!=='invoke'||a.some(s=>s.soft))return
     if(name?a.length===2&&a[0].k==='access'&&a[0].name===name:a.length===1)return tail.args
   }
   function pairs(x){
     if(x?.k!=='record'||x.items.some(p=>p.k!=='pair'))return
     const fields=new Map(x.items.map(p=>[p.key,p.x]))
     if(fields.size===x.items.length)return fields
   }
   const parameters=(f,n)=>f?.params?.length===n&&f.params.every(p=>p.k==='binding'&&p.name&&!p.fallback)
   const library=modules.get('Battle')
   const standard=library&&m.uses.some(i=>i.name==='Battle')&&library.file==='Battle.sre'&&
     (own(opts.files,library.file)??own(DATA.srLib,library.file))===own(DATA.srLib,'Battle.sre')
   const marks=new Map()
   for(const d of guide.inner)if(d.k==='data'&&d.name==='fields'){
     for(const [key,x] of pairs(d.x)||[]){
       const v=x.k==='list'?literal(x.items[0]):literal(x)
       if(typeof v==='string')marks.set(key,{name:v,at:d.at})
     }
   }
   // u.traces is the raw setting. u.param, in contrast, includes any
   // eidolon boost. Keep these paths distinct even for the same skill.
   function multiplier(x,u,anchors,depth=0){
     if(!x||depth>10)return
     if(Number.isFinite(literal(x)))return x.v
     if(access(x,u,'rank'))return ctx.rank
     const slot=x.steps?.[1]?.name
     if(own(slots,slot)&&access(x,u,'traces',slot)){
       const cap=['basic','memoSkill','memoTalent'].includes(slot)?6:10
       return clamp(opts.levels?.[slot]??(slot==='basic'?opts.basic:opts.level),1,cap,cap)
     }
     const args=call(x,u,'param')
     if(args){
       if(args.length<2||args.length>3||!own(slots,literal(args[0]))||typeof literal(args[1])!=='string'||
         args[2]&&!Number.isInteger(literal(args[2])))return
       return ctx.param(literal(args[0]),literal(args[1]),literal(args[2])??0,d=>anchors.push(d.at)).v
     }
     if(x.k==='op'&&['+','-','*','/'].includes(x.op)){
       const a=multiplier(x.x,u,anchors,depth+1),b=multiplier(x.y,u,anchors,depth+1)
       if(Number.isFinite(a)&&Number.isFinite(b))return x.op==='+'?a+b:x.op==='-'?a-b:x.op==='*'?a*b:a/b
     }
   }
   function damage(x,b,u,isTarget,anchors){
     const args=call(x,b,'deal')
     if(!args||args.length<3||args.length>4||!named(args[0],u)||!isTarget(args[1]))return
     const settings=args[3]?pairs(args[3]):new Map()
     if(!settings||[...settings].some(([k,v])=>!['label','element','breakPower','damageTag'].includes(k)||v.k!=='value'))return
     const power=literal(settings.get('breakPower'))??0,element=literal(settings.get('element'))||ctx.element
     const tag=literal(settings.get('damageTag'))
     const ratio=multiplier(args[2],u,anchors)
     if(!Number.isFinite(ratio)||ratio<0||!Number.isFinite(power)||power<0||!element)return
     anchors.push(x.at)
     return '造成等同于自身攻击力'+percent(ratio)+'的'+element+'属性伤害'+
       (power?'，基础削韧'+fmt(power)+'点':'')+(tag?'。本次伤害视为'+tag+'伤害':'')+'。'
   }
   function resource(x,b,u){
     const pay=call(x,b,'pay'),sp=call(x,b,'sp'),energy=call(x,b,'energy')
     if(pay?.length===1&&named(pay[0],u))return '消耗1个战技点。'
     if(sp?.length===1&&literal(sp[0])>0&&Number.isFinite(literal(sp[0])))return '恢复'+fmt(literal(sp[0]))+'个战技点。'
     if(energy&&energy.length>=2&&energy.length<=4&&named(energy[0],u)&&literal(energy[1])>0&&Number.isFinite(literal(energy[1]))&&
       (!energy[2]||typeof literal(energy[2])==='boolean')&&(!energy[3]||energy[3].k==='value')){
       return (literal(energy[2])?'固定恢复':'恢复')+fmt(literal(energy[1]))+'点能量。'
     }
   }
   function payload(body,b,u,target,anchors){
     if(!body?.length||body.length>16)return
     let text='',hit=false
     for(const s of body){
       if(s.k!=='exec')return
       const effect=damage(s.x,b,u,target,anchors)
       if(effect)hit=true
       const line=effect||resource(s.x,b,u)
       if(!line)return
       text+=line
     }
     if(hit)return text
   }
   function move(d){
     const source=guide.inner.find(a=>a===d||guide.specials.get(a)===d)
     const fields=pairs(source?.x),run=fields?.get('run')
     if(run?.k!=='lambda'||!parameters(run,2)||!run.body.length||run.body.length>24)return
     if([...fields.keys()].some(k=>!['name','run','kind'].includes(k)))return
     const [b,u]=run.params.map(p=>p.name),anchors=[]
     const main=x=>call(x,b,'main')?.length===0
     let text='',alias
     for(const s of run.body){
       if(s.k==='let'&&s.dest.k==='binding'&&main(s.x)&&!alias){alias=s.dest.name;continue}
       if(s.k!=='exec')return
       const strike=call(s.x,b,'strike')
       if(strike){
         const [caster,tag,body]=strike
         if(strike.length!==3||!named(caster,u)||typeof literal(tag)!=='string'||body?.k!=='lambda'||!parameters(body,0))return
         const result=payload(body.body,b,u,t=>main(t)||alias&&named(t,alias),anchors)
         if(!result)return
         text+='对指定敌方单体发动'+literal(tag)+'，'+result
       }else{
         const line=resource(s.x,b,u)
         if(!line)return
         text+=line
       }
       anchors.push(s.at)
     }
     if(text)return {text,anchors}
   }
   const stops=s=>s?.k==='branch'&&s.no.length===0&&s.yes.length===1&&s.yes[0].k==='return'&&!s.yes[0].x
   function hook(d){
     if(!parameters(d,4)||d.body.length>48)return
     const [b,u,event,x]=d.params.map(p=>p.name),body=d.body
     const anchors=body.map(s=>s.at)
     let i=0,when,self=false,copy=false,tags=[],rank
     function guard(test){
       if(test.k==='op'&&test.op==='||')return guard(test.x)&&guard(test.y)
       if(test.k==='op'&&test.op==='!='){
         if(named(test.x,event)&&!when&&typeof literal(test.y)==='string'){when=literal(test.y);return true}
         if(access(test.x,x,'unit')&&named(test.y,u)){self=true;return true}
         if(access(test.x,x,'tag')&&!tags.length&&typeof literal(test.y)==='string'){tags=[literal(test.y)];return true}
       }
       if(test.k==='op'&&test.op==='<'&&access(test.x,u,'rank')&&rank==null&&Number.isInteger(literal(test.y))){
         rank=literal(test.y);return true
       }
       if(access(test,x,'copy')){copy=true;return true}
       const list=test.x,steps=list?.steps
       if(test.k==='prefix'&&test.op==='!'&&list.k==='chain'&&list.x.k==='list'&&!tags.length&&steps.length===2&&
          steps[0].name==='includes'&&steps[1].k==='invoke'&&steps[1].args.length===1&&access(steps[1].args[0],x,'tag')&&
          list.x.items.length&&list.x.items.every(item=>typeof literal(item)==='string')){
         tags=list.x.items.map(literal);return true
       }
       return false
     }
     while(stops(body[i]))if(!guard(body[i++].test))return
     const attack=when==='attackEnd'||when==='attackStart'
     const action=tags.join('或')||'攻击'
     const time=own({attackEnd:'完成'+action+'后',attackStart:'发动'+action+'时',turnStart:'回合开始时',turnEnd:'回合结束时',
       ultimate:'施放终结技时',ultimateEnd:'施放终结技后'},when)
     if(!time||!self||!attack&&(tags.length||copy))return
     let text=(rank!=null?'星魂达到'+fmt(rank)+'时，':'')+'自身'+time+'，'
     const step=body[i]?.x
     if(body[i]?.k==='exec'&&step.k==='assign'&&step.op==='+='&&step.x.k==='chain'){
       const key=step.x.steps.at(-1)?.name,mark=marks.get(key),n=literal(step.y)
       const gate=body[i+1],reset=body[i+2]
       const same=v=>access(v,u,'state',key)
       if(!mark||!same(step.x)||!(n>0&&Number.isFinite(n))||!stops(gate)||gate.test.k!=='op'||gate.test.op!=='<'||
         !same(gate.test.x)||!Number.isFinite(literal(gate.test.y))||reset?.k!=='exec'||reset.x.k!=='assign'||
         reset.x.op!=='='||!same(reset.x.x)||literal(reset.x.y)!==0)return
       anchors.push(mark.at)
       text+='获得'+fmt(n)+'点'+wrap(mark.name)+'。达到'+fmt(literal(gate.test.y))+'点时清空'+wrap(mark.name)+'，'
       i+=3
     }
     const previous=body[i]
     let prior
     if(previous?.k==='let'&&previous.dest.k==='binding'&&attack){
       const a=previous.x
       if(a.k!=='chain'||a.x.k!=='list'||a.x.items.length!==1||a.x.items[0].k!=='spread'||!access(a.x.items[0].x,x,'enemies')||
         a.steps.length!==1||a.steps[0].k!=='access'||literal(a.steps[0].x)!==0)return
       prior=previous.dest.name
       i++
     }
     const tail=body[i]
     if(tail?.k!=='exec')return
     const args=call(tail.x,'followUp')
     let kind='触发',title=action==='攻击'&&attack?'攻击触发':(tags.join(' / ')||time)+' · 资源变化'
     if(args){
       if(!standard||args.length<5||args.length>6||i+1!==body.length||!named(args[0],b)||!named(args[1],u)||
         typeof literal(args[2])!=='string'||(prior?!named(args[3],prior):literal(args[3])!==null)||
         args[5]&&!Number.isFinite(literal(args[5])))return
       const f=args[4]
       if(f.k!=='lambda'||!parameters(f,3))return
       const [battle,owner,target]=f.params.map(p=>p.name)
       const result=payload(f.body,battle,owner,t=>named(t,target),anchors)
       if(!result)return
       title=literal(args[2]);kind='追加攻击'
       text+=(prior?'对本次攻击首个命中的目标':'对指定敌方单体')+'发动一次追加攻击，'+result
       if(prior)text+='出手时若原目标已离场或不可选，则重新选敌。'
     }else{
       if(prior)return
       for(const stmt of body.slice(i)){
         const result=stmt.k==='exec'&&resource(stmt.x,b,u)
         if(!result)return
         text+=result
       }
     }
     if(copy)text+='复现的攻击不计入。'
     return {kind,title,text,anchors}
   }
   return {move,hook}
 }
 // A single skill can have both a move and several independent handlers.
 // The author can link a declaration or a particular branch with a preceding
 // "// @skill m13 m14". A literal u.param lookup remains just a reference.
 // Never infer ownership from another actor's params or plain strings.
 function battleSites(block,files){
   const file=block.at.file
   const text=battleSources.get(block)??own(files,file)??''
   const cache=siteCache.get(block)
   if(cache?.text===text)return cache.sites
   const marks=new Map(),sites=[]
   if(text.includes('@skill')){
     const lines=text.split('\n')
     let pending=[]
     for(let i=block.at.line;i<(block.end?.line||lines.length);i++){
       const line=lines[i].trim()
       if(!line)continue
       if(line.startsWith('//')){
         const tag=/^\/\/\s*@skill\s+(.+)$/.exec(line)
         if(tag)pending.push(...tag[1].split(/[\s,，]+/u).filter(Boolean))
       }else if(pending.length){
         marks.set(i+1,{codes:new Set(pending),at:{file,line:i+1,col:lines[i].indexOf(line)+1}})
         pending=[]
       }
     }
   }
   for(const d of block.members){
     const name=d.name||d.dest?.name||'战斗规则'
     const bind=(at,code,relation)=>sites.push({at,code,relation,name,member:d})
     if(marks.size)for(let i=d.at.line;i<=(d.end?.line||d.at.line);i++){
       const mark=marks.get(i)
       if(mark&&(i!==d.at.line||mark.at.col===d.at.col))
         for(const code of mark.codes)bind(mark.at,code,'definition')
     }
     const self=d.kind==='hook'&&['setup','on','modifiers','share','modifyHit','actions','choose','afterTurn','onDefeat','energyCap','ultCost','bank'].includes(d.name)
       ?d.params[1]?.name:d.params?.some(p=>p.name==='u')?'u':null
     function visit(node,unit){
       if(!node||typeof node!=='object')return
       if(Array.isArray(node)){for(const x of node)visit(x,unit);return}
       if(node.k==='pair'&&['run','ready','prefer'].includes(node.key)&&node.x?.k==='lambda'){
         visit(node.x.body,node.x.params[1]?.name||unit)
         return
       }
       if(node.k==='chain'&&unit&&node.x?.k==='var'&&node.x.name===unit){
         const [field,invoke]=node.steps
         if(field?.k==='access'&&field.name==='param'&&invoke?.k==='invoke'){
           const code=invoke.args[1]
           if(code?.k==='value'&&typeof code.v==='string')bind(node.at,code.v,'reference')
         }
       }
       for(const [k,x] of Object.entries(node))if(k!=='at'&&k!=='end'&&typeof x==='object')visit(x,unit)
     }
     visit(d.body||d.x,self)
   }
   siteCache.set(block,{text,sites})
   return sites
 }
 function battleGuide(id,members,files={}){
   const blocks=members.filter(m=>m.k==='battle')
   const inner=blocks.flatMap(block=>block.members)
   const specials=dataMoves(inner)
   const moves=new Map(inner.map(d=>specials.get(d)||d).filter(x=>x.k==='move').map(x=>[x.slot,x]))
   const refs=new Map(),matched=new Map(),sources=new Map(),related=new Map()
   if(blocks.length){
     builtinModules()
     const baseline=byId.get(id)?.members.find(x=>x.k==='battle')
     const originalMoves=new Map([...dataMoves(baseline?.members||[]).values()].map(d=>[d.slot,d]))
     const book=own(DATA.book,id)||[]
     const known=new Map(book.filter(s=>s.code).map(s=>[s.code,s]))
     for(const block of blocks)for(const site of battleSites(block,files)){
       const entry=known.get(site.code)
       if(!entry)continue
       if(!related.has(site.member))related.set(site.member,new Set())
       related.get(site.member).add(entry)
       if(!sources.has(site.code))sources.set(site.code,[])
       sources.get(site.code).push(site)
     }
     for(const list of sources.values())list.sort((a,b)=>
       Number(a.relation==='reference')-Number(b.relation==='reference')||
       Number(a.at.line!==a.member.at.line)-Number(b.at.line!==b.member.at.line)||a.at.line-b.at.line)
     const normalize=name=>String(name).replace(/[\s「」『』]/gu,'')
     for(const d of moves.values()){
       const pristine=originalMoves.get(d.slot)||baseline?.members.find(x=>x.k==='move'&&x.slot===d.slot)
       const titles=d.names||[d.name]
       const previous=pristine?.names||[pristine?.name]
       for(const [index,title] of titles.entries()){
         const canonical=previous[index]
         const ref=book.find(s=>normalize(s.title)===normalize(title))||
           (titles.length===previous.length&&canonical&&book.find(s=>normalize(s.title)===normalize(canonical)))||
           book.find(s=>s.code===({basic:'01',skill:'02',ultimate:'03'})[d.slot]&&s.kind===slots[d.slot])
         if(!ref||matched.has(ref))continue
         if(!refs.has(d))refs.set(d,ref)
         matched.set(ref,d.names?{...d,name:title}:d)
       }
     }
   }
   return {blocks,inner,moves,refs,matched,specials,sources,related}
 }
 function levels(options,base,items,host){
   const declared=items.filter(d=>d.k==='battle').flatMap(d=>d.members).findLast(d=>d.k==='data'&&d.name==='maxRank')
   const maxRank=clamp(declared?.x?.v,0,6,clamp(base?.maxRank,0,6,6))
   const rank=clamp(options.rank,0,maxRank,0)
   const replace=items.some(x=>x.k==='battle')||!host&&items.some(x=>x.section?.category==='rank')
   const boosts=replace?{}:structuredClone(base?.boosts||{})
   for(const d of items){
     if(d.k!=='boost'||!d.section?.index)continue
     const n=d.section.index
     ;(boosts[n]??={})[d.slot]=d.n
   }
   const level=slot=>{
     if(slot==='enhanced')slot='skill'
     if(!Object.hasOwn(slots,slot))return word('未知行迹等级')
     const cap=['basic','memoSkill','memoTalent'].includes(slot)?6:10
     const raw=clamp(options.levels?.[slot]??(slot==='basic'?options.basic:options.level),1,cap,cap)
     const bonus=Object.entries(boosts).reduce((n,[i,v])=>n+(Number(i)<=rank?(v[slot]||0):0),0)
     return num(Math.min(slot==='basic'?10:15,raw+bonus))
   }
   return {rank,level,maxRank}
 }
 function describe(m,inputBase,opts={}){
   const {chain,modules,owners,defs,native,issues}=resolve(m,opts)
   const parentId=native??chain[0].key
   const base=inputBase?.id===parentId?inputBase:DATA.roster?.find(r=>r.id===parentId)??inputBase
   const members=chain.flatMap(a=>a.members),sections=chain.flatMap(a=>a.sections)
   const props=Object.fromEntries(members.filter(d=>d.k==='prop').map(d=>[d.name,d.value]))
   const name=m.members.findLast(d=>d.k==='prop'&&d.name==='name')?.value
   const role={id:m.key,artId:parentId,name:name||(m.key!==parentId?m.name:props.name||(native?base?.name:null))||m.name,element:props.element||base?.element||'',path:props.path||base?.path||''}
   const skillBook=[...(own(DATA.book,parentId)||[])],cards=[],values=new Map()
   const guide=battleGuide(parentId,members,opts.files),battle=guide.blocks.length>0
   if(battle)for(const [i,r] of (base?.ranks||[]).entries()){
     const kind='星魂 '+(i+1)
     if(r?.text&&!skillBook.some(s=>s.kind===kind))skillBook.push({kind,title:r.name,text:r.text})
   }
   const {rank,level,maxRank}=levels(opts,base,members,!!native||battle)
   const energy=members.findLast(d=>d.k==='energy')
   const columns=new Map()
   for(const d of members){
     if(d.k==='column'){
       if(!columns.has(d.code))columns.set(d.code,new Map())
       columns.get(d.code).set(d.index,d)
     }
   }
   for(const d of new Set([...defs.values(),...members])){
     if(d.k==='constant')values.set(d,d.n)
     if(d.k==='scale'){
       const lv=level(d.slot).v,v=d.values[lv-1]
       if(v==null)issues.push(d.name+'缺少 '+lv+' 级的数值')
       else values.set(d,v)
     }
   }
   for(const d of members){
     if(d.k==='override'&&(d.section?.category!=='rank'||d.section.index<=rank)){
       const def=owners.get(d)?.get(d.name)
       if(def)values.set(def,d.n)
     }
   }
   function param(slot,code,index,memo){
     const column=columns.get(code)?.get(index)
     if(column)memo(column)
     const lv=level(slot).v
     const n=column?column.values[lv-1]:own(base?.params,code)?.[lv-1]?.[index]
     if(n==null){issues.push('未找到行迹参数 '+code+' · '+index);return word('待核倍率')}
     return num(n)
   }
   const roles=new Map((DATA.roster||[]).map(r=>[r.id,r.name]))
   for(const other of modules.values())if(other.kind==='role'){
     const display=other.members.findLast(d=>d.k==='prop'&&d.name==='name')?.value
     roles.set(other.key,display||(other.builtinId===other.key?roles.get(other.key):null)||other.name)
   }
   const paths=new Set([...modules.values()].filter(x=>x.kind==='path').flatMap(x=>x.members))
   const ctx={...role,roles,paths,file:m.file,owners,defs,values,level,rank,param,short:shortForms(owners),capacity:{left:45000}}
   const add=(kind,title,where,info,extra={})=>{
     if(cards.length>=220){issues.push('此文件定义较多，仅展示前 220 项');return}
     const at=where?.at,inherit=at&&at.file!==m.file
     const anchors=[...(info.anchors||[]),...(extra.anchors||[])]
     const lines=[...new Set(anchors.filter(a=>a?.file===m.file).map(a=>a.line))]
     cards.push({kind,title,content:info.text,partial:!!info.partial,links:info.links||[],lines,line:at?.line||0,col:at?.col||1,file:at?.file||m.file,
       inherited:!!inherit,ref:false,...extra})
   }
   const activeMoves=new Map(members.filter(d=>d.k==='move').map(d=>[d.slot,d]))
   const parameters=new Map(),sourceRows=new Set()
   const sectionsBySource=new Map(sections.map(s=>[s,[]]))
   for(const d of members)if(d.section)sectionsBySource.get(d.section)?.push(d)
   const linkedRanks=new Set()
   const reader=battle&&battleReadback(ctx,m,modules,guide,opts)
   if(battle&&m.kind==='role'){
     for(const d of guide.inner){
       if(d.k!=='routine'||d.kind!=='hook'||d.name!=='on'||d.at.file!==m.file)continue
       const info=reader.hook(d)
       if(info)add(info.kind,info.title,d,info,{battle:true})
       else if(m.builtinId!=null||m.parent||!skillBook.length){
         add('触发','事件监听',d,{text:'此规则含动态分支，需按实际事件结算。点击查看触发条件与效果。',partial:true},{battle:true})
       }
     }
   }
   if(native||battle){
     const defined=new Set(sections.map(s=>s.title))
     // Empty and boost-only eidolons in a battle module name effects whose
     // conditionals live in hooks. Keep their original reference text and
     // navigate to the declaration, even if the title has been edited.
     const battleFiles=new Set(guide.blocks.map(b=>b.at.file))
     const ranks=new Map(sections.filter(s=>s.category==='rank'&&battleFiles.has(s.at.file)).map(s=>[s.index,s]))
     for(const s of skillBook){
       const index=Number(s.kind.match(/^星魂 (\d+)$/)?.[1])||null
       const section=ranks.get(index)
       if(section&&!sectionsBySource.get(section).every(d=>d.k==='boost'))continue
       const move=guide.matched.get(s)
       const slot=s.code==='09'&&s.kind==='战技'?'enhanced':slotFor(s.kind)
       if(activeMoves.has(move?.slot||slot)||!section&&defined.has(s.title))continue
       if(move&&move.at.file===m.file&&m.key!==parentId&&!move.dynamic){
         const info=reader.move(guide.moves.get(move.slot))
         if(info){
           add(move.category||s.kind,move.name,move,info,{battle:true,slot:move.slot,level:slot?level(slot).v:null})
           continue
         }
       }
       const code=s.code,table=own(base?.params,code),rows=Array.from(columns.get(code)?.values()||[])
       const lv=s.level>1&&slot?level(slot).v:s.level
       const effective=table&&lv?Math.min(lv,table.length):s.level
       const nums=[...(s.values||[])]
       if(table&&effective)Object.assign(nums,table[effective-1])
       for(const d of rows)nums[d.index]=d.values[(effective||1)-1]
       if(code&&rows.length)parameters.set(code,{skill:s,nums,effective,rows})
       let text=fromBook(s,nums)
       if(base?.name&&role.name!==base.name)text=text.replaceAll(base.name,()=>role.name)
       if(base?.element&&role.element!==base.element)text=text.replaceAll(base.element+'属性',()=>role.element+'属性')
       if(section)linkedRanks.add(section)
       // An inherited move may point to a pristine file outside this project.
       // Prefer the local parameter override if that is all the user can edit.
       const project=opts.files||{}
       const local=d=>d&&(d.at.file===m.file||Object.hasOwn(project,d.at.file))
       const localRow=rows.find(d=>d.at.file===m.file)||rows.find(local)
       const sites=(guide.sources.get(code)||[]).filter(local)
       const where=section||(local(move)?move:sites[0]||localRow||move||rows[0])
       const links=[]
       if(where!==localRow&&localRow)links.push({...localRow.at,name:'行迹参数',code:s.code})
       const anchors=(section?sectionsBySource.get(section):rows).map(d=>d.at)
       const seen=new Set()
       for(const site of sites){
         const {member,at,name,relation}=site
         // One source button per helper, including any explicitly annotated
         // sub-branches. Every lookup still tracks the cursor in the editor.
         anchors.push(at,member.at)
         if(at.file===m.file)sourceRows.add(at.line)
         const already=seen.has(member)
         seen.add(member)
         if(where===site||where?.at?.file===at.file&&where.at.line===at.line)continue
         if(relation==='reference'&&(already||move?.at===member.at||where?.at===member.at))continue
         links.push({...at,name,relation})
       }
       add(move?.category||s.kind,section?.title||move?.name||s.title,where,{text,anchors,links},{
         level:s.level>1?effective:null,ref:true,inherited:m.key!==parentId,index,locked:index>rank,
         code,sourceName:where?.relation?where.name:null,relation:where?.relation,
         slot:move?.slot||slot,limited:effective!==lv,parameterized:rows.length>0,battle,dynamic:move?.dynamic
       })
     }
     if(!skillBook.length&&native)issues.push('未找到内置角色 '+native+' 的资料')
     for(const d of guide.moves.values())if(!guide.refs.has(d)&&!activeMoves.has(d.slot)){
       const info=reader.move(d)||{text:'此招式由战斗脚本定义。未找到对应技能资料，条件与结算顺序请查看源码。',partial:true}
       add(d.category||slots[d.slot]||'招式',d.name,d,info,{slot:d.slot,battle:true,dynamic:d.dynamic})
     }
   }
   if(battle&&m.kind==='library'){
     const lines=String(own(opts.files,m.file)??own(DATA.srLib,m.file)??'').split('\n')
     for(const d of guide.inner)if(d.k==='routine'&&d.kind==='fn'){
       const doc=lines[d.at.line-2]?.trim().match(/^\/\/\s*(.+)/)?.[1]
       const params=d.params.map(p=>(p.name||'解构参数')+(p.fallback?'（可选）':'')).join('、')
       const text=[params?'接收'+params+'。':'不需要参数。',doc?'源码注释 · '+doc:''].filter(Boolean).join('\n')
       add('战斗函数',d.name,d,{text})
     }
   }
   if(battle){
     const minor=members.filter(d=>d.k==='minor')
     if(minor.length)add('小行迹','属性合计',minor[0],{text:minor.map(d=>flatStatChange(d.stat,d.n)).join('，')+'。',anchors:minor.map(d=>d.at)})
   }
   for(const d of activeMoves.values())add(slots[d.slot],d.name,d,symbolic(ctx,[d]),{level:level(d.slot).v,slot:d.slot})
   for(const [s,group] of sectionsBySource){
     if(linkedRanks.has(s))continue
     add(s.index?'星魂 '+s.index:slots[s.category],s.title,s,symbolic(ctx,group),{level:s.category==='talent'?level('talent').v:null,index:s.index,locked:s.index>rank})
   }
   for(const d of members){
     if(d.section||!['setup','on','passive','clock','status','signal','resource','fn','constant'].includes(d.k))continue
     if(d.k==='fn'||d.k==='constant'||d.k==='signal'){
       if(m.kind!=='library'&&d.k!=='signal'&&!d.published)continue
       const kind={fn:'函数',signal:'信号',constant:'参数'}[d.k]
       const params=d.params?.map(p=>p.name).join('、')
       const info=d.k==='fn'?symbolic(ctx,[d]):{text:d.k==='signal'?(d.limit!=null?'计数上限为'+d.limit+'。':''):'数值为'+fmt(d.n)+'。'}
       if(params)info.text='接收'+params+'。'+info.text
       if(!info.text)info.text='触发后通知订阅此信号的规则。'
       add(kind,d.name,d,info)
     }else if(d.k==='resource'){
       add('资源',d.label,d,{text:resourceText(d,m.kind==='path')})
     }else if(d.k==='status'){
       add('状态',d.name,d,{text:statusText(d)+'再次施加时刷新持续时间，不同来源分别计层。'})
     }else{
       const title=d.k==='on'?(events.get(d.name)??d.name):d.k==='clock'?d.name:d.k==='setup'?'进入战斗':'属性效果'
       add(({on:'触发',setup:'入场',clock:'行动条',passive:'被动'})[d.k],title,d,symbolic(ctx,[d]))
     }
   }
   const order=['普攻','战技','强化战技','终结技','天赋','秘技','固有行迹','欢愉技','忆灵技','忆灵天赋','额外能力','行动条','被动','触发','入场','状态','资源','信号','函数','攻击']
   const weight=c=>(c.inherited?100:0)+(c.index?40+c.index:order.includes(c.kind)?order.indexOf(c.kind):25)
   cards.sort((a,b)=>weight(a)-weight(b))
   const subtitle=m.gear?.length?m.gear.length+' 件装备':m.kind==='library'?'函数库':m.kind==='path'?'命途规则':[role.path,role.element].filter(Boolean).join(' · ')
   const levelsVisible=!!cards.find(c=>c.level>1||c.slot||c.index)||m.kind==='role'
   return {role,cards,subtitle,rank,maxRank,energy:energy?.max??base?.energy,levelsVisible,parameters,sourceRows,issues:[...new Set(issues)],origin:m.parent||(m.builtinId!=null?base?.name:null)}
 }
 // These controls belong to the reader. No combat instance, source file or
 // localStorage record is edited by the right-hand pane.
 let state=null
 const presets=new Map()
 const standard={basic:6,level:10,rank:0}
 const readTitle=ast=>ast?.gear?.length?'装备介绍':ast?.kind==='library'?'函数说明':ast?.kind==='path'?'命途介绍':'技能介绍'
 function toolbar(ast,badge,allowCopy){
   const tool=(what,iconName,label)=>'<button type="button" data-prose="'+what+'" class="proseTool" title="'+label+'" aria-label="'+label+'">'+icon(iconName,15)+'</button>'
   return '<div class="textTop">'+icon('BookOpen',17)+readTitle(ast)+'<span class="textState">'+esc(badge)+'</span>'+
     (allowCopy?tool('follow','Crosshair','定位当前行对应的介绍')+tool('copy','Copy','复制本页介绍'):'')+
     btn('about','关闭介绍',icon('X'),'icon closeText')+'</div>'
 }
 function dials(options){
   const select=(key,title,first,last,help)=>{
     const values=Array.from({length:last-first+1},(_,i)=>first+i)
     return '<label title="'+help+'"><span>'+title+'</span><select aria-label="'+title+'阅读等级" data-read-level="'+key+'">'+values.map(n=>'<option value="'+n+'"'+(options[key]===n?' selected':'')+'>'+n+'</option>').join('')+'</select>'+icon('ChevronDown',12)+'</label>'
   }
   return '<div class="proseLevels" role="group" aria-label="仅调整介绍，不改变角色实例">'+select('basic','普攻',1,6,'普攻基础等级，不含星魂加级')+
     select('level','行迹',1,10,'战技、终结技与天赋等的基础等级，不含星魂加级')+select('rank','星魂',0,options.maxRank,'按选中星魂计算额外等级和参数')+'</div>'
 }
 function cardHTML(c,i,file,files){
   const note=c.locked?'未解锁':c.index?'已解锁':c.level?'Lv. '+c.level:''
   const hints=[c.ref?(c.parameterized?'原型资料 · 参数联动':'原型资料'):'',c.dynamic?'动态名称':'',c.partial?'部分展开':'',c.limited?'等级受限':''].filter(Boolean)
   if(c.sourceName)hints.push((c.relation==='definition'?'规则 ':'参数引用 ')+c.sourceName)
   const linked=c.line&&Object.hasOwn(files,c.file)
   const title=linked?'定位到 '+c.file+' 第 '+c.line+' 行':c.ref?'内置技能资料':''
   const cut=c.content.length>215?c.content.indexOf('。',115):-1
   const folded=cut>0&&cut<c.content.length-38
   const extra=folded?'<details data-prose-detail="'+i+'"><summary>'+icon('ChevronDown',13)+'<span>展开后续效果</span></summary><p>'+highlighted(c.content.slice(cut+1).trim())+'</p></details>':''
   const receivers=(c.receivers||[]).map((d,j)=>
     '<button type="button" class="proseLink receiver" data-prose="receiver" data-card="'+i+'" data-ref="'+j+'" title="'+esc(d.file+' · 第 '+d.line+' 行')+'">'+icon('ArrowRight',13)+'接收方 · '+esc(d.label)+' · L'+d.line+'</button>'
   ).join('')
   const links=receivers+c.links.map((d,j)=>{
     if(!Object.hasOwn(files,d.file))return ''
     const label=d.relation?(d.relation==='definition'?'规则 ':'引用 ')+d.name+' · L'+d.line:
       d.code?'行迹参数 '+d.code:'查看'+wrap(d.name)+'定义'
     return '<button type="button" class="proseLink" data-prose="status" data-card="'+i+'" data-ref="'+j+'" title="'+esc(d.file+' · 第 '+d.line+' 行')+'">'+icon('ArrowRight',13)+esc(label)+'</button>'
   }).join('')
   const target=c.code?'data-read-code="'+esc(c.code)+'" data-read-col="'+c.col+'" ':''
   return '<div class="proseEntry'+(c.locked?' isLocked':'')+'"><button type="button" class="skillBlock" data-info="'+i+'" '+target+
     (linked?(c.file===file?'data-do="go:'+c.line+'"':'data-prose="parent"'):'disabled')+' title="'+esc(title)+'">'+
     '<span><small data-skill="'+esc(c.kind)+'">'+esc(c.kind)+'</small><b>'+esc(c.title)+'</b>'+(note?'<i>'+esc(note)+'</i>':'')+'</span>'+
     '<p>'+highlighted(folded?c.content.slice(0,cut+1):c.content)+'</p>'+(hints.length?'<span class="proseHints">'+esc(hints.join(' · '))+'</span>':'')+
     '</button>'+extra+(links?'<div class="proseLinks">'+links+'</div>':'')+'</div>'
 }
 const lineNumber=()=>{
   if(typeof srCursorLine==='function')return srCursorLine()
   const ed=$('#src')
   return ed?ed.value.slice(0,ed.selectionStart).split('\n').length:1
 }
 function follow(line,force=false,align=false,code){
   const pane=$('#skillText')
   if(!state||state.pane!==pane||!state.model)return
   const {model,positions,file}=state
   const row=positions.findLast(x=>x<=line)
   // Shared helpers can be the destination of more than one reader card.
   // Keep the clicked skill while the cursor stays in that region.
   let index=code?model.cards.findIndex(c=>c.code===code&&(c.file===file&&c.line===row||c.lines.includes(row))):-1
   if(index<0&&state.row===row)index=state.focus
   if(index<0)index=model.cards.findIndex(c=>c.file===file&&c.line===row)
   if(index<0)index=model.cards.findIndex(c=>c.lines.includes(row))
   state.row=row
   if(!force&&state.focus===index)return
   state.focus=index
   pane.querySelector('.located')?.classList.remove('located')
   if(index<0)return
   const block=pane.querySelector('[data-info="'+index+'"]')
   if(!block)return
   block.classList.add('located')
   const scroll=pane.querySelector('.textScroll'),cover=pane.querySelector('.proseLevels')?.offsetHeight||0
   const y=block.getBoundingClientRect().top-scroll.getBoundingClientRect().top
   const height=Math.min(block.offsetHeight,scroll.clientHeight-cover)
   // Moving between definitions that are already in view should not push
   // the portrait, levels or adjacent skill descriptions out of sight.
   if(align||y<cover||y+height>scroll.clientHeight)scroll.scrollTop+=y-cover-6
 }
 async function copy(model){
   const title=[model.role.name,model.subtitle,model.levelsVisible?'星魂 '+model.rank:''].filter(Boolean).join(' · ')
   const text=[title,...model.cards.map(c=>[c.kind+' · '+c.title+(c.level?'  Lv. '+c.level:'')+(c.ref?'（原型资料）':'')+(c.partial?'（部分展开）':'')+(c.locked?'（未解锁）':''),c.content].join('\n'))].join('\n\n')
   try{
     await navigator.clipboard.writeText(text)
     toast('已复制 '+model.cards.length+' 条介绍')
   }catch{
     modal('复制介绍','<textarea class="proseCopy" readonly aria-label="本页介绍">'+esc(text)+'</textarea>')
     $('#dialog .proseCopy')?.select()
   }
 }
 function paintIssue(){
   const bar=state.pane.querySelector('.proseNotice')
   if(!bar)return
   const issue=typeof srIssue!=='undefined'?srIssue:null
   const msg=issue?(issue.file===state.file?'第 '+issue.line+' 行未通过检查，下方按草稿转写。':'项目有未通过检查的定义。'):state.model.issues[0]
   bar.hidden=!msg
   bar.textContent=msg||''
 }
 function refresh(force=false){
   const pane=$('#skillText')
   if(!pane)return
   const file=srName(),files=projectFiles(),key=offsetKey(),draft=srDraft()[file]
   const same=state?.key===key&&state?.pane===pane
   if(same&&!force&&state.model&&Object.keys(files).length===Object.keys(state.files).length&&Object.keys(files).every(k=>state.files[k]===files[k])){
     paintIssue()
     return
   }
   const prev=same?pane.querySelector('.textScroll')?.scrollTop||0:0
   const expanded=same?[...pane.querySelectorAll('[data-prose-detail][open]')].map(n=>n.dataset.proseDetail):[]
   const oldName=same?state.roleKey:null
   state={file,key,pane,files,focus:-1,roleKey:oldName}
   let ast
   try{ast=parse(file,draft)}
   catch(error){
     const pos=/:(\d+):(\d+) · (.*)/.exec(error.message)
     pane.innerHTML=toolbar(null,'等待修正',false)+'<div class="textScroll"><div class="proseError">'+icon('Braces',23)+'<b>暂时无法生成介绍</b><span>'+esc(pos?.[3]||error.message)+'</span>'+
       (pos?btn('go:'+Number(pos[1]),'定位错误','定位第 '+Number(pos[1])+' 行 '+icon('ArrowRight',14),'link'):'')+'</div></div>'
     return
   }
   const roleKey=(typeof srIndex==='undefined'?key:srIndex)+'|'+ast.key
   const options=presets.get(roleKey)||standard
   const model=describe(ast,typeof nativeRole==='function'?nativeRole(ast.key):null,{...options,files})
   const positions=[...ast.members.filter(d=>!d.section),...ast.sections,...ast.members.flatMap(d=>d.k==='battle'?d.members:[])].map(x=>x.at.line)
   positions.push(...model.sourceRows)
   positions.sort((a,b)=>a-b)
   Object.assign(state,{model,positions,roleKey})
   const {role,cards,subtitle,levelsVisible}=model
   if(ast.kind==='role'&&typeof srReceiverSites==='function'){
     const byCode=srReceiverSites(role.artId)
     for(const c of cards)if(c.code)c.receivers=byCode.get(c.code)
   }
   const art={...role,id:Object.hasOwn(DATA.art,role.id)?role.id:role.artId}
   const badge=cards.some(c=>c.ref)?'含原型资料':cards.some(c=>c.partial)?'部分展开':'规则转写'
   const profile=ast.kind==='role'?'<div class="textProfile" style="'+themeFor(art)+'">'+studioArt(art)+'<div><small>'+elementGlyph(art,15)+esc(subtitle||'自定义角色')+'</small><b>'+esc(role.name)+'</b></div></div>':
     '<div class="proseModule">'+icon(ast.kind==='path'?'Orbit':'Braces',23)+'<b>'+esc(role.name)+'</b><small>'+esc(subtitle)+'</small></div>'
   const supplement=typeof rulePreview==='function'?rulePreview(ast):''
   const docNote=cards.some(c=>c.ref&&c.battle)?'<div class="proseSourceNote">原型文案随行迹参数更新。战斗脚本中的分支以源码为准。</div>':''
   pane.innerHTML=toolbar(ast,badge,!!cards.length)+'<div class="textScroll">'+profile+(levelsVisible?dials({...options,rank:model.rank,maxRank:model.maxRank}):'')+docNote+supplement+
     '<div class="proseNotice" role="status" hidden></div>'+
     cards.map((c,i)=>{
       const origin=c.inherited&&!cards[i-1]?.inherited?'<div class="proseOrigin">'+icon('Layers3',13)+'继承自 '+esc(model.origin||c.file)+'</div>':''
       return origin+cardHTML(c,i,file,files)
     }).join('')+
     (!cards.length&&!supplement?'<p class="noSkill">还没有可展示的规则。</p>':'')+'</div>'
   paintIssue()
   pane.querySelector('.textScroll').scrollTop=prev
   for(const selected of expanded){
     const d=pane.querySelector('[data-prose-detail="'+selected+'"]')
     if(d)d.open=true
   }
   pane.onchange=e=>{
     const field=e.target.dataset.readLevel
     if(!Object.hasOwn(standard,field))return
     presets.set(roleKey,{...options,[field]:Number(e.target.value)})
     refresh(true)
     pane.querySelector('[data-read-level="'+field+'"]')?.focus({preventScroll:true})
   }
   pane.onclick=e=>{
     const b=e.target.closest('button')
     if(!b)return
     switch(b.dataset.prose){
       case 'follow':follow(lineNumber(),true,true);return
       case 'copy':copy(model);return
       case 'receiver':{
         const card=cards[Number(b.dataset.card)],to=card.receivers?.[Number(b.dataset.ref)]
         if(to)srGoSite(to,{line:card.line||lineNumber(),col:card.col||1,code:card.code})
         return
       }
       case 'status':{
         const d=cards[Number(b.dataset.card)].links[Number(b.dataset.ref)]
         pane.classList.remove('shown');jump(d.line,d.col,d.file,cards[Number(b.dataset.card)].code);return
       }
       case 'parent':{
         const c=cards[Number(b.dataset.info)]
         pane.classList.remove('shown');jump(c.line,c.col,c.file,c.code);return
       }
     }
     if(b.dataset.do?.startsWith('go:'))pane.classList.remove('shown')
   }
   if(!same||!prev)follow(lineNumber(),false)
   else{
     const keep=pane.querySelector('.textScroll').scrollTop
     follow(lineNumber(),false)
     pane.querySelector('.textScroll').scrollTop=keep
   }
 }
 function parameterInfo(file,src,code,index){
   if(state?.file!==file||state.files[file]!==src)return
   const entry=state.model?.parameters.get(code)
   if(!entry)return
   const {skill,nums,effective,rows}=entry
   const row=rows.find(d=>d.index===index)
   if(!row||nums[index]==null)return
   const target=Object.hasOwn(state.files,row.at.file)?row.at:null
   // Quote the clause that actually uses this placeholder. Parameter names
   // are not inferred from column order or from another character's skill.
   const marker=new RegExp('#'+(index+1)+'\\[(?:i|f\\d*)\\]%?')
   const clause=String(skill.text||'').split(/[。！？\n]/u).find(line=>marker.test(line))
   const note=clause?'原型资料 · '+fromBook({...skill,text:clause.replace(marker,'【$&】')},nums):'此参数在原型文案中未单独标注。'
   return {signature:skill.kind+' · '+skill.title,detail:'行迹参数 '+code+' / '+index+'　Lv. '+effective+'　原值 '+fmt(nums[index]),note,target}
 }
 return {describe,parse,highlighted,refresh,follow,original,battleGuide,dataMoves,parameterInfo}
})()
function describeModule(ast,base,options){return srReadback.describe(ast,base,options)}
function refreshDescription(){srReadback.refresh()}
function followDescription(line,force,code){srReadback.follow(line,force,false,code)}
