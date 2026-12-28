// Library imports resolve by declared module name. A project may rename a
// standard file or change its dialect. Duplicate declarations within the
// project still reach the linker, which rejects them with their location.
const srLinkedPacks=new WeakMap()
function srWithLibraries(lib,files){
 if(files&&Object.keys(files).length>80)throw Error('最多同时加载 80 份 SRE 文件')
 if(!lib||!Object.keys(lib).length)return {...files}
 files??={}
 const provided=new Set()
 for(const [name,source] of Object.entries(files)){
   const m=srParse(name,source)
   if(m.kind!=='role')provided.add(m.name)
 }
 const implicit=Object.entries(lib).filter(([key,s])=>!Object.hasOwn(files,key)&&!provided.has(srParse(key,s).name))
 const result={...Object.fromEntries(implicit),...files}
 // Standard modules are outside the project file quota.
 srLinkedPacks.set(result,new Set(implicit.map(([key])=>key)))
 return result
}

// Only the simulator's interactive worker turns this on. A trace contains
// locations and concise labels, never executable code or copies of a project.
function srSourceWriter(source){
 const first=new WeakMap()
 return function site(m,node,op,label){
   const {file,line,col}=node.at
   const origin=source.origins?.[file]??source
   const own=!!origin.key&&!m.builtin&&Object.hasOwn(source.files,file)
   if(!own&&!m.builtin)return
   const key=own?origin.key:null,version=own?origin.version:null
   return (c,value)=>{
     const row=c.b.action
     if(!row||c.b.omitSource)return
     const role=String(c.u.id??'')
     const id=own?(origin.ids?.includes(role)?role:origin.ids?.[0]||key):m.key
     if(!id)return
     // A loop can deliver different effects (or the same effect to different
     // targets) at a single source location. Keep each route separately.
     const index=[key||'',id,role,file,line,col,op,value?.label||''].join('\n')
     let seen=first.get(row)
     if(!seen){seen=new Map();first.set(row,seen)}
     const match=seen.get(index)
     if(match){
       match.count++
       if(value?.end!=null)match.end=value.end
       return
     }
     if(seen.size>=64){row.srTruncated=true;return}
     const item={id,key,version,file:origin.file||file,line,col,op,label:String(label||'').slice(0,120),actor:c.u.name,count:1,...value}
     ;(row.srSources??=[]).push(item)
     seen.set(index,item)
   }
 }
}

// Only standalone libraries and equipment publish modules. Files in a role
// remain private, including a local copy of a library carried by an export.
function srPublished(project){
 return project?.kind==='library'||project?.kind==='equipment'
}
function srWorkspace(records,stock={}){
 const providers=new Map(),reserved=new Set(),cache=new Map(),byKey=new Map()
 const live=records.filter(p=>!p.paused)
 function entries(project){
   if(cache.has(project))return cache.get(project)
   const items=new Map()
   for(const [file,source] of Object.entries(project.files||{})){
     const m=srParse(file,source)
     if(items.has(m.name))srError(m,'重复的模块 '+m.name)
     items.set(m.name,{file,source,m,project})
   }
   cache.set(project,items)
   return items
 }
 for(const [file,source] of Object.entries(stock))reserved.add(srParse(file,source).name)
 for(const p of live){
   if(p.key){
     if(byKey.has(p.key))throw Error('重复的项目编号 '+p.key)
     byKey.set(p.key,p)
   }
   if(!srPublished(p))continue
   for(const [name,r] of entries(p)){
     if(r.m.kind==='role')srError(r.m,'独立规则库中不能放入角色，请另建角色项目引用该库')
     if(reserved.has(name))srError(r.m,'内置模块已使用名称 '+name+'，请为共享规则另取名称')
     const other=providers.get(name)
     if(other)srError(r.m,'共享模块 '+name+' 与「'+other.project.title+'」重名')
     providers.set(name,r)
   }
 }
 // Bind transitive imports against the defining project, never a consumer's
 // namesakes. Resolve by declaration, independent of filenames or dialect.
 function resolve(project){
   const local=entries(project),found=new Map(),visiting=new Set(),done=new Set()
   function visit(ref){
     if(done.has(ref))return
     if(visiting.has(ref))srError(ref.m,'模块循环依赖 '+[...visiting,ref].map(x=>x.m.name).join(' → '))
     visiting.add(ref)
     for(const use of ref.m.uses){
       const next=entries(ref.project).get(use.name)||providers.get(use.name)
       if(!next){
         if(!reserved.has(use.name))srError(use,'找不到库或命途 '+use.name+'，请先保存并启用对应规则库')
         if(ref.project!==project&&local.has(use.name)&&local.get(use.name).source!==stock[local.get(use.name).file])
           srError(use,'共享规则所需的内置模块 '+use.name+' 被不同的本地实现覆盖')
         continue
       }
       if(next.m.kind==='role')srError(use,'不能将角色作为库引用 '+use.name)
       if(next.project!==project){
         if(local.has(use.name))srError(use,'共享依赖 '+use.name+' 与项目内文件重名，请移除重复副本或改名')
         found.set(use.name,next)
       }
       visit(next)
     }
     visiting.delete(ref);done.add(ref)
   }
   for(const ref of local.values())visit(ref)
   if(local.size+found.size>80)throw Error('引用展开后超过 80 份 SRE 文件')
   return [...found.values()]
 }
 function users(key){
   return live.filter(x=>x.key!==key&&resolve(x).some(t=>t.project.key===key))
 }
 // Walk actual declaration edges backwards. A private file that happens to
 // have the same module name does not make its role a user of this project.
 function consumers(name){
   const target=providers.get(name)
   if(!target)return []
   const incoming=new Map(),found=new Map(),seen=new Set([target]),queue=[target]
   for(const p of live)for(const r of entries(p).values())for(const use of r.m.uses){
     const next=entries(p).get(use.name)||providers.get(use.name)
     if(!next)continue
     if(!incoming.has(next))incoming.set(next,[])
     incoming.get(next).push({ref:r,use})
   }
   for(const edge of queue)for(const {ref,use} of incoming.get(edge)||[]){
     if(seen.has(ref))continue
     seen.add(ref);queue.push(ref)
     const p=ref.project
     if(p!==target.project&&!found.has(p))found.set(p,{project:p,file:ref.file,use,direct:edge===target})
   }
   return [...found.values()]
 }
 return {live,entries,resolve,providers,users,consumers}
}

