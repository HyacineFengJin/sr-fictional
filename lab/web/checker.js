// This worker only parses and type checks definitions. No battle runner is linked.
const traceStats={},rolledSets={},defaults={cr:5,cd:50},roles=new Map()
function defineRole(d){roles.set(d.id,d)}
function defineSystem(){}
onmessage=({data})=>{
 try{
   // Only type signatures go to the editor, never the combat runtime.
   for(const r of data.hosts||[]){
     roles.set(r.id,{...r,basic:{name:r.name}})
     kits[r.id]??={white:r.white}
     kits[r.id].params=r.params
   }
   if(data.validateVault){
     const scan=data.focusKey?srWorkspaceReferences(data.validateVault,data.focusKey):null
     srInstallWorkspace(data.lib||{},data.native||{},data.validateVault,{checkAll:true,onCompiled:scan?.observe})
     return postMessage(scan?{valid:true,refs:scan.result()}:{valid:true})
   }
   let refs=[]
   const pack=srBundleProject({files:data.files,key:data.projectKey},data.providers||[],data.lib||{})
   if(data.native&&Object.keys(data.native).length)srInstall(data.lib||{},data.native)
   const meta=srInstall(srWithLibraries(data.lib,pack.files),data.native,true,null,modules=>{if(data.index)refs=srReferences(modules,data.files)})
   const names=meta.roles.map(id=>roles.get(id).name)
   const own=meta.modules.filter(m=>Object.hasOwn(data.files,m.file)&&!m.builtin)
   const types=own.map(m=>m.name)
   const gear=srGearDeclarations(Object.entries(data.files).map(([k,v])=>srParse(k,v))
      .concat(meta.modules.filter(m=>m.kind==='path'&&!Object.hasOwn(data.files,m.file))))
   const kind=names.length?'role':Object.keys(gear.cones).length||Object.keys(gear.sets).length?'equipment':'library'
   postMessage({kind,gear,types,imports:pack.imports,ids:meta.roles,paths:own.filter(m=>m.kind==='path').map(m=>m.name),names,modules:meta.modules,aliases:meta.kitAliases,refs})
 }catch(e){postMessage({error:e.message})}
}

