const DATA=CLIENT.base
;(async()=>{
 const {battle,core,files,ui,styles,content}=CLIENT
 const packs=await localPacks.load()
 for(const p of packs){
   Object.assign(files,p.files)
   if(battle){
     content.push(...p.content)
     Object.assign(DATA.scripts,p.scripts)
   }
   for(const card of p.cards){
     const id=card.role.id
     if(card.art)DATA.art[id]=card.art
     if(!battle){
       DATA.roster=DATA.roster.filter(r=>r.id!==id)
       DATA.roster.push(card.role)
       DATA.layers[id]=card.layer
       DATA.book[id]=card.book
     }
   }
 }
 if(battle){
   content.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)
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
