// Project-sized undo for cross-file edits. Browser-only, separate from the
// live registry and from the character instance store. Code is stored as text.
const srHistory=(()=>{
 const cache=new Map(),limit=12
 let db,chain=Promise.resolve(),storage='本机'
 function open(){
   return db??=new Promise((resolve,reject)=>{
     const request=indexedDB.open('littleica.studio.history',1)
     request.onupgradeneeded=()=>request.result.createObjectStore('drafts')
     request.onsuccess=()=>resolve(request.result)
     request.onerror=()=>reject(request.error)
     request.onblocked=()=>reject(new Error('无法访问项目历史'))
   })
 }
 async function withList(key,update){
   try{
     const client=await open()
     return await new Promise((resolve,reject)=>{
       const tx=client.transaction('drafts',update?'readwrite':'readonly')
       const table=tx.objectStore('drafts'),query=table.get(key)
       tx.onabort=tx.onerror=()=>reject(tx.error)
       tx.oncomplete=()=>resolve(cache.get(key))
       query.onsuccess=()=>{
         const old=query.result||[],list=update?update(old):old
         cache.set(key,list)
         if(update){if(list.length)table.put(list,key);else table.delete(key)}
       }
     })
   }catch{
     storage='当前页'
     let list=cache.get(key)||[]
     if(update){list=update(list);cache.set(key,list)}
     return list
   }
 }
 function queue(key,operation){
   chain=chain.then(()=>withList(key,operation))
   return chain
 }
 function store(key,title,files){
   const snap={files:{...files},time:Date.now(),title}
   return queue(key,prev=>[snap,...prev.filter(x=>JSON.stringify(x.files)!==JSON.stringify(snap.files))].slice(0,limit))
 }
 function transfer(from,to){
   if(from===to)return chain
   chain=chain.then(async()=>{
     const src=await withList(from)
     if(!src.length)return
     // Copy before deleting. Keep the original if the persistent write failed,
     // or if another tab appended its own checkpoint in the meantime.
     await withList(to,prev=>{
       const seen=new Set()
       return [...prev,...src].sort((a,b)=>b.time-a.time).filter(x=>{
         const id=JSON.stringify(x.files)
         if(seen.has(id))return false
         seen.add(id);return true
       }).slice(0,limit)
     })
     if(storage!=='当前页')await withList(from,other=>JSON.stringify(other)===JSON.stringify(src)?[]:other)
   })
   return chain
 }
 return {store,transfer,list:key=>queue(key),drop:key=>queue(key,()=>[]),get storage(){return storage},limit}
})()
function rememberRevision(label){
 return srHistory.store(projectKey(srProject()),label,projectFiles())
}
function revisionDialog(){
 const key=projectKey(srProject()),current=projectFiles()
 modal('项目历史','<div id="revisionList">读取本机历史…</div>')
 const view=$('#revisionList')
 async function refresh(){
   const items=await srHistory.list(key)
   if(!view.isConnected||key!==projectKey(srProject()))return
   const time=timestamp=>new Date(timestamp).toLocaleString('zh-CN',{hour12:false})
   view.innerHTML='<div class="historySave"><input id="snapshotName" placeholder="给当前草稿起个版本名" maxlength="50" aria-label="版本名">'+
     btn('saveRev','保留当前版本',icon('Plus',15)+'保留当前版本','secondary')+'</div>'+
     '<p>项目历史保存在'+srHistory.storage+'，最多保留 '+srHistory.limit+' 份。重命名、转换语法和更新已保存的定义前会自动留一份。还原只修改工坊草稿。</p>'+
     items.map((x,i)=>{
       const keys=new Set([...Object.keys(x.files),...Object.keys(current)])
       const changed=[...keys].filter(f=>x.files[f]!==current[f])
       return '<div class="historyRow"><div><b>'+esc(x.title)+'</b><small>'+time(x.time)+' · '+Object.keys(x.files).length+' 份文件 · '+(changed.length?changed.length+' 份变化':'与当前相同')+'</small></div>'+
        btn('saveCopy:'+i,'导出这个版本',icon('Download',16))+
        (changed.length?btn('rev:'+i,'还原到草稿','还原','link'):'<span>当前</span>')+'</div>'
     }).join('')+(items.length?btn('clearRevisions','清除当前项目历史','清除当前项目历史','link'):'')
   const input=$('#snapshotName')
   input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();view.querySelector('[data-do=saveRev]').click()}}
   view.onclick=async e=>{
     const choice=e.target.closest('[data-do]')
     if(!choice)return
     const [op,idx]=choice.dataset.do.split(':')
     const x=items[Number(idx)]
     if(op==='saveRev'){choice.disabled=true;await rememberRevision(input.value.trim()||'手动保留');await refresh()}
     if(op==='saveCopy'&&x)downloadText(projectFilename(x.title)+'.project.json',JSON.stringify({format:'littleica.project/1',files:x.files},null,2),'application/json')
     if(op==='rev'&&x){
       const file=srName()
       dlog.close()
       modal('还原项目草稿','<p>将使用「'+esc(x.title)+'」的 '+Object.keys(x.files).length+' 份文件。当前草稿会自动保留在历史中。</p>',()=>{
         if(projectKey(srProject())!==key)return toast('项目已切换')
         rememberRevision('还原前的草稿')
         applyFiles(x.files,file)
       },'还原到草稿')
     }
     if(op==='clearRevisions'){
       dlog.close()
       modal('清除项目历史','<p>将移除本机上当前项目的全部历史版本。当前草稿和已保存的角色不受影响。此操作无法撤销。</p>',()=>srHistory.drop(key).then(()=>toast('已清除当前项目历史')),'清除历史')
     }
   }
 }
 refresh()
}
