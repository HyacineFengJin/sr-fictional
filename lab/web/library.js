// Saved builds and battle entries have independent lifetimes. Only an import copies data into cfg.team.
let warehouseId,selectedKey,libraryDirty=false,editingNew=false,searchText=''
const keyOf=u=>u.key||'preset/'+u.id+'/'+u.instance
const sameBuild=(x,y)=>!!x&&!!y&&x.id===y.id&&keyOf(x)===keyOf(y)
const coneName=u=>cones[u.gear.cone]?.name||'脚本设定'
function roleOrder(){
 const presets=[...srLibrary.flatMap(p=>p.ids),...cfg.team.map(u=>u.id),...Object.keys(kits)]
 return Object.values(catalog).sort((a,b)=>(presets.includes(a.id)?presets.indexOf(a.id):100)-(presets.includes(b.id)?presets.indexOf(b.id):100))
}
function snapshotOutdated(u){
 if(!u.key)return false
 const v=shelf.find(t=>sameBuild(t,u))
 if(!v)return true
 return ['revision','instance','rank','stats','gear','pieces','bonus','traces','disabledTraces'].some(k=>JSON.stringify(u[k])!==JSON.stringify(v[k]))
}
function commitLineup(team){
 cfg.team=structuredClone(team)
 cfg.sp=Math.min(cfg.sp,openingCap(cfg))
 dlog.close()
 changed()
 $('.setup').outerHTML=roster()
 run()
}
function battleCopy(v,prev){
 const u=structuredClone(v)
 u.tech=prev?.id===v.id?prev.tech:!!catalog[v.id].techName
 return u
}
function discardIfNeeded(next){
 if(!libraryDirty)return next()
 modal('还有未保存的修改','<p>离开当前实例会丢失未保存的修改。可以取消并先保存到仓库。</p>',()=>{
   libraryDirty=false;next()
 },'放弃修改',false)
}
function navigate(dest,update=true){
 if(dest===page)return
 if(stageDirty&&page==='stages'){
   if(!update)history.replaceState(null,'','#stages')
   return discardStage(()=>{stageDraft=null;navigate(dest)})
 }
 if(libraryDirty&&page==='warehouse'){
   if(!update)history.replaceState(null,'','#warehouse')
   return discardIfNeeded(()=>navigate(dest))
 }
 page=dest
 if(update&&location.hash!=='#'+dest)history.pushState(null,'','#'+dest)
 render();window.scrollTo(0,0)
}
function locationPage(){
 const h=location.hash.slice(1)
 return ['warehouse','stages','relics','code','affinity'].includes(h)?h:'sim'
}
addEventListener('hashchange',()=>{if(location.hash==='#sre')return srAction('srIDE');if(sim)navigate(locationPage(),false)})
addEventListener('beforeunload',e=>{if(libraryDirty||stageDirty){e.preventDefault();e.returnValue=true}})
function openLibrary(id,key=null,create=false){
 warehouseId=id;selectedKey=key;editingNew=create;libraryDirty=false
 if(page!=='warehouse')navigate('warehouse')
 else warehousePage()
}
function matchRoles(){
 const term=searchText.trim().toLowerCase()
 let count=0
 for(const el of $$('.libRole')){
   const id=el.dataset.id,r=catalog[id]
   el.hidden=![r.name,r.element,r.path,...getBuilds(id).map(u=>u.instance)].join(' ').toLowerCase().includes(term)
   if(!el.hidden)count++
 }
 $('#noRoles').hidden=count>0
}
function warehousePage(){
 if(!catalog[warehouseId])warehouseId=cfg.team[0].id
 const id=warehouseId,r=catalog[id],items=getBuilds(id)
 const v=items.find(u=>keyOf(u)===selectedKey)||items[0]
 selectedKey=keyOf(v)
 const project=srLibrary.find(x=>x.ids.includes(id))
 const lastScroll=$('.libRoles')?.scrollTop||0
 const lastCards=$('.libCards')?.scrollTop||0
 $('#main').innerHTML='<aside class="panel libSide"><div class="sectionTitle">'+icon('FolderOpen',19)+'实例仓库 <small class="count">'+Object.keys(catalog).length+'</small></div>'+
 '<label class="libSearch">'+icon('Search',16)+'<input id="roleSearch" type="search" placeholder="搜索角色或实例" aria-label="搜索角色或实例" value="'+esc(searchText)+'"></label>'+
 '<div class="libRoles">'+roleOrder().map(t=>'<button data-id="'+t.id+'" class="libRole '+(id===t.id?'picked':'')+'" data-do="libRole:'+t.id+'" aria-pressed="'+(id===t.id)+'">'+face(t.id)+'<span><strong>'+esc(t.name)+'</strong><small>'+esc(t.element)+' · '+esc(t.path)+'</small></span><small class="end">'+getBuilds(t.id).length+' 套</small></button>').join('')+'<p id="noRoles" hidden>没有匹配的角色或实例</p></div>'+
 '<div class="libTools">'+btn('saveShelf','备份仓库',icon('Download',15)+'备份仓库','link')+btn('importShelf','导入仓库',icon('Upload',15)+'导入仓库','link')+'<input type="file" id="shelfFile" accept=".json" hidden></div></aside>'+
 '<section class="panel libBuilds" style="--c:'+color(id)+'"><div class="dialogHero">'+portrait(id)+'<div><strong>'+esc(r.name)+'</strong><p>Lv. 80　'+esc(r.element)+' · '+esc(r.path)+'</p></div></div>'+
 ((project||r.sourceFile||DATA.art[id])?'<div class="srManage">'+btn('srEdit:'+id,'在工坊编辑规则',icon('FileCode2',15)+'编辑规则','link')+(project?btn('srQuick:'+id,'修改本地角色定义',icon('Pencil',14)+'快速修改','link'):'')+'</div>':'')+
 '<div class="sectionTitle">'+icon('Layers3',18)+'角色实例 <small class="count">'+items.length+'</small>'+btn('newBuild','新建实例',icon('Plus',15)+'新建','link end')+'</div>'+
 '<div class="libCards">'+items.map((u,i)=>'<button class="libCard '+(!editingNew&&sameBuild(v,u)?'picked':'')+'" data-do="build:'+i+'" aria-pressed="'+(!editingNew&&sameBuild(v,u))+'"><span><strong>'+esc(u.instance)+'</strong><small>'+(u.key?'自建':'预设')+'</small></span><span>'+u.rank+' 魂　'+esc(coneName(u))+(u.gear.cone?' · 叠 '+u.gear.super:'')+'</span><span>'+icon('Gauge',14)+'速度 '+n(u.stats.spd,2)+'　'+icon('Sparkle',13)+n(u.stats.cr,1)+'% / '+n(u.stats.cd,1)+'%</span></button>').join('')+'</div>'+
 '<p class="libNote">'+icon('Info',15)+'<span>保存在当前浏览器。到战斗模拟中选择出战位，导入已保存的实例。</span></p></section>'+
 '<form id="instanceEditor" class="panel"></form>'
 $('.libRoles').scrollTop=lastScroll;$('.libCards').scrollTop=lastCards
 matchRoles()
 $('#roleSearch').oninput=e=>{searchText=e.target.value;matchRoles()}
 editBuild(v,editingNew)
 if(innerWidth<860)for(const el of [$('.libRole.picked'),$('.libCard.picked')]){
   if(el)el.parentElement.scrollLeft=Math.max(0,el.offsetLeft-10)
 }
 const active=$('.libCard.picked')
 if(active&&(active.offsetTop<$('.libCards').scrollTop||active.offsetTop+active.offsetHeight>$('.libCards').scrollTop+$('.libCards').clientHeight))$('.libCards').scrollTop=active.offsetTop
}
function saveBuild(v,asNew=false){
 const o=structuredClone(v)
 if(asNew||!o.key){
   delete o.key
   const names=getBuilds(o.id).map(x=>x.instance)
   if(names.includes(o.instance)){
     let k=1
     while(names.includes(v.instance+' · '+k))k++
     o.instance=v.instance+' · '+k
   }
   o.key=crypto.randomUUID()
 }
 if(getBuilds(o.id).some(t=>t.instance===o.instance&&keyOf(t)!==o.key))throw Error('这个角色已有同名实例，请换一个名称')
 o.revision=crypto.randomUUID()
 const index=shelf.findIndex(t=>t.key===o.key)
 const next=shelf.slice()
 if(index<0)next.push(o);else next[index]=o
 persist(next)
 openLibrary(o.id,o.key)
 toast('已保存「'+o.instance+'」')
}
function resourcesMarkup(u,prefix=''){
 const r=catalog[u.id]
 return '<div class="formGrid">'+num(prefix+'startHP','初始生命 %',u.hp,1,100)+(r.energy?num(prefix+'start','初始能量 / '+r.energy,u.energy,0,r.energy):'')+(r.path==='欢愉'?num(prefix+'good','初始好活',u.state.good,0,999,1):'')+Object.entries(r.fields).map(([k,[label,max]])=>num(prefix+'res_'+k,label,u.state[k],0,max,1)).join('')+'</div>'
}
function readResources(u,f,prefix=''){
 u.hp=+f.get(prefix+'startHP');u.energy=+f.get(prefix+'start')
 if(f.has(prefix+'good'))u.state.good=+f.get(prefix+'good')
 for(const k of Object.keys(catalog[u.id].fields))u.state[k]=+f.get(prefix+'res_'+k)
}
function battleResources(){
 modal('本场角色资源','<p>以下数值在秘技前生效，仅用于当前编队。重新导入实例会恢复它的开局值。</p>'+cfg.team.map((u,i)=>'<h4>'+esc(catalog[u.id].name)+'<small>'+esc(u.instance)+'</small></h4>'+resourcesMarkup(u,i+'_')).join(''),f=>cfg.team.forEach((u,i)=>readResources(u,f,i+'_')),'应用到本场')
}
function editBuild(v,asNew){
 const u=structuredClone(v),r=catalog[u.id],form=$('#instanceEditor')
 if(asNew){
   delete u.key
   const list=getBuilds(u.id)
   let k=1
   while(list.some(a=>a.instance==='新实例 '+k))k++
   u.instance='新实例 '+k
 }
 const levels=Object.keys(r.traces||{})
 const g=u.gear,gearBox=r.gear?
 '<div class="formGrid gear">'+selectBox('cone','光锥',Object.fromEntries(Object.entries(cones).filter(([,c])=>c.path===r.path).map(([id,c])=>[id,c.name+(r.featured===id?' · 专武':'')])),g.cone)+num('super','叠影',g.super,1,5,1)+'</div>'+
 '<details class="explain"><summary>光锥与套装效果</summary><div id="gearInfo"></div></details>'+
 '<div class="gearTop"><strong>遗器</strong><span id="pairLabel"></span>'+btn('relicBulk','导入整套遗器',icon('Download',14)+'导入整套','link end')+'</div><div id="equipped"></div><div id="countPeek"></div><div id="sheetPeek"></div>':''
 const saveLabel=u.key||asNew?'保存实例':'另存为新实例'
 form.innerHTML='<div class="sectionTitle">'+icon('Pencil',18)+(asNew?'新建实例':'实例编辑')+'<small class="end" id="saveState">'+(asNew?'以「'+esc(v.instance)+'」为基础':u.key?'已保存':'内置预设 · 修改后另存')+'</small></div>'+
 '<div class="editBody"><div class="instanceHead"><label class="field">实例名称<input name="instance" maxlength="48" required value="'+esc(u.instance)+'"></label>'+num('rank','星魂 0–'+(r.maxRank??r.rank??0),u.rank,0,r.maxRank??r.rank??0,1)+'</div>'+
 (r.globalSkill?'<div class="libraryGlobal"><div>本场仓库技'+globalButton(u.id,true)+'</div><p>'+esc(r.globalSkill.desc)+'</p></div>':'')+
 (kits[u.id]?.ranks?'<details class="explain"><summary id="rankLabel"></summary><div id="rankInfo"></div></details>':'')+
 (levels.length?'<details class="explain traceBox"><summary>行迹等级 <small id="effectiveLevels"></small></summary><p>填写基础等级，星魂加级单独计算。</p><div class="formGrid levels">'+levels.map(k=>num('lv'+k,kitNames[k]||k,u.traces[k],1,r.traces[k],1)).join('')+'</div>'+(r.traceNodes?.length?'<p>额外能力</p>'+r.traceNodes.map((name,i)=>checkbox('ability'+i,name,!u.disabledTraces?.includes(name))).join(''):'')+'</details>':'')+gearBox+
 '<details class="ampBox"><summary>'+icon('ChevronRight',15)+'额外增幅<small id="ampLabel"></small></summary><p>填相对增减值，百分比填百分点。生命、攻击和防御百分比按角色与光锥的白值之和结算。</p><div class="formGrid panelStats">'+amplifiers().map(k=>num('bonus_'+k,(affixNames[k]||K[k]||k)+(!k.endsWith('Pct')&&pct(k)?' %':''),u.bonus?.[k]||0,-99999,99999)).join('')+'</div></details>'+
 '<details class="ampBox"><summary>'+icon('ChevronRight',15)+'默认开局资源 <small>秘技前</small></summary>'+resourcesMarkup(u)+'</details></div>'+
 '<div class="saveBar">'+(u.key?btn('removeBuild','删除实例',icon('X',15)+'删除','link danger'):'')+'<small id="saveMsg" role="status"></small><div class="end">'+btn('revertBuild',asNew?'取消':'还原',asNew?'取消':'还原','link')+(u.key?btn('duplicate','另存为新实例',icon('Copy',15)+'另存','secondary'):'')+'<button class="primary" type="submit">'+icon('Save',16)+saveLabel+'</button></div></div>'
 const calculate=f=>{
   const t=structuredClone(u)
   t.bonus=Object.fromEntries(amplifiers().map(k=>[k,+f.get('bonus_'+k)]).filter(([,v])=>v))
   if(!kitReady(t)){
     t.stats={...r.stats}
     for(const [k,x]of Object.entries(t.bonus)){
       const key=k.replace('Pct','')
       t.stats[key]=(t.stats[key]||0)+(k===key?x:x*r.stats[key]/100)
     }
     return t
   }
   t.gear={...u.gear,cone:f.get('cone'),super:+f.get('super')}
   if(!cones[t.gear.cone]?.params[t.gear.super-1])throw Error('请检查叠影等级')
   return recompute(t)
 }
 const updatePreview=()=>{
   const f=new FormData(form),rank=+f.get('rank'),kit=kits[u.id]
   if($('#effectiveLevels')){
     const levelsNow=Object.fromEntries(levels.map(k=>[k,+f.get('lv'+k)]))
     $('#effectiveLevels').textContent=levels.map(k=>traceLevel(kit,rank,levelsNow,k)).join(' / ')
   }
   if($('#rankInfo')){
     $('#rankLabel').textContent='星魂效果　'+(rank>0?'已激活 '+rank+' 项':'未激活')
     $('#rankInfo').innerHTML=kit.ranks.map((x,i)=>'<p class="'+(i<rank?'unlocked':'')+'"><b>'+(i+1)+' 魂　'+esc(x.name)+'</b><br>'+esc(x.text)+'</p>').join('')+'<p>'+esc(r.coverage)+'</p>'
   }
   const count=amplifiers().filter(k=>+f.get('bonus_'+k)).length
   $('#ampLabel').textContent=count?count+' 项生效':'无'
   if($('#gearInfo')){
     let t
     try{t=calculate(f)}catch(err){$('#sheetPeek').textContent=err.message;return}
     const list=activeSets(t.gear)
     $('#pairLabel').textContent=list.map(k=>k===t.gear.outer?'4':'2').join(' + ')||'无套装'
     $('#sheetPeek').innerHTML=briefPanel(t.stats)
     const c=cones[f.get('cone')],a=c?.params[+f.get('super')-1]
     const desc=a?c.text.replace(/#(\d+)\[.*?\](%?)/g,(_,i,pc)=>n(a[i-1]*(pc?100:1),4)+pc):'叠影范围为 1 至 5'
     $('#gearInfo').innerHTML='<p><b>'+esc(c?.name)+'</b><br>'+esc(desc)+'</p>'+list.map(k=>'<p><b>'+esc(relics[k])+' · '+(k===t.gear.outer?'4':'2')+' 件</b><br>'+esc(relicHelp[k])+'</p>').join('')
   }
 }
 updatePreview()
 const mark=()=>{updatePreview();libraryDirty=true;$('#saveState').textContent='未保存';$('#saveMsg').textContent=''}
 form.oninput=mark
 form.onchange=mark
 form.onsubmit=e=>{
   e.preventDefault()
   try{
     const f=new FormData(form),o=calculate(f)
     readResources(o,f)
     o.rank=+f.get('rank')
     if(r.traceNodes?.length)o.disabledTraces=r.traceNodes.filter((_,i)=>!f.has('ability'+i))
     for(const k of levels)o.traces[k]=+f.get('lv'+k)
     o.instance=f.get('instance').trim()
     if(!o.instance)throw Error('请填写实例名称')
     saveBuild(o,form.copyRequested)
   }catch(err){$('#saveMsg').textContent=err.message}
   finally{form.copyRequested=false}
 }
 form.querySelectorAll('details input').forEach(el=>el.oninvalid=()=>el.closest('details').open=true)
 if(kitReady(u)){
   const redraw=()=>{
     const wasOpen=$('#countPeek details')?.open
     const parts=substatCount(u.pieces,u.weights||weightsFor(u.id)).bySlot
     $('#equipped').innerHTML=u.pieces.map((p,i)=>gearTile(p,i,'relicWear:'+i,p?' · '+parts[i].positive+'/'+parts[i].count:'')).join('')
     $('#countPeek').innerHTML=substatReport(u)
     if(wasOpen)$('#countPeek details').open=true
   }
   redraw()
   wearTarget={u,change(items){for(const [i,p]of items)u.pieces[i]=structuredClone(p);redraw();mark()}}
 }
 if(asNew){form.elements.instance.focus();form.elements.instance.select()}
}
let pickIndex,pickId
function importModal(index,id=cfg.team[index]?.id){
 pickIndex=index
 const available=roleOrder().filter(r=>!cfg.team.some((u,j)=>j!==index&&u.id===r.id))
 pickId=id||available[0]?.id
 if(!pickId)return toast('暂无可上阵的角色')
 const prev=cfg.team[index],items=getBuilds(pickId)
 modal('从仓库导入 · 第 '+(index+1)+' 位',
   '<label class="libSearch pickSearch">'+icon('Search',16)+'<input id="pickSearch" type="search" placeholder="搜索角色、命途或属性" aria-label="搜索出战角色"></label><div class="people">'+available.map(r=>btn('pickRole:'+r.id,r.name,face(r.id)+'<span>'+esc(r.name.replace(' LV.999',''))+'</span>','person '+(pickId===r.id?'selected':''))).join('')+'</div>'+
   '<h4>'+esc(catalog[pickId].name)+'<small>'+items.length+' 个实例</small></h4>'+
   items.map((v,i)=>{
     const current=sameBuild(v,prev)
     return '<div class="buildline"><div><strong>'+esc(v.instance)+(current?' <i class="mint">'+(snapshotOutdated(prev)?'有更新':'出战中')+'</i>':'')+'</strong><small>'+v.rank+' 魂　'+esc(coneName(v))+(v.gear.cone?' · 叠 '+v.gear.super:'')+'</small><small>速度 '+n(v.stats.spd,2)+'　暴击 '+n(v.stats.cr,1)+'%　暴伤 '+n(v.stats.cd,1)+'%</small></div>'+btn('importBuild:'+i,'导入'+v.instance,current?'重新导入':'导入',current?'secondary':'primary')+'</div>'
   }).join('')+'<p>将使用实例中的面板、装备和默认资源，导入后自动试算。已出战的其他角色请在编队中调换站位。</p>'+btn('goLibrary:'+pickId,'进入实例仓库',icon('FolderOpen',15)+'前往仓库管理实例','link'))
 const grid=dlog.querySelector('.people'),chosen=grid.querySelector('.selected')
 if(chosen)grid.scrollTop=chosen.offsetTop-grid.offsetTop-5
 $('#pickSearch').oninput=e=>{
   const term=e.target.value.trim().toLowerCase()
   Array.from(grid.children).forEach((el,i)=>{
     const r=available[i]
     el.hidden=![r.name,r.element,r.path,...getBuilds(r.id).map(v=>v.instance)].join(' ').toLowerCase().includes(term)
   })
 }
}
