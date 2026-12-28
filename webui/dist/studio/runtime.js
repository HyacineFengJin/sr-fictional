const DATA=CLIENT.base
;(async()=>{
 if(typeof CATALOG==='undefined'||CATALOG.api!==CLIENT.api||CATALOG.battle!==CLIENT.battle)throw Error('应用与内容版本不匹配，请刷新后重试。')
 const {battle,core,ui,styles}=CLIENT
 Object.assign(DATA,CATALOG.base)
 // Sort library files exactly like lab/sre/files.mjs. Registration order is
 // observable when two independent systems share a trigger and priority.
 const libraries=new Map(Object.entries(DATA.srLib))
 function installLibraries(pack){
   for(const [file,src] of Object.entries(pack||{})){
     if(!/^[-\p{L}\p{N}_·]+\.sr[ze]$/u.test(file)||typeof src!=='string'||!src.trim())throw Error('无效的规则库 '+file)
     libraries.set(file,src)
   }
 }
 installLibraries(DATA.srEffects)
 delete DATA.srEffects
 const files={...CLIENT.files,...CATALOG.files},byKey=new Map(CATALOG.content.map(row=>[row.key,row]))
 Object.assign(document.documentElement.dataset,{appVersion:CLIENT.id,contentVersion:CATALOG.id})
 const packs=await localPacks.load()
 for(const p of packs){
   Object.assign(files,p.files)
   installLibraries(p.libraries)
   for(const [key,digits] of [['coneArt',5],['relicArt',4]])for(const [id,src] of Object.entries(p[key]||{})){
     if(id.length!==digits||!/^\d+$/.test(id)||typeof src!=='string'||!/^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(src))throw Error('装备图标无效 '+id)
     ;(DATA[key]??={})[id]=src
   }
   if(battle){
     for(const row of p.content)byKey.set(row.key,row)
   }else if(DATA.srGear){
     for(const row of p.content)if(row.cone)DATA.srGear.cones[row.id]=row.cone
     for(const [id,item] of Object.entries(p.gear||{})){
       if(!/^\d{3}$/.test(id)||typeof item?.name!=='string'||typeof item.text!=='string')throw Error('套装资料无效 '+id)
       DATA.srGear.relics[id]=item.name
       DATA.srGear.help[id]=item.text
     }
   }
   // The card's SRE source belongs to the data registry on both pages.
   // A legacy pack can still explicitly supply a trusted JS extension.
   for(const [file,src] of Object.entries(p.scripts||{})){
     const m=/^([a-zA-Z0-9_-]{1,48})\.(sre|srz|js)$/.exec(file)
     if(!m||typeof src!=='string')throw Error('无效的脚本文件 '+file)
     const [,id,kind]=m
     if(Object.hasOwn(DATA.nativeRoles,id))delete DATA.srNative[DATA.nativeRoles[id]]
     if(kind==='js'){
       delete DATA.nativeRoles[id]
       if(battle)DATA.scripts[file]=src
     }else{
       if(battle)delete DATA.scripts[id+'.js']
       DATA.nativeRoles[id]=file
       DATA.srNative[file]=src
     }
   }
   for(const card of p.cards){
     const id=card.role.id
     if(card.art)DATA.art[id]=card.art
     if(!battle){
       DATA.roster=DATA.roster.filter(r=>r.id!==id)
       DATA.roster.push(card.role)
       if(!DATA.nativeRoles[id]&&card.layer)DATA.layers[id]=card.layer
       DATA.book[id]=card.book
     }
   }
 }
 DATA.srLib=Object.fromEntries([...libraries.keys()].sort().map(file=>[file,libraries.get(file)]))
 if(battle){
   const content=[...byKey.values()].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)
   files['content.js']='const additions=JSON.parse('+JSON.stringify(JSON.stringify(content))+');\n'+files['content.js']
   const plugins=dir=>Object.keys(files).filter(n=>n.startsWith(dir+'/')&&n.endsWith('.js')).sort()
   const chunks=core.concat(plugins('Effects'),plugins('Enemies'))
   DATA.sections={}
   let offset=0
   DATA.engine=chunks.map(k=>{
     const src=files[k]
     if(k!=='tables.js')DATA.sections[k]=[offset,offset+src.length]
     offset+=src.length+1
     return src
   }).join('\n')
 }else DATA.checker=core.map(k=>files[k]).join('\n;\n')
 const sheet=document.createElement('style')
 sheet.textContent=styles.map(k=>files[k]).join('\n')
 document.head.append(sheet)
 localPacks.connect()
 const app=document.createElement('script')
 app.src=URL.createObjectURL(new Blob([ui.map(k=>files[k]).join('\n;\n')],{type:'text/javascript'}))
 app.onload=()=>URL.revokeObjectURL(app.src)
 app.onerror=()=>localPacks.open()
 document.body.append(app)
})().catch(e=>{document.querySelector('#main').textContent='加载失败 · '+e.message;localPacks.open()})