// Flatten only the transitive closure. Saving keeps live references, whereas
// exporting copies a snapshot that can be opened in an empty browser profile.
function srSnapshotFiles(refs,taken=[]){
 const files={},origins={},names=new Map(),used=new Set(taken.map(n=>n.toLowerCase()))
 for(const ref of refs){
   const {project:p,file,source,m}=ref
   if(names.has(ref))continue
   let name=file
   for(let i=1;used.has(name.toLowerCase());i++)name=m.name.slice(0,106)+'_'+i+file.slice(-4)
   files[name]=source
   names.set(ref,name);used.add(name.toLowerCase())
   origins[name]={file,key:p.key,version:p.version,ids:p.ids||[]}
 }
 return {files,origins,names}
}
function srBundleProject(project,records,stock){
 const space=srWorkspace(records.filter(p=>p.key!==project.key),stock)
 const refs=space.resolve(project)
 const added=srSnapshotFiles(refs,[...Object.keys(project.files),...Object.keys(stock)])
 const groups=new Map()
 for(const [ref,file] of added.names){
   if(!groups.has(ref.project))groups.set(ref.project,[])
   groups.get(ref.project).push(file)
 }
 return {files:{...project.files,...added.files},origins:added.origins,imports:refs.map(r=>r.m.name),shared:[...groups.values()]}
}


// A portable project never contains vault IDs. Its optional file groups let
// separate authors share one path/system again when several cards are read.
// This routine only plans the operation. The caller validates and commits.
function srUnbundleProject({files,shared},records,stock){
 const root={...files},added=[],reuse=[],changed=[]
 if(shared===undefined)return {files:root,added,reuse,changed}
 if(!Array.isArray(shared)||!shared.length||shared.length>=Object.keys(files).length)
   throw Error('共享依赖分组无效')
 const published=srWorkspace(records,stock),groups=[]
 for(const group of shared){
   if(!Array.isArray(group)||!group.length)throw Error('共享依赖需要文件名列表')
   const part={}
   for(const file of group){
     if(typeof file!=='string'||!Object.hasOwn(root,file))throw Error('共享依赖文件缺失或重复')
     part[file]=root[file]
     delete root[file]
   }
   groups.push({kind:'library',files:part})
 }
 if(!Object.keys(root).length)throw Error('共享依赖不能替代主项目')
 const bundled=srWorkspace(groups,stock)
 const used=new Set(bundled.resolve({files:root}))
 for(const group of groups){
   const pending=[]
   for(const ref of bundled.entries(group).values()){
     if(!used.has(ref))srError(ref.m,'不能附带未引用的模块 '+ref.m.name)
     const have=published.providers.get(ref.m.name)
     if(!have)pending.push(ref)
     else (have.source===ref.source?reuse:changed).push(ref.m.name)
   }
   if(pending.length){
     added.push({kind:pending.some(r=>r.m.gear?.length)?'equipment':'library',
       files:Object.fromEntries(pending.map(r=>[r.file,r.source])),
       title:pending.map(r=>r.m.name).join(' · '),ids:[],
       paths:pending.filter(r=>r.m.kind==='path').map(r=>r.m.name)})
   }
 }
 const plan=srWorkspace([...records,...added],stock)
 plan.resolve({files:root})
 return {files:root,added,reuse,changed}
}


