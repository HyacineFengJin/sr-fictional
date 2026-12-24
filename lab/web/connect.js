const srOriginal=new Map()
function srSheets(sre){
 for(const [id,backup] of srOriginal)for(const [i,table] of [kits,traceStats,rolledSets].entries()){
   if(backup[i]===undefined)delete table[id]
   else table[id]=backup[i]
 }
 srOriginal.clear()
 if(!sre)return
 for(const id of new Set([...Object.keys(sre.kitAliases),...Object.keys(sre.kitData)])){
   srOriginal.set(id,[kits[id],traceStats[id],rolledSets[id]])
   const source=sre.kitAliases[id]||id,data=sre.kitData[id]
   if(kits[source])kits[id]={...kits[source],...(data?{white:data.white,boosts:data.boosts,ranks:data.ranks,...(data.params?{params:data.params}:{})}:{})}
   if(rolledSets[source])rolledSets[id]=rolledSets[source]
   if(data?.minor||traceStats[source])traceStats[id]=data?.minor||traceStats[source]
 }
}
let srLibrary=[],srQueued=false,srRetry
function srAction(op,id){
 if(libraryDirty||stageDirty)return toast('请先保存或撤销仓库里的修改')
 if(op==='srQuick')return srQuick(id)
 if(op!=='srIDE'&&op!=='srEdit')return
 try{
   sessionStorage.setItem('star-lab:resume-battle:1',JSON.stringify({cfg,page,warehouseId,selectedKey}))
   srVault.send('ide',{edit:op==='srEdit'?id:null})
 }catch(e){toast(e.message)}
}
// Only the simulator reads or writes party snapshots and instance keys.
function resumeBattle(){
 const route=srVault.take('battle')
 if(!route)return null
 let saved
 try{
   saved=JSON.parse(sessionStorage.getItem('star-lab:resume-battle:1')||'null')
   sessionStorage.removeItem('star-lab:resume-battle:1')
 }catch{}
 if(!saved&&!route.focus)return null
 if(route.focus&&saved?.warehouseId===route.focus)route.key=saved.selectedKey
 return {...saved,...route}
}
function srQuick(id){
 const project=srLibrary.find(p=>p.ids.includes(id))
 if(!project)return
 const draft=structuredClone(project.files)
 const names=Object.keys(draft)
 let file=names[0]
 modal('快速修改 · '+project.title,'<p>编辑此浏览器中保存的角色定义，工坊会同步更新。</p><select id="quickFile">'+names.map((f,i)=>'<option value="'+i+'">'+esc(f)+'</option>').join('')+'</select><textarea id="quickSource" spellcheck="false" aria-label="本地角色源码"></textarea>',null)
 const area=$('#quickSource')
 area.value=draft[file]
 area.oninput=()=>{draft[file]=area.value}
 $('#quickFile').onchange=e=>{file=names[Number(e.target.value)];area.value=draft[file]}
 dlog.querySelector('.modalfoot').insertAdjacentHTML('beforeend','<button type="button" class="primary" id="quickCommit">保存角色</button>')
 const status=dlog.querySelector('#errors')
 $('#quickCommit').onclick=()=>{
   const record={...project,files:draft}
   exec('srCheck',{projects:[record]},sources,({list,sre})=>{
     if(!dlog.open||!area.isConnected)return
     try{
       const update=srVault.pack({...record,paths:sre.paths,title:list.map(x=>x.name).join(' · '),ids:list.map(x=>x.id)})
       srVault.commit(update.all,update.after)
       dlog.close()
       srBoot({cfg,focus:id});toast('定义已保存，工坊与演算共用')
     }catch(e){status.textContent=e.message}
   },msg=>{status.textContent=msg})
 }
}
function srBoot(context){
 let next=context?.cfg,partial=false
 try{srLibrary=srVault.read()}catch(e){toast(e.message)}
 function load(){
   exec('catalog',{},sources,({list,sre})=>{
     srSheets(sre)
     catalog=Object.fromEntries(list.map(r=>[r.id,r]))
     try{shelf=JSON.parse(localStorage.getItem(storeKey)||'[]')}catch{}
     if(!Array.isArray(shelf))shelf=[]
     shelf=shelf.map(v=>{try{return normalizeBuild(v)}catch{return v}})
     if(next?.team?.some(u=>!catalog[u.id]))next=null
     cfg=next||fresh()
     for(const u of cfg.team)if(srLibrary.some(p=>p.ids.includes(u.id))){
       const r=catalog[u.id]
       u.state={...r.state,...u.state}
       if(u.disabledTraces)u.disabledTraces=u.disabledTraces.filter(k=>r.traceNodes?.includes(k))
       if(kits[u.id]&&u.pieces?.length===6)recompute(u)
       else if(!kits[u.id]){
         u.stats={...r.stats}
         for(const [k,n] of Object.entries(u.bonus||{})){
           const key=k.replace(/Pct$/,'')
           u.stats[key]=(u.stats[key]||0)+(key===k?n:n*r.stats[key]/100)
         }
       }
     }
     if(context?.focus&&catalog[context.focus]){
       page='warehouse';warehouseId=context.focus;selectedKey=context.key??null;searchText='';editingNew=false
     }else page=context?.page||locationPage()
     if(context?.page==='warehouse'&&!context.focus){warehouseId=context.warehouseId;selectedKey=context.selectedKey}
     if(context)history.replaceState(null,'','#'+page)
     if(!context&&!sim&&!srLibrary.length){run();return}
     exec('simulate',{cfg},sources,({result})=>{
       runCfg=structuredClone(cfg);sim=result;priorOrders.length=0;dirty=false
       sel=viewer=tab=0;actor=filter='全部';render()
     },msg=>{
       toast(msg)
       if(!sim&&!partial){
         partial=true;srLibrary=[];next=null;page='sim';load()
       }
     })
   },msg=>{
     toast('本地角色加载失败 · '+msg)
     if(!partial){partial=true;srLibrary=[];load()}
   })
 }
 load()
}
function srSync(){
 if(!srQueued)return
 if(libraryDirty||stageDirty||dlog.open)return
 if(worker){clearTimeout(srRetry);srRetry=setTimeout(srSync,250);return}
 srQueued=false
 srBoot({cfg,page,warehouseId,selectedKey})
}
addEventListener('storage',e=>{
 if(![srVault.key,storeKey].includes(e.key))return
 srQueued=true;srSync()
})
addEventListener('focus',srSync)
addEventListener('pageshow',e=>{if(e.persisted){srQueued=true;srSync()}})
document.addEventListener('click',()=>{if(srQueued)setTimeout(srSync,100)})
