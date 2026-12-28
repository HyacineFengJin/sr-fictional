const srOriginal=new Map(),srCustomGear={cones:new Set(),sets:new Set()}
function srGearSheets(gear){
 for(const id of srCustomGear.cones)delete cones[id]
 for(const id of srCustomGear.sets){delete relics[id];delete relicHelp[id];delete relicPanels[id]}
 srCustomGear.cones.clear();srCustomGear.sets.clear()
 if(!gear)return
 for(const [id,c] of Object.entries(gear.cones)){
   if(Object.hasOwn(cones,id))throw Error('光锥已存在 '+id)
   srCustomGear.cones.add(id);cones[id]=c
 }
 for(const [id,s] of Object.entries(gear.sets)){
   if(Object.hasOwn(relics,id))throw Error('套装已存在 '+id)
   srCustomGear.sets.add(id);relics[id]=s.name;relicHelp[id]=s.help
   if(s.panel)relicPanels[id]=s.panel
 }
}
function srSheets(sre){
 const tables=[kits,traceStats,rolledSets,DATA.art]
 for(const [id,backup] of srOriginal)for(const [i,table] of tables.entries()){
   if(backup[i]===undefined)delete table[id]
   else table[id]=backup[i]
 }
 srOriginal.clear()
 srGearSheets(sre?.gear)
 if(!sre)return
 // The aliases resolve to the unmodified prototype, even if another project
 // replaces that character in the same catalog update.
 const ids=new Set([...Object.keys(sre.kitAliases),...Object.keys(sre.kitData)])
 for(const id of ids)srOriginal.set(id,tables.map(t=>t[id]))
 for(const id of ids){
   const source=sre.kitAliases[id]||id,data=sre.kitData[id]
   if(data?.srBlank){
     const {minor,...blank}=data
     kits[id]=blank;traceStats[id]=minor||{};rolledSets[id]=Array(6).fill(null)
     continue
   }
   const [kit,minor,sets,art]=srOriginal.get(source)||tables.map(t=>t[source])
   if(kit)kits[id]={...kit,...(data?{white:data.white,boosts:data.boosts,ranks:data.ranks,...(data.params?{params:data.params}:{})}:{})}
   if(sets)rolledSets[id]=sets
   if(data?.minor||minor)traceStats[id]=data?.minor||minor
   if(art)DATA.art[id]=art
 }
}
let srLibrary=[],srQueued=false,srRetry
function srLocations(row){
 if(!row.srSources?.length)return ''
 const kinds={move:'施放',signal:'信号',queue:'排队',run:'执行',resource:'资源',call:'调用',send:'发送',receive:'接收'}
 return '<details class="srLocations"><summary>'+icon('CodeXml',15)+'规则来源 <small>'+row.srSources.length+(row.srTruncated?'+':'')+' 处</small>'+icon('ChevronDown',14)+'</summary>'+
 row.srSources.map((at,i)=>{
   const name=[kinds[at.op],at.label,at.detail].filter(Boolean).join(' · ')+(at.end!=null?'　'+n(at.start,6)+' → '+n(at.end,6):'')
   return btn('srLocate:'+i,'去工坊查看 '+at.file+' 第 '+at.line+' 行',
     '<span><b>'+esc(name)+'</b>'+(at.count>1?'<i>×'+at.count+'</i>':'')+'</span><small>'+esc(at.actor)+' · '+esc(at.file)+'　L'+at.line+'</small>'+icon('ChevronRight',14),'srSourceRow')
 }).join('')+'<p>仅显示本步执行过的脚本语句，同一位置合并计次。点击可在工坊定位。</p></details>'
}
function srAction(op,id){
 if(libraryDirty||stageDirty)return toast('请先保存或撤销仓库里的修改')
 if(op==='srQuick')return srQuick(id)
 if(!['srIDE','srEdit','srLocate'].includes(op))return
 try{
   const row=sim?.rows[sel]
   const source=op==='srLocate'?row?.srSources?.[Number(id)]:null
   if(op==='srLocate'&&!source)return toast('这条记录已失效，请重新演算')
   const step=source?{index:sel,actor:row.actor,uid:row.uid,label:row.label,av:row.av}:null
   sessionStorage.setItem('star-lab:resume-battle:1',JSON.stringify({cfg,page,warehouseId,selectedKey,step}))
   srVault.send('ide',{edit:source?.id||(op==='srEdit'?id:null),source,step})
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
 if(route.trial)return {trial:route.trial,page:'sim'}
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
   exec('srCheck',{projects:srLibrary.map(p=>p.key===project.key?record:p),projectKey:project.key},sources,({list,sre})=>{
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
 try{srLibrary=srVault.read().filter(g=>!g.paused)}catch(e){toast(e.message)}
 function load(){
   exec('catalog',{},sources,({list,sre})=>{
     srSheets(sre)
     catalog=Object.fromEntries(list.map(r=>[r.id,r]))
     try{shelf=JSON.parse(localStorage.getItem(storeKey)||'[]')}catch{}
     if(!Array.isArray(shelf))shelf=[]
     shelf=shelf.map(v=>{try{return normalizeBuild(v)}catch{return v}})
     if(context?.trial&&!partial){
       try{next=axisConfig(context.trial,allStages(),catalog)}
       catch(err){toast('示例未载入 · '+err.message)}
     }
     if(next?.team?.some(u=>!catalog[u.id]))next=null
     cfg=next||fresh()
     for(const u of cfg.team)if(srLibrary.some(p=>p.ids.includes(u.id))||/^9\d{4}$/.test(u.gear?.cone)||u.pieces?.some(p=>/^[28]\d\d$/.test(p?.set))){
       const r=catalog[u.id]
       u.state={...r.state,...u.state}
       if(u.disabledTraces)u.disabledTraces=u.disabledTraces.filter(k=>r.traceNodes?.includes(k))
       if(kits[u.id]?.srBlank)Object.assign(u,normalizeBuild(u))
       else if(kits[u.id]&&u.pieces?.length===6)recompute(u)
       else if(!kits[u.id]){
         u.gear={};u.pieces=[];u.stats={...r.stats}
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
       if(page==='sim'&&context?.step){
         const old=context.step
         const matches=sim.rows.map((r,i)=>({r,i})).filter(({r})=>r.uid===old.uid&&r.label===old.label)
         const next=matches.sort((a,b)=>Math.abs(a.r.av-old.av)-Math.abs(b.r.av-old.av)||Math.abs(a.i-old.index)-Math.abs(b.i-old.index))[0]
         if(next)select(next.i,true)
         if(!next||next.i!==old.index||Math.abs(next.r.av-old.av)>1e-5)toast(next?'行动轴有变化，已定位时间最接近的同名行动':'本次演算没有出现原行动，已回到开头')
       }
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