// Use the linker's actual declaration identities. Two files may give different
// symbols the same spelling. String literals, comments and fields are not uses.
function srReferences(modules,files){
 const user=modules.filter(m=>!m.builtin&&Object.hasOwn(files,m.file))
 const symbols=new Map(),api=srAPI()
 const tokenAt=new Map(user.map(({file})=>{
   const lex=srLex(file,files[file]),index=new Map(lex.map((t,i)=>[t.at.line+'/'+t.at.col,i]))
   return [file,(at,n=0)=>lex[index.get(at.line+'/'+at.col)+n]]
 }))
 function locate(node,n=0){
   const token=tokenAt.get(node.at.file)(node.at,n)
   return {...token.at,start:token.offset,end:token.offset+token.raw.length}
 }
 for(const m of user)for(const def of m.own.values()){
   const {name,k,cap,turns}=def
   const at=locate(def,def.published?2:1)
   symbols.set(def,{name,k,module:m.name,cap,turns,at,published:!!def.published,uses:[]})
 }
 const battleExports=new Map()
 for(const m of user)if(m.kind==='library'){
   const items=new Map()
   for(const d of m.members)if(d.k==='battle')for(const f of d.members){
     if(f.k!=='routine'||f.kind!=='fn')continue
     const item={name:f.name,k:'battleFn',module:m.name,at:locate(f,1),uses:[]}
     symbols.set(f,item);items.set(f.name,item)
   }
   battleExports.set(m.name,items)
 }
 const acts={'施加状态':'施加','移除状态':'移除','消耗层数':'消耗','状态层数':'读层数','状态回合':'读回合'}
 const title={passive:'被动',setup:'入场',clock:'行动条',move:'招式',fn:'函数',on:'监听',override:'修正'}
 for(const m of user)for(const root of m.members){
   // battle has a lexical scope of its own. Treating its local helpers as
   // ordinary role declarations would rename unrelated functions by spelling.
   if(root.k==='battle'){
     battleReferences(m,root)
     continue
   }
   const context=[root.section?.title,title[root.k],['clock','fn','move','on'].includes(root.k)?root.name:''].filter(Boolean).join(' · ')
   function add(x,kind,bump=0){
     const target=symbols.get(m.defs.get(x.name))
     if(!target)return
     const at=locate(x,bump)
     if(files[at.file].slice(at.start,at.end)!==x.name)return
     target.uses.push({...at,kind,context})
   }
   function visit(node,call){
     if(!node||typeof node!=='object')return
     if(Array.isArray(node)){for(const x of node)visit(x);return}
     if(node.k==='call'&&node.name){
       add(node,'调用')
       const name=api.methods.get(node.name)?.names[0]||node.name
       for(const arg of node.args)visit(arg.value,name)
       return
     }
     if(node.k==='set')add(node,({'=':'赋值','+=':'增加','-=':'扣除'})[node.op])
     if(node.k==='on')add(node,'监听',1)
     if(node.k==='emit')add(node,'发出',1)
     if(node.k==='override')add(node,'修正',1)
     if(node.k==='ref')add(node,Object.hasOwn(acts,call)?acts[call]:call?'传入 '+call:'读取')
     for(const [key,v] of Object.entries(node)){
       if(['k','owner','at','section','values','params','key','run','bag','read','write','name','names'].includes(key))continue
       if(typeof v==='object')visit(v)
     }
   }
   visit(root)
 }
 // Only lexical declarations can be safely renamed. A role hook, a state
 // field or a data key can also be used dynamically from another role.
 function battleReferences(module,root){
   let context=''
   const scope=outer=>({outer,locals:new Map()})
   const imported=scope(null),top=scope(imported)
   for(const use of module.uses)for(const [key,def] of battleExports.get(use.name)||[])imported.locals.set(key,def)
   function declare(env,d,k,offset=0){
     const item=env===top&&k?symbols.get(d)||{name:d.name,k,module:module.name,at:locate(d,offset),uses:[]}:null
     if(item)symbols.set(d,item)
     env.locals.set(d.name,item)
   }
   function binding(env,p,topLevel=false){
     if(!p)return
     visit(env,p.fallback)
     if(p.k==='pickFields')for(const x of p.items)binding(env,x.value)
     else if(p.k==='unpack')for(const x of p.items)binding(env,x)
     else declare(env,p,topLevel?'battleValue':null)
   }
   function routine(env,d){
     const local=scope(env)
     for(const p of d.params)binding(local,p)
     statements(local,d.body)
   }
   function visit(env,x,kind='读取',shorthand=false){
     if(!x||typeof x!=='object')return
     if(Array.isArray(x)){for(const n of x)visit(env,n);return}
     if(x.k==='var'){
       for(let cur=env;cur;cur=cur.outer)if(cur.locals.has(x.name)){
         const def=cur.locals.get(x.name)
         if(def)def.uses.push({...locate(x),kind,context,shorthand})
         break
       }
     }else if(x.k==='lambda')routine(env,x)
     else if(x.k==='chain'){
       visit(env,x.x,x.steps[0]?.k==='invoke'?'调用':'读取')
       visit(env,x.steps)
     }else if(x.k==='pair'){
       visit(env,x.index)
       visit(env,x.x,'读取',x.x.at===x.at&&x.x.k==='var')
     }else if(x.k==='branch'){
       visit(env,x.test)
       statements(scope(env),x.yes)
       statements(scope(env),x.no)
     }else if(x.k==='block'||x.k==='ensure'){
       statements(scope(env),x.body)
       if(x.always)statements(scope(env),x.always)
     }else if(['each','times','while'].includes(x.k)){
       visit(env,x.test||x.x)
       const local=scope(env)
       binding(local,x.dest)
       statements(local,x.body)
     }else if(x.k==='let'){
       visit(env,x.x)
       binding(env,x.dest,true)
     }else{
       for(const [key,value] of Object.entries(x))if(key!=='at'&&key!=='end'&&typeof value==='object')visit(env,value)
     }
   }
   function statements(env,body){
     // Match the runtime's order. Functions are hoisted, let bindings become
     // visible after their initializer, then function bodies capture locals.
     for(const n of body)if(n.k==='routine')declare(env,n,'battleFn',1)
     for(const n of body)if(n.k!=='routine'){
       if(env===top)context='战斗变量 · '+(n.dest.name||'解构')
       visit(env,n)
     }
     for(const n of body)if(n.k==='routine'){
       if(env===top)context='战斗函数 · '+n.name
       routine(env,n)
     }
   }
   const local=d=>d.k==='let'||d.k==='routine'&&d.kind==='fn'
   statements(top,root.members.filter(local))
   for(const d of root.members)if(!local(d)){
     context=({move:'招式',routine:'回调',data:'数据',system:'战斗系统'})[d.k]+(d.name?' · '+d.name:'')
     if(d.k==='routine')routine(top,d)
     else visit(top,d.x)
   }
 }
 return [...symbols.values()]
}

// A shared declaration can be compiled once for every user. Its identity
// survives module aliases and even identical filenames in different projects.
// Keep coordinates relative to each project's own text, never a bundled file.
function srWorkspaceReferences(records,focus){
 const index=new Map(records.map((p,i)=>[p.key,i])),all=new Map()
 const id=x=>x.file+':'+x.start
 function observe(modules,shared,root){
   const files={...shared.files,...root?.files}
   const origin=at=>{
     const original=shared.origins[at.file]
     const project=original?.key||root?.key,path=original?.file||at.file
     if(!index.has(project))throw Error('找不到引用的项目来源')
     return {...at,project,path,file:project===focus?path:index.get(project)+'/'+path}
   }
   for(const symbol of srReferences(modules,files)){
     const at=origin(symbol.at),key=id(at)
     if(!all.has(key))all.set(key,{...symbol,at,uses:new Map()})
     const def=all.get(key)
     for(const use of symbol.uses){
       const site=origin(use)
       def.uses.set(id(site),site)
     }
   }
 }
 function result(){
   return [...all.values()].map(d=>({...d,uses:[...d.uses.values()]}))
     .filter(d=>d.at.project===focus||d.uses.some(x=>x.project===focus))
 }
 return {observe,result}
}
