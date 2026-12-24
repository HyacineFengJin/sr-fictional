// Role projects use the language checker. Native packages also carry executable
// code, so verify against the release manifest on import AND on every boot.
const localPacks=(()=>{
 const key='active',store='packages',format='littleica.pack/1'
 const el=(tag,text,cls)=>{
   const node=document.createElement(tag)
   if(text!=null)node.textContent=text
   if(cls)node.className=cls
   return node
 }
 const button=(text,fn,cls)=>{
   const b=el('button',text,cls)
   b.type='button';b.onclick=fn
   return b
 }
 function database(){
   return new Promise((ok,fail)=>{
     const q=indexedDB.open('littleica.local-modules',1)
     q.onupgradeneeded=()=>q.result.createObjectStore(store)
     q.onsuccess=()=>ok(q.result)
     q.onerror=()=>fail(Error('无法打开此浏览器的本地存储'))
   })
 }
 let revision=0,installed=[],issue=''
 async function storage(write){
   const db=await database()
   return new Promise((ok,fail)=>{
     const t=db.transaction(store,write?'readwrite':'readonly'),s=t.objectStore(store)
     const q=s.get(key)
     let reason
     q.onsuccess=()=>{
       const old=q.result||{revision:0,packs:[]}
       if(!write){revision=old.revision;return}
       if(revision!==old.revision){
         reason='其他页面已更改脚本，请刷新后重试'
         t.abort();return
       }
       s.put({revision:revision+1,packs:write},key)
     }
     t.onabort=()=>{db.close();fail(Error(reason||'本地保存失败，请检查浏览器存储权限与剩余空间'))}
     t.oncomplete=()=>{db.close();ok(q.result?.packs||[])}
   })
 }
 async function verify(p){
   if(!p||p.format!==format)throw Error('请选择本站的 .srpack.json 文件。角色源文件和行动轴请在各自页面导入。')
   if(!crypto.subtle)throw Error('当前连接无法校验脚本，请使用 HTTPS 或 localhost')
   const bytes=new TextEncoder().encode(JSON.stringify(p))
   const digest=await crypto.subtle.digest('SHA-256',bytes)
   const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
   if(!TRUSTED_PACKS.includes(hex))throw Error('校验未通过，文件已更改或与本站版本不匹配。')
   return p
 }
 function resolve(entries){
   const all=new Map(entries.map(p=>[p.id,p])),out=[],active=new Set()
   function visit(p){
     if(out.includes(p))return
     if(active.has(p.id))throw Error('脚本之间存在循环依赖')
     active.add(p.id)
     for(const [id,label] of Object.entries(p.requires||{})){
       if(!all.has(id))throw Error(p.title+' 需要「'+label+'」，请一起选择。')
       visit(all.get(id))
     }
     active.delete(p.id);out.push(p)
   }
   all.forEach(visit)
   return out
 }
 async function load(){
   try{installed=resolve(await Promise.all((await storage()).map(verify)))}
   catch(e){issue=e.message}
   return installed
 }
 function open(initial){
   if(document.querySelector('#packDialog'))return
   const dialog=el('dialog'),title=el('h2','本地脚本'),head=el('div',null,'pkgHead')
   dialog.id='packDialog';dialog.setAttribute('aria-label','本地脚本')
   head.append(title,button('×',()=>dialog.close(),'pkgClose'))
   const body=el('div',null,'pkgBody'),list=el('div',null,'pkgList'),status=el('div',issue,'pkgIssue')
   status.setAttribute('role','status')
   const picker=el('input')
   picker.type='file';picker.multiple=true;picker.accept='.json,.png';picker.hidden=true
   const choose=button('＋  选择 PNG 或脚本文件',()=>picker.click(),'pkgPick')
   const apply=button('保存并刷新',save,'primary')
   let pending=installed.slice(),busy=false
   const summary=el('small')
   function render(){
     list.replaceChildren()
     const art=pending.flatMap(p=>p.cards).find(c=>c.art)?.art
     if(art)list.append(button('导出全部为一张 PNG',async()=>{
       try{await LittleicaPNG.download('本地脚本合集',pending,art)}
       catch(e){status.textContent=e.message}
     },'link'))
     if(!pending.length)list.append(el('div','仅使用网站内置内容','pkgEmpty'))
     for(const p of pending){
       const row=el('div',null,'pkgRow'),meta=el('div')
       meta.append(el('b',p.title),el('small',p.info))
       row.append(meta)
       const art=p.cards.find(c=>c.art)?.art
       if(art)row.append(button('导出 PNG',async()=>{
         try{await LittleicaPNG.download(p.title,resolve(pending).filter(x=>x===p||Object.hasOwn(p.requires,x.id)),art)}
         catch(e){status.textContent=e.message}
       },'link'))
       row.append(button('移除',()=>{
         try{pending=resolve(pending.filter(a=>a.id!==p.id));status.textContent='';render()}
         catch(e){status.textContent=e.message+' 移除时请先移除依赖它的脚本。'}
       },'link'))
       list.append(row)
     }
     summary.textContent='已选 '+pending.length+' 个'
     apply.disabled=busy||(!issue&&pending.length===installed.length&&pending.every((p,i)=>p===installed[i]))
   }
   async function chooseFiles(files){
     if(!files.length)return
     busy=choose.disabled=true;render()
     try{
       if(files.length>32||files.reduce((n,f)=>n+f.size,0)>16*1024*1024)throw Error('单次最多 32 个文件，共 16 MB。')
       const next=[]
       for(const f of files){
         let doc
         if(/\.png$/i.test(f.name)){
           doc=await LittleicaPNG.read(f)
           if(doc.format==='littleica.project/1'){
             if(CLIENT.battle||files.length!==1)throw Error('请在工坊的「导入项目」中单独选择这张角色卡。')
             importCardProject(doc);dialog.close();return
           }
         }else try{doc=JSON.parse(await f.text())}catch{throw Error(f.name+' 不是有效的 JSON 文件')}
         const packs=Array.isArray(doc)?doc:[doc]
         for(const p of packs)next.push(await verify(p))
       }
       pending=resolve(pending.concat(next))
       status.textContent='校验通过，保存后将在本机启用。'
     }catch(e){status.textContent=e.message}
     finally{busy=choose.disabled=false;picker.value='';render()}
   }
   async function save(){
     if(busy)return
     busy=apply.disabled=choose.disabled=true
     try{
       await storage(resolve(pending))
       try{localStorage.setItem('littleica.pack-change',String(revision+1))}catch{}
       location.reload()
     }catch(e){busy=choose.disabled=false;status.textContent=e.message;render()}
   }
   const guide=el('a','查看扩展指南 ↗')
   guide.href='https://github.com/HyacineFengJin/sr-fictional/blob/main/EXTENDING.md'
   guide.target='_blank';guide.rel='noopener noreferrer'
   body.append(guide)
   body.append(el('p','选择角色卡 PNG 或 .srpack.json，可多选。工坊与演算共用，文件保存在当前浏览器。'),picker,choose,list,status,
     el('small','仅加载本站可校验的脚本。移除后保留已存角色与配装，需要相应脚本的内容将在重新导入后恢复。刷新前请保存当前工作。'))
   const foot=el('div',null,'pkgFoot')
   foot.append(summary,button('取消',()=>dialog.close(),'secondary'),apply)
   dialog.append(head,body,foot)
   document.body.append(dialog)
   dialog.onclose=()=>dialog.remove()
   picker.onchange=()=>chooseFiles([...picker.files])
   render();dialog.showModal()
   if(initial)chooseFiles(initial)
 }
 function connect(){
   const head=document.querySelector('#studioHead,#head')
   function label(){
     const group=head.querySelector('.headTools,.toptools')
     if(!group||group.querySelector('.pkgButton'))return
     const b=button('',open,'link pkgButton')
     b.title='本地脚本';b.setAttribute('aria-label','本地脚本')
     b.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10M7.5 4.5l9 5"/></svg><span>脚本包</span>'
     if(issue||installed.length)b.append(el('i',issue?'!':installed.length))
     group.prepend(b)
   }
   new MutationObserver(label).observe(head,{childList:true,subtree:true})
   label()
   addEventListener('storage',e=>{
     if(e.key!=='littleica.pack-change'||document.querySelector('.pkgNotice'))return
     document.body.append(button('脚本已在另一页面更新，点此刷新',()=>location.reload(),'pkgNotice'))
   })
 }
 return {load,connect,open}
})()
