// SRE / SRZ 0.7. A battle block is compiled to closures over lexical frames.
// No source text reaches a JavaScript evaluator. Only explicitly exposed
// combat capabilities and operations on lists, sets and maps may be called.
const srBattleRuntime=(()=>{
 'use strict'
 const argumentsFor=Object.freeze({
   stat:'unit local? log?', spritePanel:'unit local?', main:'', first:'except?',
   chooseAlly:'list preferred', chooseEnemy:'list preferred', segmentTarget:'title preferred?', living:'',
   available:'', targets:'', targetable:'enemy',
   strike:'unit tag run flags?', hitFrame:'index run', registerDamage:'type run family?', channel:'name', option:'key fallback spec?', trackResource:'name options?', deal:'unit enemy multiplier options?', shave:'unit enemy amount options?',
   implant:'unit enemy element turns name?', isFollow:'tag', energy:'unit amount fixed? source?',
   energyCap:'unit', sp:'amount source?', pay:'unit alternative?',
   heal:'unit amount from', loseLife:'unit amount', drain:'unit amount from',
   defeat:'unit', buff:'unit name turns mods? owner? converted?', advance:'unit percent source?',
   advanceGroup:'units percent source?', actNow:'unit', enqueue:'unit kind label run priority?',
   extraTurn:'unit cause? options?', addClock:'unit act', memoTurn:'unit run', emit:'event payload?',
   note:'text', random:'label', pick:'list label?',
   summon:'definition index?', dismiss:'enemy cancelHits?', transform:'unit form',
   restore:'unit reason?', command:'type title options defaultId hint? allowPlan?', decide:'kind label why options?',
   environment:'request', environmentDamage:'enemy amount label element? breakPower?', enemyAttack:'enemy options?',
   enemyTarget:'enemy', enemyLoseHP:'enemy amount unit', summonEnemy:'owner data side',
   grantShield:'unit from name turns amount limit? mode?', shieldOf:'unit from? name?',
   control:'from unit options', debuff:'from unit options', statusChance:'unit enemy chance kind? specificRes?', capture:'unit enemy', release:'unit',
   joy:'amount', charge:'battle unit amount ttl?', extraGoodTurns:'battle unit'
 })
 const methods=new Set(Object.keys(argumentsFor))
 const signature=new Map([...methods].map(key=>{
   const params=argumentsFor[key].split(' ').filter(Boolean)
   const min=params.filter(p=>!p.endsWith('?')).length
   return [key,{params:params.map(p=>p.replace(/\?$/,'')),min,max:params.length}]
 }))
 function checkCount(n,key,len){
   const {min,max}=signature.get(key)
   if(len<min||len>max)srError(n,'b.'+key+' 需要 '+(min===max?min:min+' 至 '+max)+' 个参数，实际给了 '+len+' 个')
 }
 const numeric=new Set('amount multiplier turns percent priority breakPower ttl index'.split(' '))
 const textual=new Set('tag name kind label event element cause reason title type family alternative'.split(' '))
 const bools=new Set(['fixed','allowPlan','cancelHits','local'])
 function checkValue(n,key,i,arg){
   const {params,min}=signature.get(key),name=params[i]
   if(arg==null&&i>=min)return
   const err=expected=>srError(n,'b.'+key+' 的 '+name+' 参数需要'+expected)
   if(numeric.has(name)&&!Number.isFinite(arg))err('有限数值')
   if(textual.has(name)&&typeof arg!=='string')err('文本')
   if(bools.has(name)&&typeof arg!=='boolean')err('布尔值')
   if((name==='run'||name==='act')&&!routines.has(arg))err('战斗函数')
   if((name==='list'||name==='units'||name==='converted')&&!Array.isArray(arg))err('列表')
   if((name==='flags'||name==='mods'||name==='payload')&&(!arg||typeof arg!=='object'||Array.isArray(arg)))err('记录')
 }
 const peers=new Set('param gain speed repeat isActive'.split(' '))
 const routines=new WeakSet(),readOnly=new WeakSet(),costs=new WeakMap()
 const limit=8192
 const blocked=new Set(['__proto__','prototype','constructor','then','caller','arguments','toJSON','__defineGetter__','__defineSetter__'])
 const safe=(node,key)=>{
   if(typeof key==='number'&&Number.isSafeInteger(key))return key
   if(typeof key!=='string'||key.length>512||blocked.has(key)||Object.hasOwn(Object.prototype,key))srError(node,'字段名非法或保留 '+(typeof key==='string'?key:''))
   return key
 }
 const checked=(n,v)=>{
   if(typeof v==='string'&&v.length>limit)srError(n,'文本超过 8192 字符')
   if(typeof v==='number'&&!Number.isFinite(v))srError(n,'计算结果不是有限数值，请检查字段、参数与除数')
   return v
 }
 const immutable=obj=>{
   if(obj!==null&&typeof obj==='object')readOnly.add(obj)
   return obj
 }
 // Mark nested constants too, including elements returned by list.find()
 // and map(). Inspect only value descriptors, never invoke a user getter.
 function constant(obj){
   if(!obj||typeof obj!=='object'||readOnly.has(obj))return obj
   immutable(obj)
   for(const d of Object.values(Object.getOwnPropertyDescriptors(obj)))if('value' in d)constant(d.value)
   return obj
 }
 const mutating=new Set(['push','pop','splice','sort','reverse','shift','unshift','set','clear','delete','add'])
 function writable(n,obj,k){
   if(!obj||typeof obj!=='object'||readOnly.has(obj)||costs.has(obj))srError(n,'不能修改只读值')
   if(Array.isArray(obj)){
     if(k!=='length'&&(!Number.isInteger(k)||k<0||k>=limit))srError(n,'列表写入需要 0 到 8191 的整数下标')
   }else if(typeof k==='string'&&Object.hasOwn(obj,k)){
     const desc=Object.getOwnPropertyDescriptor(obj,k)
     // A shared HP pool exposes hp and debt through forwarding setters.
     if(!desc.writable&&!desc.set)srError(n,'动态字段只允许读取 '+k)
   }
 }
 function read(n,obj,k){
   if(obj==null)srError(n,'空值无法读取 '+k+'，请先判断存在或使用 ?.')
   if(typeof obj==='function')srError(n,'不可读取函数的内部字段')
   if(k==='size'&&(obj instanceof Map||obj instanceof Set))return obj.size
   if(!Object.hasOwn(obj,k))return undefined
   const v=obj[k]
   if(typeof v==='function'&&!routines.has(v)&&!methods.has(k)&&!peers.has(k))return undefined
   if(v!==null&&typeof v==='object'&&(readOnly.has(obj)||k==='role'||k==='kit'||k==='cfg'||k==='white'||k==='base'||k==='formulas'))immutable(v)
   return v
 }
 function write(n,target,key,value){
   writable(n,target,key)
   if(Array.isArray(target)&&key==='length'&&(!Number.isInteger(value)||value<0||value>target.length))srError(n,'只允许缩短列表')
   if(!Object.hasOwn(target,key)&&!Array.isArray(target)&&Object.keys(target).length>=limit)srError(n,'记录字段过多')
   target[key]=checked(n,value)
   return value
 }
 function merge(n,target,items){
   for(const item of items)if(item!=null){
     if(typeof item!=='object'&&typeof item!=='string')continue
     for(const k of Object.keys(item))write(n,target,safe(n,k),read(n,item,k))
   }
   return target
 }
 const iterable=(n,src)=>{
   if(!Array.isArray(src)&&typeof src!=='string'&&!(src instanceof Map)&&!(src instanceof Set))srError(n,'遍历需要列表、集合、映射或文本')
   if((src.length??src.size)>limit)srError(n,'集合超过 8192 项')
   return src
 }
 const nativeLists=new Set('at includes indexOf some every find findIndex reduce map filter forEach sort pop push reverse slice splice shift unshift entries join'.split(' '))
 const needsFn=new Set('some every find findIndex reduce map filter forEach sort'.split(' '))
 const nativeText=new Set('includes indexOf startsWith endsWith slice at'.split(' '))
 const nativeMap=new Set('has get set delete clear entries keys values'.split(' '))
 const nativeSet=new Set('has add delete clear entries keys values'.split(' '))
 function builtin(obj,k){
   if(Array.isArray(obj))return nativeLists.has(k)?Array.prototype[k]:null
   if(typeof obj==='string')return nativeText.has(k)?String.prototype[k]:null
   if(typeof obj==='number')return k==='toFixed'||k==='toPrecision'?Number.prototype[k]:null
   if(obj instanceof Map)return nativeMap.has(k)?Map.prototype[k]:null
   if(obj instanceof Set)return nativeSet.has(k)?Set.prototype[k]:null
   return null
 }
 function runBuiltin(n,f,obj,k,args){
   if(readOnly.has(obj)&&mutating.has(k))srError(n,'不能更改只读集合')
   if(Array.isArray(obj)){
     if(needsFn.has(k)&&!(k==='sort'&&!args.length)&&!routines.has(args[0]))srError(n,k+' 需要一个规则函数')
     if((k==='push'||k==='unshift'||k==='splice')&&obj.length+args.length>limit)srError(n,'列表过长')
     if(k==='join'){
       const sep=args[0]??','
       if(typeof sep!=='string'||obj.length>limit||obj.some(x=>x!=null&&typeof x==='object'||typeof x==='function'))srError(n,'join 只能连接标量')
       if(obj.reduce((sum,x)=>sum+String(x??'').length,Math.max(0,obj.length-1)*sep.length)>limit)srError(n,'文本超过 8192 字符')
     }
   }else if(obj.size>=limit&&(k==='set'||k==='add'))srError(n,'集合过大')
   const v=f.apply(obj,args)
   if(k==='entries'||k==='values'||k==='keys')return Array.from(v)
   return checked(n,v)
 }
 const registered=fn=>{routines.add(fn);return fn}
 const math=immutable(Object.fromEntries('abs min max round trunc floor ceil sign sqrt'.split(' ').map(k=>[k,registered((...args)=>Math[k](...args))])))
 const emptyMeter=()=>({work:0,depth:0,pending:0,action:null})
 function tick(n,ctx){
   if(++ctx.meter.work>3000000)srError(n,'单次行动超过 300 万步，请检查循环和触发条件')
 }
 function globals(node){
   const lib={
     isRoutine:registered(value=>routines.has(value)),
     Math:math,Infinity,Boolean:registered(v=>!!v),Number:registered(v=>Number(v)),
     String:registered(v=>{
       if((v!==null&&typeof v==='object')||typeof v==='function')srError(node,'只允许将标量转成文本')
       return String(v)
     }),
     Object:immutable({
       values:registered(o=>Object.keys(o).map(k=>read(node,o,safe(node,k)))),
       assign:registered((o,...src)=>merge(node,o,src))
     }),
     bag:registered(src=>new Set(src==null?[]:iterable(node,src))),
     dict:registered(()=>new Map()),
     fail:registered(msg=>{throw Error(String(msg).slice(0,400))}),
     cap:registered((x,lo,hi)=>Math.min(hi,Math.max(lo,x))),
     // Deferred lookup also works in the IDE's checker, which has no battle.
     basicAttack:registered((...a)=>basicAttack(...a)),
     memberCount:registered(b=>memberCount(b)),
     performance:registered((...a)=>performance(...a)),
     charge:registered((...a)=>charge(...a)),
     elHit:registered((...a)=>elHit(...a)),
     whiteSpeed:registered((...a)=>whiteSpeed(...a)),
     get kits(){return immutable(kits)},
     get cones(){return immutable(cones)},
     get relics(){return immutable(relics)}
   }
   return lib
 }

 // Library routines execute in the calling battle. A module never retains
 // a combatant or a battle counter between calls.
 let current=null
 // A choice inside a script can start a synchronous planner rollout. Give
 // that separate battle its own context, then resume the original callback.
 function isolatedBattle(run){
   const previous=current
   current=null
   try{return run()}finally{current=previous}
 }
 function compile(node,module,site,imports=new Map()){
   const lib=globals(node)
   const origin={b:null,u:null,meter:emptyMeter()}
   const scope=(parent=null,loops=parent?.loops??0)=>({parent,loops,names:new Map()})
   const child=(parent,ctx=parent.ctx)=>({parent,ctx,slots:[]})
   const define=(s,n,name)=>{
     if(s.names.has(name))srError(n,'重复局部声明 '+name)
     if(!s.parent&&imports.has(name))srError(n,'与引入的战斗函数重名 '+name)
     const index=s.names.size
     s.names.set(name,index)
     return index
   }
   function variable(s,n,assign=false){
     const name=n.name
     let hops=0
     for(let p=s;p;p=p.parent,hops++)if(p.names.has(name)){
       const index=p.names.get(name)
       if(assign&&!p.parent)srError(n,'模块级值只读，请将战斗状态写入角色')
       const frame=hops===0?f=>f:hops===1?f=>f.parent:f=>{
         for(let i=0;i<hops;i++)f=f.parent
         return f
       }
       return assign?(f,fn)=>fn(frame(f).slots,index):f=>frame(f).slots[index]
     }
     if(!assign&&imports.has(name))return ()=>imports.get(name).run
     if(!assign&&Object.hasOwn(lib,name))return ()=>lib[name]
     srError(n,'没有声明 '+name)
   }
   function pattern(s,p){
     if(!p)return ()=>{}
     const fallback=p.fallback&&expression(s,p.fallback)
     let bind
     if(p.k==='pickFields'){
       const fields=p.items.map(({at,name,value})=>[safe(at,name),pattern(s,value)])
       bind=(f,v)=>{for(const [k,take]of fields)take(f,read(p,v,k))}
     }else if(p.k==='unpack'){
       const items=p.items.map(t=>pattern(s,t))
       bind=(f,v)=>items.forEach((take,j)=>take(f,read(p,v,j)))
     }else{
       const index=define(s,p,p.name)
       bind=(f,v)=>{f.slots[index]=v}
     }
     return fallback?(f,v)=>bind(f,v===undefined?fallback(f):v):bind
   }
   function args(s,items){
     const values=items.map(t=>expression(s,t.k==='spread'?t.x:t))
     if(!items.length)return ()=>[]
     if(!items.some(t=>t.k==='spread'))return f=>values.map(v=>v(f))
     return f=>{
       const a=[]
       values.forEach((get,j)=>{
         const node=items[j],x=get(f)
         if(node.k!=='spread')a.push(x)
         else{
           const list=iterable(node,x)
           if(a.length+(list.length??list.size)>limit)srError(node,'展开后超过 8192 项')
           a.push(...list)
         }
       })
       return a
     }
   }
   function record(s,n){
     const keys=new Set()
     const setters=new Map()
     for(const t of n.items)if(t.k==='setter'){
       const key=safe(t,t.key)
       if(setters.has(key))srError(t,'重复的写入函数 '+key)
       if(!n.items.some(v=>v.k==='getter'&&v.key===key))srError(t,'写入函数需要同名的读取函数 '+key)
       setters.set(key,expression(s,t.x))
     }
     const all=n.items.map(t=>{
       if(t.k==='setter')return ()=>{}
       const get=expression(s,t.x)
       if(t.k==='spread')return (f,r)=>merge(t,r,[get(f)])
       if(t.index){
         const key=expression(s,t.index)
         return (f,r)=>write(t,r,safe(t,key(f)),get(f))
       }
       const key=safe(t,t.key)
       if(keys.has(key))srError(t,'重复记录字段 '+key)
       keys.add(key)
       if(t.k==='getter')return (f,r)=>Object.defineProperty(r,key,{get:get(f),set:setters.get(key)?.(f),enumerable:true})
       return (f,r)=>{r[key]=get(f)}
     })
     return f=>{
       const r={}
       for(const apply of all)apply(f,r)
       return r
     }
   }

   // A queued callback retains its battle frame. Nested reactions borrow the
   // current battle, even if the helper only takes a unit instead of (b,u).
   function context(parent,args,expectsBattle){
     const b=args[0],prior=current||parent.ctx
     if(!b||typeof b!=='object'||prior.b&&prior.b!==b||!expectsBattle&&!costs.has(b)&&(!Array.isArray(b.party)||typeof b.strike!=='function'||!b.world))return prior
     let meter=costs.get(b)
     if(!meter){
       meter=emptyMeter()
       costs.set(b,meter)
       if(typeof b.targetable==='function')registered(b.targetable)
       // Trusted host characters may also supply a performance. Expose
       // these specific entry points, never an arbitrary property named run.
       for(const unit of b.party||[]){
         const role=unit.role
         for(const f of [role?.show?.run,role?.show?.name,role?.extraGoodTurns])if(typeof f==='function')registered(f)
       }
     }
     // Follow-ups and enemy actions are real actions too. The runner owns
     // b.action. Switching skill callbacks inside one action cannot reset it.
     if(!meter.depth&&b.action&&b.action!==meter.action){
       meter.action=b.action
       meter.work=0
     }
     const actor=args[1]?.uid?args[1]:prior.u||b.party?.find?.(u=>u.id===module.key)
     if(prior.b===b&&prior.u===actor)return prior
     return {b,u:actor,meter}
   }
   function routine(s,n){
     const local=scope(s,0)
     const self=define(local,n,'this')
     const params=n.params.map(p=>pattern(local,p))
     const expectsBattle=n.params[0]?.name==='b'
     const rest=n.params.findIndex(p=>p.k==='rest')
     if(rest>=0&&rest!==params.length-1)srError(n,'展开参数必须是最后一个')
     const body=statements(local,n.body)
     return parent=>registered(function(...a){
       const ctx=context(parent,a,expectsBattle),previous=current
       const f=child(parent,ctx)
       f.slots[self]=this
       tick(n,ctx)
       if(++ctx.meter.depth>56)srError(n,'战斗函数超过 56 层调用，请检查递归或事件循环')
       current=ctx
       try{
         for(let i=0;i<params.length;i++){
           if(n.params[i].name==='mark'&&typeof a[i]==='function'&&ctx.b===a[0])registered(a[i])
           params[i](f,i===rest?a.slice(i):a[i])
         }
         return body(f)?.value
       }catch(e){
         if(e.srLocated)throw e
         srError(n,e.message||'战斗函数失败')
       }finally{ctx.meter.depth--;current=previous}
     })
   }
   const report=(n,op,name)=>{
     if(!site)return
     const write=site(module,n,op,name)
     return write?(f,value)=>{const c=f.ctx;if(c.u&&c.b?.action)write(c,value)}:null
   }
   const effects=new Set('deal strike pay sp energy buff heal implant advance advanceGroup actNow drain defeat addClock extraTurn enqueue joy charge shave emit gain note elHit performance'.split(' '))
   function chain(s,n){
     const base=expression(s,n.x)
     const steps=n.steps.map((p,i)=>{
       if(p.k==='access'){
         if(p.name!=null){
           safe(p,p.name)
           if(!i&&n.x.k==='var'&&n.x.name==='b'&&n.steps[i+1]?.k==='invoke'&&!methods.has(p.name))srError(p,'战斗接口不存在 b.'+p.name)
         }
         return {...p,key:p.x?expression(s,p.x):null}
       }
       const name=i?n.steps[i-1].name:n.x.name
       if(i===1&&n.x.k==='var'&&n.x.name==='b'&&methods.has(name)&&!p.args.some(a=>a.k==='spread')){
         checkCount(p,name,p.args.length)
         p.args.forEach((arg,j)=>{if(arg.k==='value')checkValue(arg,name,j,arg.v)})
       }
       const log=effects.has(name)?report(p,'call',name):null
       // An effect can change the recipient's rules without changing a number.
       // Record the caller, not just the emit inside the helper's library.
       const send=!i&&n.x.k==='var'&&name==='deliverEffect'&&imports.has(name)&&report(p,'send','')
       return {...p,log,send,args:args(s,p.args)}
     })
     return f=>{
       let value=base(f),receiver=null,key=null,method=null
       for(let i=0;i<steps.length;i++){
         const p=steps[i]
         if(p.soft&&value==null&&!method)return undefined
         if(p.k==='access'){
           key=p.key?safe(p,p.key(f)):p.name
           receiver=value
           method=steps[i+1]?.k==='invoke'?builtin(receiver,key):null
           value=method||read(p,receiver,key)
           continue
         }
         const argv=p.args(f)
         if(method)value=runBuiltin(p,method,receiver,key,argv)
         else{
           if(typeof value!=='function')srError(p,'不能调用 '+(key??n.x.name??'空值'))
           if(!routines.has(value)&&!(receiver===f.ctx.b&&methods.has(key))&&!(receiver&&peers.has(key)))srError(p,'不可调用的接口 '+key)
           if(receiver===f.ctx.b&&methods.has(key)){
             checkCount(p,key,argv.length)
             for(let j=0;j<argv.length;j++)checkValue(p,key,j,argv[j])
           }
           if(key==='enqueue'&&++f.ctx.meter.pending>3000)srError(p,'本场排队超过 3000 次')
           p.log?.(f)
           if(p.send&&value===imports.get('deliverEffect').run&&argv[0]===f.ctx.b&&typeof argv[5]==='string'&&typeof argv[3]?.name==='string'){
             p.send(f,{label:argv[5].slice(0,60)+' → '+argv[3].name.slice(0,60)})
           }
           try{value=value.apply(receiver,argv)}
           catch(e){if(e.srLocated)throw e;srError(p,e.message||'调用失败')}
         }
         key=receiver=method=null
       }
       return value
     }
   }

   // Resolve the left side once, before reading the right side. Selecting
   // a random target twice here would also advance the battle seed twice.
   function destination(s,x){
     if(x.k==='var')return variable(s,x,true)
     if(x.k!=='chain'||x.steps.at(-1)?.k!=='access'||x.steps.some(t=>t.soft))srError(x,'需要可写的变量或字段')
     const p=x.steps.at(-1),key=p.x&&expression(s,p.x)
     if(p.name!=null)safe(p,p.name)
     const obj=x.steps.length>1?chain(s,{...x,steps:x.steps.slice(0,-1)}):expression(s,x.x)
     return (f,fn)=>fn(obj(f),key?safe(p,key(f)):p.name)
   }
   function assign(s,n){
     const dst=destination(s,n.x),op=n.op,rhs=n.y&&expression(s,n.y)
     const log=n.x.k==='chain'&&report(n,'resource',n.x.steps.at(-1).name||'状态')
     const receive=site&&n.x.k==='chain'&&[undefined,null,'handled'].includes(n.x.steps.at(-1).name)&&report(n,'receive','')
     return f=>dst(f,(obj,key)=>{
       const trace=log&&obj===f.ctx.u?.state
       const before=op==='='&&!trace?undefined:read(n,obj,key)
       if(op==='??='&&before!=null)return before
       const right=rhs?.(f)
       let value
       switch(op){
         case '=':case '??=':value=right;break
         case '+=':value=before+right;break
         case '-=':value=before-right;break
         case '*=':value=before*right;break
         case '/=':value=before/right;break
         case '%=':value=before%right;break
         case '++':value=+before+1;break
         case '--':value=+before-1;break
         default:srError(n,'未知赋值运算')
       }
       write(n,obj,key,value)
       // Only the addressed unit can acknowledge a packet. Ordinary handled
       // flags (e.g. activating an ultimate) have no source or skill values.
       if(receive&&key==='handled'&&value===true&&obj.unit===f.ctx.u&&Array.isArray(obj.values)&&typeof obj.code==='string'&&typeof obj.source?.name==='string'){
         receive(f,{label:obj.code.slice(0,60)+' ← '+obj.source.name.slice(0,60)})
       }
       if(trace&&before!==value&&Number.isFinite(value))log(f,{start:Number.isFinite(before)?before:0,end:value})
       return n.k==='postfix'?+before:value
     })
   }
   function expression(s,n){
     if(!s.parent&&(n.k==='assign'||n.k==='postfix'||n.k==='prefix'&&['++','--'].includes(n.op)||n.k==='chain'&&n.steps.some(t=>t.k==='invoke')))srError(n,'模块初始化不可调用或赋值，请在 setup 中执行')
     switch(n.k){
       case 'value':checked(n,n.v);return ()=>n.v
       case 'var':return variable(s,n)
       case 'record':return record(s,n)
       case 'list':return args(s,n.items)
       case 'chain':return chain(s,n)
       case 'lambda':return routine(s,n)
       case 'assign':case 'postfix':return assign(s,n)
       case 'prefix':{
         if(n.op==='++'||n.op==='--')return assign(s,n)
         const val=expression(s,n.x)
         return n.op==='!'?f=>!val(f):n.op==='-'?f=>checked(n,-val(f)):f=>checked(n,+val(f))
       }
       case 'choice':{
         const test=expression(s,n.test),yes=expression(s,n.yes),no=expression(s,n.no)
         return f=>test(f)?yes(f):no(f)
       }
       case 'op':{
         const a=expression(s,n.x),b=expression(s,n.y)
         switch(n.op){
           case '&&':return f=>a(f)&&b(f)
           case '||':return f=>a(f)||b(f)
           case '??':return f=>a(f)??b(f)
           case '==':return f=>a(f)===b(f)
           case '!=':return f=>a(f)!==b(f)
           case '<':return f=>a(f)<b(f)
           case '>':return f=>a(f)>b(f)
           case '<=':return f=>a(f)<=b(f)
           case '>=':return f=>a(f)>=b(f)
           case '+':return f=>checked(n,a(f)+b(f))
           case '-':return f=>checked(n,a(f)-b(f))
           case '*':return f=>checked(n,a(f)*b(f))
           case '/':return f=>checked(n,a(f)/b(f))
           case '%':return f=>checked(n,a(f)%b(f))
         }
       }
     }
     srError(n,'无法识别的战斗表达式')
   }
   const brk=Symbol('break'),next=Symbol('continue')
   function block(s,body){
     const code=statements(scope(s),body)
     return f=>code(child(f))
   }
   function statement(s,n){
     if(n.k==='let'){
       const get=n.x&&expression(s,n.x),bind=pattern(s,n.dest)
       return f=>{bind(f,get?.(f))}
     }
     if(n.k==='exec'){
       if(!['chain','assign','prefix','postfix','op','choice'].includes(n.x.k))srError(n,'需要赋值或调用')
       const get=expression(s,n.x)
       return f=>{get(f)}
     }
     if(n.k==='delete'){
       if(n.x.k!=='chain')srError(n,'只能删除记录字段')
       const dst=destination(s,n.x)
       return f=>{dst(f,(v,k)=>{writable(n,v,k);delete v[k]})}
     }
     if(n.k==='return'){
       const value=n.x&&expression(s,n.x)
       return f=>({value:value?.(f)})
     }
     if(n.k==='branch'){
       const yes=block(s,n.yes),no=n.no.length?block(s,n.no):null,test=expression(s,n.test)
       return f=>test(f)?yes(f):no?.(f)
     }
     if(n.k==='block')return block(s,n.body)
     if(n.k==='ensure'){
       const body=block(s,n.body),always=block(s,n.always)
       return f=>{try{return body(f)}finally{const out=always(f);if(out)return out}}
     }
     if(n.k==='break'||n.k==='continue'){
       if(!s.loops)srError(n,'此处不在循环中')
       return n.k==='break'?()=>brk:()=>next
     }
     if(['each','times','while'].includes(n.k)){
       const local=scope(s,s.loops+1),bind=pattern(local,n.dest)
       const get=expression(s,n.test||n.x),body=statements(local,n.body)
       return f=>{
         let count=0
         function step(item){
           if(++count>limit)srError(n,'单次循环超过 8192 次')
           tick(n,f.ctx)
           const inner=child(f)
           bind(inner,item)
           return body(inner)
         }
         if(n.k==='each'){
           for(const val of iterable(n,get(f))){
             const out=step(val)
             if(out===brk)break
             if(out&&out!==next)return out
           }
         }else{
           const times=n.k==='times'?get(f):0
           if(n.k==='times'&&!(Number.isSafeInteger(times)&&times>=0&&times<=limit))srError(n,'重复次数应为 0 到 8192 的整数')
           while(n.k==='times'?count<times:get(f)){
             const out=step(count)
             if(out===brk)break
             if(out&&out!==next)return out
           }
         }
       }
     }
     srError(n,'未知语句 '+n.k)
   }

   function statements(s,body){
     const defs=body.filter(x=>x.k==='routine').map(n=>[define(s,n,n.name),n])
     const code=body.filter(x=>x.k!=='routine').map(n=>[n,statement(s,n)])
     const init=defs.map(([idx,n])=>[idx,routine(s,n)])
     return f=>{
       for(const [index,fn] of init)f.slots[index]=fn(f)
       for(const [where,run] of code){
         tick(where,f.ctx)
         const out=run(f)
         if(out)return out
       }
     }
   }
   const s=scope(),frame=child(null,origin),role={},systems=[],exports=new Map()
   const locals=node.members.filter(t=>t.k==='let'||t.k==='routine'&&t.kind==='fn')
   statements(s,locals)(frame)
   for(const value of frame.slots)constant(value)
   if(module.kind==='library'){
     for(const d of node.members){
       if(d.k==='let')continue
       if(d.k==='system'){
         if(!d.name)srError(d,'库中的共享系统需要名称')
         continue
       }
       if(d.k!=='routine'||d.kind!=='fn')srError(d,'战斗函数库只能声明 fn 函数、只读局部量和具名系统')
       exports.set(d.name,{node:d,run:frame.slots[s.names.get(d.name)]})
     }
   }
   const reserved=new Set('id name identity path element energy start stats kit basic skill ultimate enhanced sourceFile patch prototypeId srValues'.split(' '))
   for(const t of node.members){
     if(t.k==='let'||t.kind==='fn')continue
     if(t.k==='system'){
       const v=expression(s,t.x)(frame)
       const hooks=['on','stats','sharedStats','finishStats','convert','hit','toughness','window','init','ready']
       const meta=['equipped','wearer','events','paths']
       const keys=Object.keys(v||{})
       if(!keys.some(k=>hooks.includes(k))||keys.some(k=>k!=='order'&&!meta.includes(k)&&(!hooks.includes(k)||!routines.has(v[k]))))srError(t,'系统只接受受支持的事件函数和筛选条件')
       if(Object.hasOwn(v,'order')&&!Number.isSafeInteger(v.order))srError(t,'系统 order 应为整数')
       for(const k of meta)if(Object.hasOwn(v,k)){
         const list=v[k]
         if(!Array.isArray(list)||!list.length||list.some(x=>typeof x!=='string'||!x.trim()||x.length>128)||new Set(list).size!==list.length)
           srError(t,k+' 需要一组不重复的非空文本')
         if(k==='events'&&!v.on)srError(t,'筛选 events 时还需定义 on')
       }
       if(v.wearer&&(v.on||v.init||v.ready||v.toughness||v.window))srError(t,'wearer 只用于单个目标的属性和命中回调。全队事件请使用 equipped')
       if(t.name!=null&&(!t.name.trim()||t.name.length>128||systems.some(s=>s.name===t.name)))srError(t,'共享系统名称无效或重复 '+t.name)
       const digest=t.name&&JSON.stringify(t.x,(k,val)=>k==='at'||k==='end'?undefined:val)
       systems.push({name:t.name,digest,node:t,callbacks:v})
       continue
     }
     const k=safe(t,t.slot||t.name)
     if(Object.hasOwn(role,k)||t.k!=='move'&&reserved.has(k))srError(t,'重复或保留的战斗定义 '+k)
     if(t.k==='routine')role[k]=routine(s,t)(frame)
     else if(t.k==='data')role[k]=constant(expression(s,t.x)(frame))
     else if(t.k==='move'){
       const move=expression(s,t.x)(frame)
       if(!t.name.trim()||!move||!routines.has(move.run)||move.ready!=null&&!routines.has(move.ready))srError(t,'招式需要名称和 run 函数，可用条件 ready 也应为函数')
       role[k]={name:t.name,...move}
     }else srError(t,'未知的战斗声明')
   }
   for(const name of ['on','setup','modifiers','share','modifyHit','actions','onDefeat','afterTurn']){
     if(Object.hasOwn(role,name)&&!routines.has(role[name]))srError(node,'需要战斗函数 '+name)
   }
   for(const name of ['state','fields','traces']){
     if(Object.hasOwn(role,name)&&(!role[name]||typeof role[name]!=='object'||Array.isArray(role[name])))srError(node,name+' 需要记录')
   }
   const dataNode=k=>node.members.find(t=>t.k==='data'&&t.name===k)||node
   for(const [key,v]of Object.entries(role.state||{}))if(v!==null&&!Number.isFinite(v)&&!['boolean','string'].includes(typeof v))srError(dataNode('state'),'开局状态只接受数值、布尔、文本或 null，临时集合可在 setup 创建 '+key)
   for(const [key,v]of Object.entries(role.fields||{}))if(!Array.isArray(v)||typeof v[0]!=='string'||!Number.isFinite(v[1])||v[1]<0||v.length>3||v.length===3&&(!Number.isInteger(v[2])||v[2]<0||v[2]>6))srError(dataNode('fields'),'资源字段需要 [名称, 上限, 小数位数] '+key)
   for(const [key,v]of Object.entries(role.traces||{}))if(!Number.isInteger(v)||v<1||v>(key==='basic'?10:15))srError(dataNode('traces'),'行迹等级无效 '+key)
   if(role.openingSP&&(!Array.isArray(role.openingSP)||role.openingSP.some(g=>!g||!Number.isSafeInteger(g.amount)||g.amount<0||g.amount>99||g.rank!==undefined&&(!Number.isInteger(g.rank)||g.rank<0||g.rank>6)||g.trace!==undefined&&!role.traceNodes?.includes(g.trace))))srError(dataNode('openingSP'),'初始战技点上限需要 amount 和可选的 trace、rank')
   if(role.traceNodes&&(!Array.isArray(role.traceNodes)||!role.traceNodes.every(v=>typeof v==='string'&&v.trim())))srError(dataNode('traceNodes'),'额外能力需要名称列表')
   if(role.rank!=null&&(!Number.isInteger(role.rank)||role.rank<0||role.rank>6))srError(dataNode('rank'),'初始星魂需要 0 到 6 的整数')
   return {role,systems,exports}
 }
 return {compile,argumentsFor,isolatedBattle}
})()
