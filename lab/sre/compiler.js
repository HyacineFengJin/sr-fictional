// Typed closures. Only the fixed host registry can reach the engine.
// A battle worker can install multiple saved projects. A quoted prototype
// always resolves against the original registry, irrespective of save order.
const srBaselines=new WeakMap()
// Mount the stock catalog before user modules. A private library named
// Battle must never alter the combat logic of unrelated built-in roles.
function srLoad({lib,files,projects,checkAll=false},nativeFiles){
 if(projects){
   const items=Object.keys(files||{}).length?[...projects,{files}]:projects
   return srInstallWorkspace(lib,nativeFiles,items,{checkAll})
 }
 const catalog=srInstall(lib,nativeFiles)
 if(!Object.keys(files).length)return catalog
 const user=srInstall(srWithLibraries(lib,files),nativeFiles,true)
 const ids=new Set(user.roles)
 const modules=user.modules.filter(m=>!m.builtin)
 const names=new Set(modules.map(m=>m.name))
 return {...user,kitData:{...catalog.kitData,...user.kitData},kitAliases:{...catalog.kitAliases,...user.kitAliases},
   modules:[...modules,...catalog.modules.filter(m=>!names.has(m.name)&&(!m.builtin||!ids.has(m.id)))]}
}
function srInstall(files,nativeFiles={},projectOnly=false,source=null,onCompiled=null,publish=false){
 const site=source?srSourceWriter(source):null
 const api=srAPI(),modules=new Map(),active=new Map(),paths=[],meters=new WeakMap(),nativeById=new Map()
 if(!srBaselines.has(roles))srBaselines.set(roles,{
   hosts:new Map(roles),kits:{...kits},traces:{...traceStats},sets:{...rolledSets},systems:new Map(),sharedSystems:new Map(),natives:new Map(),libraries:new Map(),projects:0
 })
 const baseline=srBaselines.get(roles),project=++baseline.projects
 // Initial state (including instance overrides) is normalized for every
 // combatant before the first SR path or character setup can inspect a peer.
 if(!baseline.initResources){
   baseline.initResources=new WeakMap()
   defineSystem({init(b){
     for(const u of b.party)baseline.initResources.get(u.role)?.(b,u)
   }})
 }
 const kitAliases={}
 const types=new Map(Object.entries({数值:'num',num:'num',布尔:'bool',bool:'bool',文本:'text',text:'text',单位:'unit',unit:'unit',单位组:'group',group:'group',数列:'numbers',numbers:'numbers',状态:'status',status:'status',void:'void'}))
 const check=(node,ok,msg)=>{if(!ok)srError(node,msg)}
 const namedType=(node,type)=>types.get(type)??srError(node,'未知类型 '+type)
 const eq=(node,a,b)=>check(node,a===b,'类型不符，应为 '+b+'，实际为 '+a)
 const {resourceTicks}=api
 const finite=(node,x)=>{
   if(typeof x==='number'&&!Number.isFinite(x))srError(node,'数值无效，请检查除数与参数')
   if(typeof x==='string'&&x.length>8192)srError(node,'文本过长')
   return x
 }
 const meter=(b,node)=>{
   let m=meters.get(b)
   if(!m){m={steps:0,depth:0,queued:0};meters.set(b,m)}
   if(++m.steps>3000000)srError(node,'本场超过 300 万条指令')
   return m
 }
 const invoke=(node,c,fn)=>{
   const m=meter(c.b,node)
   if(++m.depth>40)srError(node,'调用超过 40 层，请检查递归')
   try{return fn()}catch(e){
     if(e.srLocated)throw e
     const t=node.at
     throw Object.assign(Error(t.file+':'+t.line+':'+t.col+' · '+e.message),{srLocated:true})
   }finally{m.depth--}
 }
 const implicit=srLinkedPacks.get(files)
 if(Object.keys(files).length-(implicit?.size||0)>80)throw Error('最多同时加载 80 份 SRE 文件')
 for(const [file,src] of Object.entries(files)){
   // An implicitly imported stock module keeps its original dependency
   // graph, even when this particular project supplies a local Battle.
   const entry=projectOnly&&implicit?.has(file)&&baseline.libraries.get(file)
   const m=entry&&entry.source===src?entry.module:srParse(file,src)
   check(m,!modules.has(m.name),'重复的模块 '+m.name)
   modules.set(m.name,m)
 }
 const privateNatives=[],parents=new Set(),replacements=new Set()
 for(const m of modules.values())if(m.kind==='role'){
   if(m.parent)parents.add(m.parent)
   else if(m.builtinId===null)replacements.add(m.key)
 }
 for(const [file,source] of Object.entries(nativeFiles)){
   const entry=projectOnly&&baseline.natives.get(file)
   const m=entry&&entry.source===source?entry.module:srParse(file,source)
   check(m,m.kind==='role'&&!nativeById.has(m.key),'内置角色编号重复或文件不是角色 '+file)
   m.builtin=true
   nativeById.set(m.key,m)
   if((!projectOnly||parents.has(m.name))&&!replacements.has(m.key)){
     const shadow=modules.get(m.name)
     if(shadow){
       check(m,shadow.builtinId===m.key,'内置角色名称冲突 '+m.name)
       privateNatives.push(m)
     }else modules.set(m.name,m)
   }
 }
 const enabled=(section,u)=>!section||section.category==='talent'||
   section.category==='tech'&&u.tech||section.category==='rank'&&u.rank>=section.index||
   section.category==='trace'&&!u.disabledTraces?.includes(section.title)
 const unique=(map,key,val,node)=>{
   check(node,!map.has(key)||map.get(key)===val,'名称冲突 '+key)
   map.set(key,val)
 }
 function link(m){
   if(m.linked)return m
   check(m,!m.linking,'模块循环依赖 '+m.name);m.linking=true
   m.defs=new Map();m.own=new Map()
   if(m.parent||!m.builtin&&nativeById.has(m.builtinId)){
     const base=m.parent?modules.get(m.parent):nativeById.get(m.builtinId)
     check(m,m.kind==='role'&&base?.kind==='role','找不到可继承角色 '+m.parent)
     m.base=link(base)
     m.defs=new Map(base.defs)
   }
   if(m.kind==='role'){
     m.prototypeId=m.base?.prototypeId??m.builtinId??m.key
     if(m.prototypeId!==m.key){
       check(m,!baseline.hosts.has(m.key)&&!nativeById.has(m.key)&&!Object.hasOwn(baseline.kits,m.key),
         '已有角色只能继承同编号原型，独立派生请使用新编号 '+m.key)
     }
   }
   for(const use of m.uses){
     const lib=modules.get(use.name)
     check(use,lib&&lib.kind!=='role','找不到库或命途 '+use.name)
     for(const [key,v] of link(lib).own){
       // The parent retains its compiled library bindings. A repeated
       // import in the child picks up this project's copy of the library.
       if(m.base?.defs.get(key)?.owner?.name===lib.name)m.defs.set(key,v)
       else unique(m.defs,key,v,use)
     }
   }
   for(const d of m.members){
     if(!['fn','signal','resource','scale','constant','status'].includes(d.k))continue
     check(d,!api.refs.has(d.name)&&!api.methods.has(d.name)&&!api.events.has(d.name),'内置名称 '+d.name+' 不可重复定义')
     d.owner=m
     if(d.k==='constant')d.read=c=>c.u.role.srValues?.get(d)?.(c)??d.n
     else if(d.k==='scale'){
       check(d,m.kind==='role'&&d.slot!=='enhanced','成长需关联角色的普攻、战技、终结技或天赋')
       check(d,d.values.length>0&&d.values.length<=(d.slot==='basic'?10:15),'成长表长度不合法')
       d.read=c=>{
         const lv=traceLevel(c.u.role.kit||{},c.u.rank,c.u.traces,d.slot)
         return d.values[lv-1]??srError(d,d.name+' 缺少 '+lv+' 级数值')
       }
     }else if(d.k==='status'){
       check(d,Number.isSafeInteger(d.cap)&&d.cap>0,'状态上限应为正整数 '+d.name)
       check(d,Number.isSafeInteger(d.turns)&&d.turns>0,'持续回合应为正整数 '+d.name)
       const mods={}
       d.side='both'
       for(const p of d.values){
         const key=api.statKey(p.name)
         check(p,key&&!Object.hasOwn(mods,key),'未知或重复的状态属性 '+p.name)
         const side=api.statusSide(key)
         if(side!=='both'){
           check(p,d.side==='both'||d.side===side,'同一状态不能混用我方与敌方专属属性 '+p.name)
           d.side=side
         }
         check(p,Number.isFinite(p.n*d.cap),'状态属性超出范围 '+p.name)
         mods[key]=p.n
       }
       const value={name:d.name,cap:d.cap,turns:d.turns,mods}
       d.type='status';d.read=()=>value
     }else if(d.k==='resource'){
       check(d,m.kind!=='library','资源需由角色或命途持有')
       check(d,Number.isInteger(d.precision)&&d.precision>=0&&d.precision<=6,'资源精度须为 0 至 6 的整数')
       const scale=10**d.precision,cap=resourceTicks(d.cap,scale),start=resourceTicks(d.start,scale)
       check(d,cap>0&&start<=cap,'资源上限或初始值无效')
       d.cap=cap/scale;d.start=start/scale
       const shared=m.kind==='path'
       d.key=shared?'sr.'+m.name+'.'+d.name:d.name
       d.bag=c=>shared?c.b.world:c.u.state
       d.read=c=>d.bag(c)[d.key]??d.start
       d.write=(c,n,node,locate)=>{
         const where=node??d,bag=d.bag(c)
         if(shared&&!Object.hasOwn(bag,d.key))srError(where,'命途未激活 '+m.name)
         const wanted=resourceTicks(n,scale)
         if(!Number.isFinite(wanted))srError(where,(d.precision?'资源不足或超出安全范围 ':'资源不足或非整数 ')+d.name+' = '+n)
         const before=d.read(c),ticks=Math.min(wanted,cap),after=ticks/scale
         bag[d.key]=after
         if(!node||before===after)return
         locate?.(c,{start:before,end:after})
         invoke(node,c,()=>c.b.emit('srResourceChange',{
           project,unit:c.u,actor:c.actor??c.u,shared,path:shared?m.name:'',
           name:d.name,label:d.label,cap:d.cap,precision:d.precision,before,after,
           delta:(ticks-resourceTicks(before,scale))/scale,overflow:(wanted-ticks)/scale
         }))
       }
     }else{
       d.params=d.params.map(p=>{
         const type=namedType(p,p.type)
         check(p,type!=='void','参数不能是 void')
         return {...p,type,names:[p.name]}
       })
       check(d,new Set(d.params.map(x=>x.name)).size===d.params.length,'参数重名')
       d.type=namedType(d,d.type||'void')
       d.mode=d.type==='void'?'write':'read'
       d.key='sr:'+project+':'+m.name+':'+d.name
     }
     unique(m.own,d.name,d,d);unique(m.defs,d.name,d,d)
   }
   m.linked=true
   return m
 }
 const linked=[...modules.values(),...privateNatives]
 for(const m of linked)link(m)
 const gear=srGearDeclarations(linked.filter(m=>m.kind==='path'||!implicit?.has(m.file)))
 for(const id of Object.keys(gear.cones))if(Object.hasOwn(cones,id))throw Error('光锥编号已被使用 '+id)
 for(const id of Object.keys(gear.sets))if(Object.hasOwn(relics,id))throw Error('套装编号已被使用 '+id)
 const local=(env,node,name,type)=>{
   check(node,!env.has(name)&&!api.refs.has(name)&&!env.module.defs.has(name),'局部名称冲突 '+name)
   env.set(name,type)
 }
 const envFor=(module,mode='write',ret='void',base)=>Object.assign(new Map(base),{module,mode,ret,deferred:!!base?.deferred})
 const fork=env=>envFor(env.module,env.mode,env.ret,env)
 const put=(c,values)=>({...c,vars:{...c.vars,...values}})
 const bind=(c,names,values)=>({...c,vars:Object.fromEntries(names.map((name,i)=>[name,values[i]]))})
 const allow=(node,env,mode)=>{
   if(mode==='read'||env.mode==='write'&&mode!=='passive'||env.mode==='passive'&&mode==='passive')return
   srError(node,'此处不允许 '+mode+' 操作，检查被动、条件和纯函数')
 }
 function argumentsFor(node,env,method){
   const params=method.params,slots=Array(params.length),order=[]
   let named=false
   node.args.forEach((arg,i)=>{
     const pos=arg.name?params.findIndex(p=>p.names.includes(arg.name)):i
     check(arg,arg.name||!named,'位置参数应在具名参数之前')
     if(arg.name)named=true
     check(arg,params[pos]&&!slots[pos],'未知、多余或重复参数 '+(arg.name||i+1))
     if(!method.k&&params[pos].names.includes('stat')&&arg.value.k==='lit'){
       check(arg,api.statKey(arg.value.v),'未知面板属性 '+arg.value.v)
     }
     if(!method.k&&params[pos].names.includes('layers')&&arg.value.k==='lit'&&typeof arg.value.v==='number')
       check(arg,Number.isSafeInteger(arg.value.v)&&arg.value.v>0,'层数必须是正整数')
     const x=slots[pos]=expression(arg.value,env,params[pos].type)
     order.push([pos,x])
   })
   params.forEach((p,i)=>check(node,p.optional||slots[i],'缺少参数 '+p.names[0]))
   return c=>{const values=Array(params.length);for(const [i,x] of order)values[i]=x(c);return values}
 }
 const ops={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b,'%':(a,b)=>a%b,
   '>':(a,b)=>a>b,'<':(a,b)=>a<b,'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b}
 function expression(x,env,expected){
   const ex=(n,t)=>expression(n,env,t)
   let type,run
   if(x.k==='lit'){
     type={number:'num',string:'text',boolean:'bool'}[typeof x.v];run=()=>x.v
   }else if(x.k==='ref'){
     const def=env.module.defs.get(x.name),ref=api.refs.get(x.name)
     if(env.has(x.name)){type=env.get(x.name);run=c=>c.vars[x.name]}
     else if(def?.read){type=def.type??'num';run=def.read}
     else if(ref){type=ref.type;run=ref.get}
     else srError(x,'未知名称 '+x.name)
   }else if(x.k==='field'){
     const obj=ex(x.x),field=api.fields.get(obj.type)?.get(x.name)
     check(x,field,obj.type+' 没有字段 '+x.name)
     type=field.type;run=c=>invoke(x,c,()=>field.get(obj(c),c))
   }else if(x.k==='unary'){
     type=x.op==='!'?'bool':'num'
     const a=ex(x.x,type);run=c=>type==='bool'?!a(c):-a(c)
   }else if(x.k==='binary'){
     const a=ex(x.x),b=ex(x.y),op=x.op
     if(['&&','||'].includes(op)){
       type='bool';eq(x,a.type,type);eq(x,b.type,type)
       run=op==='&&'?c=>a(c)&&b(c):c=>a(c)||b(c)
     }else{
       if(['==','!='].includes(op)){eq(x,a.type,b.type);type='bool'}
       else if(op==='+'&&[a.type,b.type].includes('text')){
         check(x,[a.type,b.type].every(t=>['num','text','bool'].includes(t)),'只能拼接文本、数值和布尔值');type='text'
       }else{eq(x,a.type,'num');eq(x,b.type,'num');type=['<','>','<=','>='].includes(op)?'bool':'num'}
       run=c=>finite(x,ops[op](a(c),b(c)))
     }
   }else if(x.k==='if'){
     const test=ex(x.test,'bool'),a=ex(x.x),b=ex(x.y,a.type)
     type=a.type;run=c=>test(c)?a(c):b(c)
   }else if(x.k==='call'){
     const f=api.methods.get(x.name)??env.module.defs.get(x.name)
     check(x,f&&(!f.k||f.k==='fn'),'未知函数 '+x.name)
     allow(x,env,f.mode)
     check(x,!f.immediate||!env.deferred,'事件拦截须在本次事件内同步执行，不能排队 '+x.name)
     const args=argumentsFor(x,env,f)
     const method=f.names?.[0]
     const locate=method&&f.mode==='write'&&site?.(env.module,x,'call',method)
     type=f.type;run=c=>{const values=args(c);return invoke(x,c,()=>{
       if(locate){
         const extra=method==='伤害'?values[2]:method==='自定义伤害'?values[4]:['施加状态','消耗层数','移除状态'].includes(method)?values[1]?.name:null
         locate(c,extra?{detail:String(extra).slice(0,80)}:undefined)
       }
       const result=f.run(c,...values)
       if(type==='num'&&typeof result!=='number')srError(x,'没有取到数值 '+x.name)
       return finite(x,result)
     })}
   }
   if(expected)eq(x,type,expected)
   else check(x,type!=='void','无返回值的调用不能作为表达式')
   return Object.assign(run,{type})
 }
 function block(body,outer){
   const env=fork(outer),ex=(x,t)=>expression(x,env,t)
   let returns=false
   const steps=body.map(d=>{
     check(d,!returns,'上一条语句已经结束此分支')
     if(d.k==='let'){
       const x=ex(d.x);local(env,d,d.name,x.type)
       return c=>{c.vars[d.name]=x(c)}
     }
     if(d.k==='if'){
       const test=ex(d.test,'bool'),yes=block(d.yes,env),no=block(d.no,env)
       returns=yes.returns&&no.returns
       return c=>(test(c)?yes:no)(put(c,{}))
     }
     if(d.k==='return'||d.k==='stop'){
       returns=true
       if(d.k==='stop'){eq(d,env.ret,'void');return ()=>({})}
       check(d,env.ret!=='void','仅有返回类型的函数可使用返回')
       const x=ex(d.x,env.ret);return c=>({value:x(c)})
     }
     if(d.k==='repeat'||d.k==='for'){
       const loop=fork(env),repeat=d.k==='repeat',xs=repeat?ex(d.count,'num'):ex(d.x,'group')
       if(d.name)local(loop,d,d.name,repeat?'num':'unit')
       const body=block(d.body,loop)
       return c=>{
         const list=xs(c),n=repeat?list:list.length
         check(d,Number.isInteger(n)&&n>=0&&n<=256,'遍历或重复次数须在 0 至 256 之间')
         for(let i=0;i<n;i++){meter(c.b,d);const result=body(put(c,d.name?{[d.name]:repeat?i:list[i]}:{}));if(result)return result}
       }
     }
     if(d.k==='call'){
       const fn=ex(d.x,'void');return c=>{fn(c)}
     }
     allow(d,env,'write')
     if(d.k==='set'){
       const r=env.module.defs.get(d.name)
       check(d,r?.k==='resource','只能写入已声明资源 '+d.name)
       const x=ex(d.x,'num')
       const locate=site?.(env.module,d,'resource',d.name)
       return c=>{
         const v=x(c),start=d.op==='='?0:r.read(c)
         let next=start+(d.op==='-='?-v:v)
         if(r.precision&&next<0&&-next<=2*Number.EPSILON*start)next=0
         r.write(c,next,d,locate)
       }
     }
     if(d.k==='emit'){
       const f=env.module.defs.get(d.name)
       check(d,f?.k==='signal','未声明信号 '+d.name)
       const args=argumentsFor(d,env,f)
       const locate=site?.(env.module,d,'signal',d.name)
       return c=>{locate?.(c);invoke(d,c,()=>c.b.emit(f.key,{unit:c.u,values:args(c)}))}
     }
     const action=block(d.body,d.k==='queue'?Object.assign(fork(env),{deferred:true}):env)
     if(d.k==='attack'){
       const enhanced=ex(d.enhanced,'bool')
       return c=>{
       check(d,c.b.action,'攻击须在行动中执行，入场触发请先排队')
       invoke(d,c,()=>c.b.strike(c.u,d.tag,()=>action(put(c,{})),{enhanced:enhanced(c)}))
       }
     }
     const label=ex(d.label,'text'),queued=site?.(env.module,d,'queue',d.kind),runs=site?.(env.module,d,'run',d.kind)
     return c=>{
       const m=meter(c.b,d);check(d,++m.queued<=3000,'排队超过 3000 次')
       const saved=put(c,{})
       const name=label(c)
       queued?.(c,{detail:name.slice(0,80)})
       c.b.enqueue(c.u,d.kind,name,()=>{runs?.(saved,{detail:name.slice(0,80)});return action(saved)},d.priority)
     }
   })
   return Object.assign(c=>{for(const f of steps){meter(c.b,outer.module);const out=f(c);if(out)return out}},{returns})
 }
 function compile(m){
   if(m.compiled)return
   if(m.base)compile(m.base)
   const base=m.base
   if(m.builtinId!=null&&!base){
     const host=baseline.hosts.get(m.builtinId)
     check(m,host&&!host.sourceFile,'找不到可继承的内置脚本 '+m.builtinId)
     m.host=host
   }else if(base?.host){
     m.host=base.host
   }
   const battles=m.members.filter(d=>d.k==='battle')
   if(base?.key===m.key)m.battleSystems=base.battleSystems
   if(battles.length){
     check(battles[1],battles.length===1,'战斗规则只能定义一次')
     const imports=m.battleImports=new Map()
     for(const use of m.uses){
       const dep=modules.get(use.name)
       compile(dep)
       for(const [name,val]of dep.battleExports||[])unique(imports,name,val,use)
     }
     const built=srBattleRuntime.compile(battles[0],m,site,imports)
     m.battleExports=built.exports
     if(m.kind==='role'){
       const layer=m.layer=built.role,original=m.host
       if(original){
         // Listeners compose in declaration order. A move or a method with
         // a return value has one implementation, chosen by the child.
         for(const key of ['setup','on','modifiers','share','modifyHit','afterTurn','onDefeat']){
           const parent=original[key],added=layer[key]
           if(parent&&added)layer[key]=function(...args){parent.apply(this,args);return added.apply(this,args)}
         }
         for(const key of ['state','fields','traces'])if(layer[key])layer[key]={...original[key],...layer[key]}
         if(layer.traceNodes)layer.traceNodes=[...new Set([...(original.traceNodes||[]),...layer.traceNodes])]
       }
       m.host={...original,...layer}
     }
     m.battleSystems=[...m.battleSystems||[],...built.systems]
   }
   m.battleScript=!!battles.length||!!base?.battleScript
   m.columns=[...base?.columns||[]]
   m.role={name:m.name,...m.host,...base?.role,...m.layer};m.handlers=new Map();m.setups=[...base?.setups||[]];m.passives=[...base?.passives||[]];m.clocks=[...base?.clocks||[]]
   if(m.kind==='role'&&m.key!==(base?.key??m.builtinId??m.key))m.role.name=m.name
   for(const [key,list] of base?.handlers||[])m.handlers.set(key,list.slice())
   // A prototype's rank labels are metadata. A derived project may supply
   // its own name and rules for the same rank without double-counting it.
   const inherited=base?.sections||[]
   m.sections=[...inherited.filter(s=>!base.battleScript||s.category!=='rank'||!m.sections.some(t=>t.category==='rank'&&t.index===s.index)),...m.sections]
   const seen=new Set()
   m.overrides=new Map([...base?.overrides||[]].map(([key,v])=>[key,[...v]]))
   m.boosts=structuredClone(base?.boosts||{});m.minors=[...base?.minors||[]]
   m.white=base?.white
   m.hasPanel=!!base?.hasPanel||m.members.some(d=>d.k==='stats')
   for(const x of m.sections){
     const k=x.category+':'+(x.index??(x.category==='trace'?x.title:''))
     check(x,!seen.has(k)&&x.title.trim(),'重复或无效的角色能力 '+x.title)
     if(x.category==='rank')check(x,x.index>=1&&x.index<=6&&Number.isInteger(x.index),'星魂编号须在 1 到 6 之间')
     seen.add(k)
   }
   for(const d of m.members){
     const env=envFor(m),role=m.role
     if(m.kind==='library')check(d,['fn','signal','constant','status','battle'].includes(d.k),'库只声明函数、常量、信号和状态')
     if(['prop','energy','stats','move','passive','minor','base','boost','override'].includes(d.k))check(d,m.kind==='role','此声明需要角色')
     if(['prop','energy','stats','move','clock','base'].includes(d.k)){
       const key=d.k+':'+(d.slot??d.name??'')
       check(d,!seen.has(key),'重复声明 '+key);seen.add(key)
     }
     if(d.k==='prop'){
       check(d,d.value.trim(),'字段不可为空 '+d.name)
       if(d.name==='identity')check(d,/^[a-zA-Z0-9_-]{1,48}$/.test(d.value)&&!(d.value in Object.prototype)&&d.value!=='prototype','联动身份需要有效的角色编号')
       role[d.name]=d.value
     }
     if(d.k==='energy'){check(d,d.start<=d.max,'初始能量超过上限');role.energy=d.max;role.start=d.start}
     if(d.k==='base'){
       const raw=Object.fromEntries(d.values.map(p=>[api.statKey(p.name),p.n]))
       m.white=['hp','atk','def','spd'].map(k=>raw[k])
       check(d,d.values.length===4&&m.white.every(n=>n>0),'基础属性需要生命、攻击力、防御力与速度')
       role.stats={...raw}
     }
     if(d.k==='minor'){
       const key=api.statKey(d.stat)
       check(d,key&&!m.minors.some(x=>x.name===d.name),'未知或重复的小行迹 '+d.name)
       m.minors.push({name:d.name,key,n:d.n})
     }
     if(d.k==='column'){
       check(d,m.kind==='role'&&m.host&&/^[\p{L}\p{N}_-]{1,48}$/u.test(d.code)&&!(d.code in Object.prototype)&&d.code!=='prototype','技能参数需属于角色且编号有效')
       const table=baseline.kits[m.prototypeId]?.params?.[d.code]
       check(d,Number.isSafeInteger(d.index)&&d.index>=0&&d.index<128,'参数列编号需要为 0 到 127')
       if(table){
         // A battle script can add scaling columns to a stock table for a
         // new skill variant. The completed table must still be contiguous.
         check(d,m.battleScript||table.every(row=>typeof row[d.index]==='number'),'参数列不存在 '+d.code+' / '+d.index)
         check(d,d.values.length===table.length,'技能参数 '+d.code+' 需要 '+table.length+' 级数值')
       }else{
         check(d,m.battleScript,'技能参数需指向内置脚本的参数表')
         check(d,d.values.length>0&&d.values.length<=15,'技能参数必须提供 1 至 15 级数值')
       }
       const key='column:'+d.code+':'+d.index
       check(d,!seen.has(key),'重复的技能参数 '+d.code+' / '+d.index);seen.add(key)
       m.columns.push(d)
     }
     if(d.k==='boost'){
       check(d,d.section?.category==='rank'&&d.slot!=='enhanced'&&Number.isSafeInteger(d.n)&&d.n>0&&d.n<=(d.slot==='basic'?4:5),'加级需属于星魂并使用有效技能和等级')
       check(d,['basic','skill','ultimate','talent'].includes(d.slot)||Object.hasOwn(m.role.traces||{},d.slot),'未知的行迹槽 '+d.slot)
       const row=m.boosts[d.section.index]??={}
       check(d,!row[d.slot],'重复加级 '+d.slot);row[d.slot]=d.n
     }
     if(d.k==='override'){
       const def=m.defs.get(d.name)
       check(d,d.section&&def?.k==='constant','修正需要在角色能力中指向已定义的参数 '+d.name)
       if(!m.overrides.has(def))m.overrides.set(def,[])
       m.overrides.get(def).push(d)
     }
     if(d.k==='stats'){
       role.stats={}
       for(const p of d.values){
         const key=api.statKey(p.name)
         check(p,key&&!Object.hasOwn(role.stats,key),'未知或重复属性 '+p.name)
         role.stats[key]=p.n
       }
       // A blank fallback panel delegates to engine defaults. Gear still
       // computes the actual panel from explicitly supplied white stats.
       check(d,!d.values.length&&m.white||role.stats.spd>0&&role.stats.hp>0,'面板需要正数生命和速度')
     }
     if(d.k==='fn'){
       env.ret=d.type;env.mode=d.mode
       for(const p of d.params)local(env,p,p.name,p.type)
       const run=block(d.body,env),names=d.params.map(p=>p.name)
       check(d,d.type==='void'||run.returns,'函数 '+d.name+' 存在无返回值的路径')
       d.run=(c,...args)=>run(bind(c,names,args))?.value
     }
     if(d.k==='setup'){const run=block(d.body,env);m.setups.push(c=>{if(enabled(d.section,c.u))run(c)})}
     if(d.k==='passive'){
       env.mode='passive';local(env,d,d.name,'unit')
       const run=block(d.body,env)
       m.passives.push((c,v)=>{if(enabled(d.section,c.u))run(put(c,{[d.name]:v}))})
     }
     if(d.k==='on'){
       const f=api.events.get(d.name)??m.defs.get(d.name)
       check(d,f&&(!f.k||f.k==='signal'),'未知事件 '+d.name)
       const args=f.types??f.params.map(p=>p.type)
       check(d,d.params.length===args.length||!d.params.length,'事件参数数量错误 '+d.name)
       d.params.forEach((n,i)=>local(env,d,n,args[i]))
       if(!m.handlers.has(f.key))m.handlers.set(f.key,[])
       const body=block(d.body,env)
       m.handlers.get(f.key).push((c,x)=>{
         if(!enabled(d.section,c.u)||f.owner?.kind==='role'&&x.unit!==c.u)return
         body(bind(c,d.params,f.k?x.values:[x]))
       })
     }
     if(d.k==='clock'){
       check(d,m.kind==='path'||m.kind==='role','行动条需要角色或命途')
       m.clocks.push({node:d,speed:expression(d.speed,envFor(m,'read'),'num'),run:block(d.body,env)})
     }
     if(d.k==='move'){
       check(d,d.name.trim(),'招式名称不可为空')
       check(d,!Object.hasOwn(m.layer||{},d.slot),'同一角色文件重复定义招式 '+d.slot)
       check(d,d.slot!=='enhanced'||d.ready,'强化战技需要可用条件')
       check(d,d.slot!=='basic'||!d.ready,'普攻是默认保底行动，Beta 不支持普攻可用条件')
       const ready=d.ready&&expression(d.ready,envFor(m,'read'),'bool'),body=block(d.body,env)
       role[d.slot]={name:d.name,kind:{basic:'普攻',skill:'战技',enhanced:'战技',ultimate:'终结技'}[d.slot],
         alternate:d.slot==='enhanced'?'skill':undefined,ready:ready?(b,u)=>ready({b,u,vars:{}}):undefined,
         run(b,u){
           if(site)site(m,d,'move',d.name)?.({b,u})
           body({b,u,vars:{}})
           if(u.book)u.role.patch.fire(b,u,{enhanced:'强化战技',basic:'普攻',skill:'战技',ultimate:'终结技'}[d.slot]+'后')
         }}
     }
   }
   m.compiled=true
 }
 for(const m of linked){
   compile(m)
   if(m.kind==='role'){
     check(m,/^[a-zA-Z0-9_-]{1,48}$/.test(m.key)&&!(m.key in Object.prototype)&&m.key!=='prototype','角色编号无效')
     const old=active.get(m.key)
     if(old){
       const derived=(a,b)=>{for(let p=a.base;p;p=p.base)if(p===b)return true;return false}
       if(derived(old,m))continue
       check(m,derived(m,old),'同一编号的两个角色缺少继承关系 '+m.key)
     }
     active.set(m.key,m)
   }else if(m.kind==='path'&&!implicit?.has(m.file))paths.push(m)
 }
 function dispatch(m,b,u,event,x){
   const list=m.handlers.get(event)
   if(!list)return
   const payload=event==='srResourceChange'?{...x,sameProject:x.project===project}:x
   for(const run of list)run({b,u,actor:x.unit??u,vars:{}},payload)
 }
 for(const [id,m] of active){
   if(projectOnly&&m.builtin)continue
   const r={...m.role,stats:m.role.stats&&{...m.role.stats}}
   const resources=[...m.defs.values()].filter(d=>d.k==='resource'&&d.owner.kind==='role')
   check(m,r.stats&&r.basic&&r.path&&r.element,'角色需要面板、命途、属性和普攻')
   check(m,!r.ultimate||r.energy>0||r.ultimate.ready,'无能量条的终结技需要可用条件')
   const kitId=m.prototypeId
   let kit=baseline.kits[kitId]
   // A new character can opt into equipment by supplying baseStats instead
   // of a fixed combat panel. A new path need not have any light cones.
   if(!kit&&m.white&&(!m.hasPanel||m.battleScript)){
     kit=kits[id]={srBlank:true,white:m.white,params:{},gear:{cone:'',super:1,outer:'0',inner:'0'}}
     rolledSets[id]=Array(6).fill(null)
     traceStats[id]={}
   }else if(kit&&id!==kitId){
     kitAliases[id]=kitId
     kit=kits[id]=structuredClone(kit)
     if(baseline.traces[kitId])traceStats[id]=structuredClone(baseline.traces[kitId])
     if(baseline.sets[kitId])rolledSets[id]=structuredClone(baseline.sets[kitId])
   }
   if(m.host){
     for(const d of resources)check(d,!Object.hasOwn(m.host.state||{},d.name),'与内置资源重名 '+d.name)
     if(m.columns.length){
       check(m,m.white||kit,'自建技能参数需要基础属性')
       const params=structuredClone(kit.params||{})
       for(const d of m.columns){
         const rows=params[d.code]??=d.values.map(()=>[])
         check(d,d.values.length===rows.length,'技能参数 '+d.code+' 同一技能各列等级数需要一致')
         d.values.forEach((value,i)=>rows[i][d.index]=value)
       }
       for(const d of m.columns){
         const row=params[d.code][0]
         check(d,row.length===Object.keys(row).length,'技能 '+d.code+' 的参数列需要从第 0 列连续定义')
       }
       kit=kits[id]={...kit,params}
     }
   }
   const srValues=new Map([...m.overrides].map(([def,overrides])=>[def,c=>overrides.findLast(x=>enabled(x.section,c.u))?.n??def.n]))
   const nodes=[...new Set([...(r.traceNodes||[]),...m.sections.filter(x=>x.category==='trace').map(x=>x.title)])]
   const ranks=m.sections.filter(x=>x.category==='rank')
   if(m.white||ranks.length||m.minors.length){
     const boosts=m.battleScript||ranks.length&&!m.host?m.boosts:structuredClone(kit?.boosts||{})
     if(m.host&&!m.battleScript)for(const [k,boost] of Object.entries(m.boosts))boosts[k]={...boosts[k],...boost}
     if(kit){
       kit=kits[id]={...kit,white:m.white??kit.white,boosts}
       if(ranks.length)kit.ranks=Array.from({length:6},(_,i)=>({name:ranks.find(x=>x.index===i+1)?.title??(m.host&&kit.ranks?.[i]?.name||'未定义'),text:kit.ranks?.[i]?.text??''}))
     }else kit={boosts,white:m.white}
     if(m.minors.length||m.battleScript){
       // SR-native parents already contribute their minor declarations.
       // Legacy hosts only expose the original accumulated trace table.
       const stats=traceStats[id]=m.host&&!m.battleScript?{...baseline.traces[kitId]}:{}
       for(const node of m.minors)stats[node.key]=+((stats[node.key]??0)+node.n).toFixed(8)
       // Direct simulate() also accepts a role id without a computed build.
       // Give it the naked panel. recompute() always rebuilds from white.
       if(!kits[id]||kit.srBlank)for(const [key,n] of Object.entries(stats)){
         const attr=key.replace(/Pct$/,'')
         const base=kit.srBlank?m.role.stats:r.stats
         r.stats[attr]=(r.stats[attr]??defaults[attr]??0)+(key===attr?n:(base[attr]??0)*n/100)
       }
     }
   }
   const definitions=[...m.defs.values()]
   for(const slot of new Set(['basic','skill','ultimate','talent',...Object.keys(r.traces||{})])){
     const extra=Object.values(kit?.boosts||{}).reduce((sum,v)=>sum+(v[slot]||0),0)
     check(m,extra<=(slot==='basic'?4:5),'星魂累计加级超过技能上限 '+slot)
   }
   for(const scale of definitions.filter(x=>x.k==='scale')){
     const levels={basic:6,skill:10,ultimate:10,talent:10,...r.traces}
     check(scale,Object.hasOwn(levels,scale.slot),'未知的行迹槽 '+scale.slot)
     const needed=traceLevel(kit||{},6,levels,scale.slot)
     check(scale,scale.values.length>=needed,'成长表 '+scale.name+' 需要至少 '+needed+' 级')
   }
   const signals=definitions.filter(d=>d.k==='signal'&&d.limit!=null)
   const procedures=definitions.filter(d=>d.published)
   for(const d of [...signals,...procedures])check(d,d.params.length===1&&d.params[0].type==='num','奇缘接口需要单个数值参数')
   const host=m.host
   const role={...r,id,kit,srValues,prototypeId:m.prototypeId,traceNodes:nodes,sourceFile:m.file,name:r.name||m.name,rank:r.rank??0,maxRank:r.maxRank??6,traces:r.traces||{basic:6,skill:10,ultimate:10,talent:10},
     state:{...host?.state,...Object.fromEntries(resources.map(d=>[d.name,d.start]))},
     fields:{...host?.fields,...Object.fromEntries(resources.map(d=>[d.name,[d.label,d.cap,d.precision]]))},
     setup(b,u){
       host?.setup?.call(role,b,u)
       if(b.cfg?.augments?.[id]){
         if(!role.patch)srError(m,'此角色未公开奇缘接口')
         role.patch.attach(b,u)
       }
       const c={b,u,vars:{}}
       for(const setup of m.setups)setup(put(c,{}))
       for(const {node,speed,run} of m.clocks){
         const ownerClock={uid:u.uid+'.'+node.name,name:node.name,get hp(){return u.hp},gauge:10000,buffs:[],
           speed:()=>{const n=speed(c);check(node,n>0&&n<=10000,'行动条速度应在 (0, 10000]');return n}}
         b.addClock(ownerClock,()=>{
           ownerClock.gauge=10000
           return {unit:u,kind:'召唤物',label:node.name,fn:()=>run(put(c,{}))}
         })
       }
       if(u.book)role.patch.fire(b,u,'入场')
     },
     modifiers(b,u,v,p,mark,local){host?.modifiers?.call(role,b,u,v,p,mark,local);for(const run of m.passives)run({b,u,p,mark,vars:{}},v);if(u.book)role.patch.modify(u,v,p,mark)},
     on(b,u,event,x){
       host?.on?.call(role,b,u,event,x)
       dispatch(m,b,u,event,x)
       if(u.book){
         const signal=signals.find(d=>d.key===event)
         if(signal&&x.unit===u)role.patch.fire(b,u,signal.name,x.values[0])
         else role.patch.event(b,u,event,x)
       }
     }
   }
   if(resources.length)baseline.initResources.set(role,(b,u)=>{
     const c={b,u}
     for(const d of resources)d.write(c,d.read(c))
   })
   // The legacy augment adapter only accepts integer counters.
   if(signals.length)role.patch=defineUnit({...role,adapter:true,事件:{},招式:{},
     资源:Object.fromEntries(resources.filter(d=>!d.precision).map(d=>[d.name,d.cap])),信号:Object.fromEntries(signals.map(d=>[d.name,d.limit])),
     过程:Object.fromEntries(procedures.map(d=>[d.name,({b,u},n)=>d.run({b,u,vars:{}},n)]))})
   check(m,Number.isInteger(role.maxRank)&&role.maxRank>=0&&role.maxRank<=6&&Number.isInteger(role.rank)&&role.rank>=0&&role.rank<=role.maxRank,'星魂需要满足 0 ≤ rank ≤ maxRank ≤ 6')
   // One warehouse switch per shared identity, even for a full script
   // copied under a new id. Keep an edited implementation on its owner.
   const stockId=role.identity??m.prototypeId
   if(id!==stockId&&(active.get(stockId)?.role.globalSkill||roles.get(stockId)?.globalSkill)){
     role.globalSkillId=stockId
     if(role.globalSkill)role.variantGlobal=role.globalSkill
     delete role.globalSkill
   }
   // Shared effects such as a light cone must run exactly once, even when
   // a second project in this worker replaces a definition or derives it.
   if(m.battleSystems){
     const previous=baseline.systems.get(id)||[],owned=[]
     for(const [i,sys] of m.battleSystems.entries()){
       check(sys.node,!sys.name||!owned.some(e=>e.name===sys.name),'重复的共享系统 '+sys.name)
       const shared=sys.name&&baseline.sharedSystems.get(sys.name)
       if(shared&&shared.id!==id){
         check(sys.node,shared.digest===sys.digest,'共享系统定义冲突 '+sys.name+'，请统一规则或使用独立名称')
         continue
       }
       let slot=shared?.slot??previous.find(entry=>sys.name?entry.name===sys.name:entry.name==null&&entry.i===i)?.slot
       if(!slot){slot={};defineSystem(slot)}
       for(const key of Object.keys(slot))delete slot[key]
       Object.assign(slot,sys.callbacks)
       owned.push({name:sys.name,slot,i})
       if(sys.name)baseline.sharedSystems.set(sys.name,{id,slot,digest:sys.digest})
     }
     for(const entry of previous)if(!owned.some(t=>t.slot===entry.slot)){
       for(const k of Object.keys(entry.slot))delete entry.slot[k]
       if(entry.name)baseline.sharedSystems.delete(entry.name)
     }
     baseline.systems.set(id,owned)
   }
   roles.delete(id);defineRole(role)
 }
 // A library may own a shared event system independent of any one
 // character. Reopening the library in two workspaces must not double it.
 for(const m of modules.values())if(m.kind==='library'){
   for(const sys of m.battleSystems||[]){
     const existing=baseline.sharedSystems.get(sys.name)
     if(existing){
       check(sys.node,existing.digest===sys.digest,'共享系统定义冲突 '+sys.name+'，请统一规则或使用独立名称')
       continue
     }
     const slot={...sys.callbacks}
     defineSystem(slot)
     baseline.sharedSystems.set(sys.name,{id:'library/'+m.name,slot,digest:sys.digest})
   }
 }
 for(const m of paths){
   const members=new WeakMap()
   defineSystem({
     init(b){
       const group=b.party.filter(u=>u.role.path===m.name)
       if(!group.length)return
       members.set(b,group)
       const ctx=()=>({b,u:group.find(u=>u.hp>0)??group[0],vars:{}})
       for(const d of m.own.values())if(d.k==='resource'){
         b.world[d.key]??=d.start;d.write(ctx(),b.world[d.key])
       }
       for(const run of m.setups)run(ctx())
       for(const {node,speed,run} of m.clocks){
         const unit={uid:'sr.'+m.name+'.'+node.name,name:node.name,get hp(){return group.some(u=>u.hp>0)?1:0},gauge:10000,environment:true,buffs:[],
           speed:()=>{const n=speed(ctx());check(node,n>0&&n<=10000,'行动条速度应在 (0, 10000]');return n}}
         b.addClock(unit,()=>{unit.gauge=10000;return {unit,kind:'命途行动',label:node.name,fn(){if(group.some(u=>u.hp>0))run(ctx())}}})
       }
     },
     on(b,event,x){
       if(!m.handlers.has(event))return
       const u=members.get(b)?.find(u=>u.hp>0)
       if(u)dispatch(m,b,u,event,x)
     }
   })
 }
 if(!projectOnly||publish)for(const m of linked)if((m.kind==='library'||m.kind==='path')&&m.compiled&&!implicit?.has(m.file)){
   baseline.libraries.set(m.file,{module:m,source:files[m.file]})
 }
 if(!projectOnly)for(const m of nativeById.values())if(m.compiled){
   baseline.natives.set(m.file,{module:m,source:nativeFiles[m.file]})
 }
 Object.assign(cones,gear.cones)
 for(const [id,set] of Object.entries(gear.sets)){
   relics[id]=set.name
   relicHelp[id]=set.help
   if(set.panel&&typeof relicPanels!=='undefined')relicPanels[id]=set.panel
 }
 onCompiled?.(linked)
 return {version:'0.7.0-beta',gear,systems:[...baseline.sharedSystems.keys()],kitAliases,
   kitData:Object.fromEntries([...active].filter(([id,m])=>kits[id]&&(!projectOnly||!m.builtin)&&(m.white||m.minors.length||m.sections.length||m.columns.length||kitAliases[id])).map(([id,m])=>[id,{white:kits[id].white,...(kits[id].srBlank?{srBlank:true,gear:kits[id].gear,params:kits[id].params||{}}:m.columns.length||kitAliases[id]?{params:kits[id].params}:{}),boosts:kits[id].boosts,ranks:kits[id].ranks,minor:traceStats[id]}])),
   roles:[...active].filter(([,m])=>!m.builtin).map(([id])=>id),paths:paths.map(m=>m.name),
   modules:[...modules.values()].map(m=>({file:m.file,kind:m.kind,implicit:!!implicit?.has(m.file),name:m.name,id:m.kind==='role'?m.key:undefined,prototypeId:m.prototypeId,identity:m.role?.identity??m.prototypeId,base:m.parent??m.builtinId,builtin:!!m.builtin,sections:m.sections,minors:m.minors,
     battleExports:[...m.battleExports||[]].map(([name,{node}])=>({name,at:node.at,params:node.params.map(p=>p.name||'…')})),
     exports:[...m.own.values()].map(d=>({kind:d.k,name:d.name,params:d.params?.map(p=>[p.name,p.type]),type:d.type,cap:d.cap??d.limit,turns:d.turns,side:d.side,at:d.at,start:d.start,precision:d.precision,label:d.label,value:d.n,slot:d.slot,values:d.values}))}))}
}

// Mount only reachable libraries. Compile a provider once so every consumer
// binds to the same signal identities, resources, damage forms and clocks.
// The editor uses the same linker to validate a proposed *whole* vault.
function srInstallWorkspace(lib,native,records,{trace=false,checkAll=false,onCompiled=null}={}){
 const meta=srInstall(lib,native,false,trace?{}:null)
 if(!records?.length)return meta
 const index=srWorkspace(records,lib)
 const compiled=new Set(),paths=new Set(),ids=new Set(),links=new Map()
 const used=new Set(),roots=[]
 meta.projects=[]
 for(const p of index.live){
   if(!srPublished(p))roots.push(p)
   if(!checkAll&&p.kind==='library')continue
   const deps=index.resolve(p)
   links.set(p,deps)
   for(const r of deps)used.add(r)
   if(srPublished(p))for(const r of index.entries(p).values())used.add(r)
 }
 const taken=[...Object.keys(lib),...roots.flatMap(p=>Object.keys(p.files))]
 const shared=srSnapshotFiles([...used],taken)
 const inspect=p=>onCompiled?(modules=>onCompiled(modules,shared,p)):null
 const merge=(result,p)=>{
   for(const id of result.roles){
     if(ids.has(id))throw Error('重复角色编号 '+id)
     ids.add(id)
   }
   for(const path of result.paths){
     if(paths.has(path))throw Error('重复命途 '+path+'，请将公共定义移入独立规则库')
     paths.add(path)
   }
   for(const k of ['cones','sets'])Object.assign(meta.gear[k],result.gear[k])
   Object.assign(meta.kitAliases,result.kitAliases)
   Object.assign(meta.kitData,result.kitData)
   meta.roles.push(...result.roles);meta.paths.push(...result.paths)
   meta.systems=result.systems
   meta.modules.push(...result.modules.filter(m=>!m.builtin&&!m.implicit))
   if(p)meta.projects.push({key:p.key,roles:result.roles,paths:result.paths})
 }
 // Shared source files are ordered by imports even when several independently
 // valid projects together exceed the per-project file limit.
 const order=[]
 function visit(r){
   if(compiled.has(r))return
   compiled.add(r)
   for(const use of r.m.uses){
     const parent=index.providers.get(use.name)
     if(parent&&used.has(parent))visit(parent)
   }
   order.push(r)
 }
 for(const r of used)visit(r)
 const stock={...lib}
 for(let offset=0;offset<order.length;offset+=80){
   const items=order.slice(offset,offset+80)
   const sources=Object.fromEntries(items.map(r=>[shared.names.get(r),r.source]))
   const result=srInstall(srWithLibraries(stock,sources),native,true,
     trace?{files:sources,origins:shared.origins}:null,inspect(null),true)
   merge(result,null)
   Object.assign(stock,sources)
 }
 for(const p of roots){
   const env={...lib}
   for(const ref of links.get(p))env[shared.names.get(ref)]=ref.source
   const result=srInstall(srWithLibraries(env,p.files),native,true,trace?p:null,inspect(p))
   if(!result.roles.length)throw Error('项目中没有角色定义，请以规则库或装备保存')
   merge(result,p)
 }
 return meta
}