// A collection is just a list of independent source trees. Filenames are
// local to a tree. Runtime identities, drafts, settings and keys never travel.
function srCollectProjects(records,selected,stock={}){
 const graph=srWorkspace(records,stock)
 const keep=new Set()
 for(const key of new Set(selected)){
   const p=graph.live.find(r=>r.key===key)
   if(!p)throw Error('请选择已启用的项目')
   keep.add(p)
   for(const ref of graph.resolve(p))keep.add(ref.project)
 }
 // A provider may also contain a second module with dependencies of its own.
 for(const p of keep)for(const ref of graph.resolve(p))keep.add(ref.project)
 if(!keep.size)throw Error('请选择要导出的项目')
 const list=graph.live.filter(p=>keep.has(p))
 if(list.length>256)throw Error('项目集最多包含 256 个项目')
 const doc={format:'littleica.collection/1',projects:list.map(p=>({files:{...p.files}}))}
 if(new TextEncoder().encode(JSON.stringify(doc)).length>8000000)throw Error('项目集超过 8 MB，请缩小导出范围')
 return {doc,list}
}
function srReadCollection(doc,stock={}){
 if(doc?.format!=='littleica.collection/1'||!Array.isArray(doc.projects)||!doc.projects.length||
    doc.projects.length>256||Object.keys(doc).some(k=>!['format','projects'].includes(k)))
   throw Error('需要 1 至 256 个独立的源码项目')
 if(new TextEncoder().encode(JSON.stringify(doc)).length>8000000)throw Error('项目集超过 8 MB')
 const seen=new Set(),gear=new Set(),paths=new Set()
 const items=doc.projects.map((item,i)=>{
   const f=item?.files
   if(!f||Array.isArray(f)||typeof f!=='object'||Object.keys(item).length!==1)
     throw Error('项目集中的每个项目只能包含 files')
   const names=Object.keys(f)
   if(!names.length||names.length>78||new Set(names.map(k=>k.toLowerCase())).size!==names.length)
     throw Error('每个项目需要 1 至 78 份不同名的源码')
   const modules=names.map(file=>{
     if(!/^([^/\\\x00-\x1f:]{1,128})\.sr[ez]$/iu.test(file)||typeof f[file]!=='string'||f[file].length>200000||
        file.isWellFormed?.()===false||f[file].isWellFormed?.()===false)throw Error('项目集中的文件无效 · '+file)
     return srParse(file,f[file])
   })
   const roles=modules.filter(m=>m.kind==='role'),kit=modules.flatMap(m=>m.gear||[])
   const kind=roles.length?'role':kit.length?'equipment':'library'
   const ids=roles.map(m=>m.key)
   for(const id of ids){
     if(seen.has(id))throw Error('角色编号重复 '+id)
     seen.add(id)
   }
   for(const a of kit){
     if(gear.has(a.id))throw Error('装备编号重复 '+a.id)
     gear.add(a.id)
   }
   const ownPaths=modules.filter(m=>m.kind==='path').map(m=>m.name)
   for(const path of ownPaths){
     if(paths.has(path))throw Error('命途重复 '+path)
     paths.add(path)
   }
   const titles=roles.length?roles.map(m=>m.members.find(d=>d.k==='prop'&&d.name==='name')?.value||m.name):
     (kit.length?kit:modules).map(d=>d.name)
   return {files:{...f},kind,ids,paths:ownPaths,key:'entry-'+i,title:titles.join(' · ')}
 })
 const space=srWorkspace(items,stock)
 for(const item of items)space.resolve(item)
 return items
}
