// Saved builds and battle entries have independent lifetimes. Only an import copies data into cfg.team.
let warehouseId,selectedKey,libraryDirty=false,editingNew=false,searchText=''
const keyOf=u=>u.key||'preset/'+u.id+'/'+u.instance
const sameBuild=(x,y)=>!!x&&!!y&&x.id===y.id&&keyOf(x)===keyOf(y)
const coneName=u=>cones[u.gear.cone]?.name||(kits[u.id]?.srBlank?'未装备光锥':'脚本设定')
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
// A runtime-only counter (e.g. pending bounces) has no editable initial value.
function startingFields(role){
 return Object.entries(role.fields||{}).filter(([key])=>Number.isFinite(role.state?.[key])||typeof role.state?.[key]==='boolean')
}
function resourcesMarkup(u,prefix=''){
 const r=catalog[u.id]
 const fields=startingFields(r).map(([k,[label,max,digits=0]])=>{
   const key=prefix+'res_'+k,value=u.state[k]??r.state[k]
   return typeof r.state[k]==='boolean'?checkbox(key,label,value):num(key,label,value,0,max,10**-digits)
 }).join('')
 return '<div class="formGrid">'+num(prefix+'startHP','初始生命 %',u.hp,1,100)+(r.energy?num(prefix+'start','初始能量 / '+r.energy,u.energy,0,r.energy):'')+(r.path==='欢愉'?num(prefix+'good','初始好活',u.state.good,0,999,1):'')+fields+'</div>'
}
function readResources(u,f,prefix=''){
 const r=catalog[u.id]
 u.hp=+f.get(prefix+'startHP')
 if(f.has(prefix+'start'))u.energy=+f.get(prefix+'start')
 if(f.has(prefix+'good'))u.state.good=+f.get(prefix+'good')
 for(const [k] of startingFields(r)){
   const key=prefix+'res_'+k
   u.state[k]=typeof r.state[k]==='boolean'?f.has(key):+f.get(key)
 }
}
// A battle publishes only the controls installed by its participating rules.
// Index-based form names keep authored identifiers separate from DOM keys.
function battleOptions(){
 const items=Object.entries(sim?.ruleOptions||{}),groups=new Map()
 if(!items.length)return null
 const fields=items.map(([key,spec],i)=>{
   const {label,group,choices,fallback,min,max}=spec,name='rule_'+i,type=typeof fallback
   const value=!spec.stale&&Object.hasOwn(cfg.ruleOptions||{},key)?cfg.ruleOptions[key]:fallback
   const html=type==='boolean'?checkbox(name,label,value):
    choices?selectBox(name,label,choices,value):
    '<label class="field">'+esc(label)+'<input required name="'+name+'" type="number" step="any" value="'+esc(value)+'"'+
      (min===undefined?'':' min="'+min+'"')+(max===undefined?'':' max="'+max+'"')+'></label>'
   const v={key,name,type,html,spec}
   if(!groups.has(group))groups.set(group,[])
   groups.get(group).push(v)
   return v
 })
 const header='<div class="rulePickHeading"><h4>'+icon('SlidersHorizontal',15)+'规则选项</h4>'+
   btn('resetRules','恢复这组规则的默认值',icon('RotateCcw',13)+'恢复规则默认','link')+'</div>'
 const summary=Array.from(groups,([group,entries],i)=>
   '<details class="rulePickGroup"'+(i===0?' open':'')+'><summary>'+icon('ChevronRight',15)+'<strong>'+esc(group)+'</strong><small></small></summary>'+
   '<div class="rulePickFields">'+entries.map(v=>v.html).join('')+'</div></details>').join('')
 const stale=fields.filter(({spec})=>spec.stale).map(({spec})=>spec.label)
 const block='<section class="rulePickList">'+header+
   (stale.length?'<p class="warning">当前队伍或规则已变化，以下选项使用默认值。'+esc(stale.join('、'))+'</p>':'')+
   summary+'</section>'
 function read(){
   const values={}
   for(const {el,key,type,spec} of fields){
     const v=type==='boolean'?el.checked:type==='number'?el.valueAsNumber:el.value
     if(v!==spec.fallback)values[key]=v
   }
   return values
 }
 function mount(){
   const root=dlog.querySelector('.rulePickList')
   for(const v of fields)v.el=root.querySelector('[name='+v.name+']')
   const update=()=>{
     const values=read()
     let i=0
     for(const group of groups.values()){
       const count=group.filter(v=>Object.hasOwn(values,v.key)).length
       root.querySelectorAll('summary small')[i++].textContent=count?count+' 项已调整':group.length+' 项'
       for(const v of group)v.el.closest('label').classList.toggle('override',Object.hasOwn(values,v.key))
     }
     root.querySelector('[data-do=resetRules]').disabled=!Object.keys(values).length
   }
   root.querySelector('[data-do=resetRules]').onclick=()=>{
     for(const v of fields){
       if(v.type==='boolean')v.el.checked=v.spec.fallback
       else v.el.value=v.spec.fallback
     }
     update()
   }
   root.addEventListener('invalid',e=>{e.target.closest('details').open=true},true)
   root.addEventListener('input',update);update()
 }
 function apply(){
   const values=read()
   if(Object.keys(values).length)cfg.ruleOptions=values
   else delete cfg.ruleOptions
 }
 return {block,mount,apply}
}
function battleResources(){
 const rules=battleOptions()
 const shared=Object.entries(sim?.trackedInfo||{}).filter(([,d])=>d.start!==undefined)
 const fields=shared.length?'<h4>全队共享</h4><div class="formGrid">'+shared.map(([key,d],i)=>
   num('shared_'+i,d.label+' / '+d.cap,cfg.shared?.[key]??d.start,0,d.cap)).join('')+'</div>':''
 modal(rules?'本场资源与规则':'本场角色资源','<p>以下数值在秘技前生效，仅用于当前编队。重新导入实例会恢复角色的开局值。</p>'+fields+(rules?.block||'')+cfg.team.map((u,i)=>'<h4>'+esc(catalog[u.id].name)+'<small>'+esc(u.instance)+'</small></h4>'+resourcesMarkup(u,i+'_')).join(''),f=>{
   shared.forEach(([key],i)=>{(cfg.shared??={})[key]=+f.get('shared_'+i)})
   cfg.team.forEach((u,i)=>readResources(u,f,i+'_'))
   rules?.apply()
 },'应用到本场')
 rules?.mount()
}
function editBuild(v,asNew){
 const u=structuredClone(v),r=catalog[u.id],form=$('#instanceEditor')
 const stockId=r.globalSkillId??u.id,stock=catalog[stockId]?.globalSkill
 if(asNew){
   delete u.key
   const list=getBuilds(u.id)
   let k=1
   while(list.some(a=>a.instance==='新实例 '+k))k++
   u.instance='新实例 '+k
 }
 const levels=Object.keys(r.traces||{})
 const customKit=!!kits[u.id]?.srBlank
 const coneOptions=Object.fromEntries(Object.entries(cones).filter(([,c])=>c.path===r.path).map(([id,c])=>[id,c.name+(r.featured===id?' · 专武':'')]))
 if(customKit)coneOptions['']='未装备光锥'
 const g=u.gear,gearBox=r.gear?
 '<div class="coneLine"><button class="conePreview" id="conePreview" type="button" title="按效果搜索、比较光锥" aria-label="比较光锥"></button>'+
 '<div class="formGrid gear">'+selectBox('cone','光锥',coneOptions,g.cone)+num('super','叠影',g.super,1,5,1)+'</div></div>'+
 '<details class="explain"><summary>光锥与套装效果</summary><div id="gearInfo"></div></details>'+
 '<div class="gearTop"><strong>遗器</strong><span id="pairLabel"></span>'+btn('relicBulk','导入整套遗器',icon('Download',14)+'导入整套','link end')+'</div><div id="equipped"></div><div id="countPeek"></div><div id="sheetPeek"></div>':''
 const saveLabel=u.key||asNew?'保存实例':'另存为新实例'
 form.innerHTML='<div class="sectionTitle">'+icon('Pencil',18)+(asNew?'新建实例':'实例编辑')+'<small class="end" id="saveState">'+(asNew?'以「'+esc(v.instance)+'」为基础':u.key?'已保存':'内置预设 · 修改后另存')+'</small></div>'+
 '<div class="editBody"><div class="instanceHead"><label class="field">实例名称<input name="instance" maxlength="48" required value="'+esc(u.instance)+'"></label>'+num('rank','星魂 0–'+(r.maxRank??r.rank??0),u.rank,0,r.maxRank??r.rank??0,1)+'</div>'+
 (stock?'<div class="libraryGlobal"><div>本场仓库技'+globalButton(stockId,true)+'</div><p>'+esc(r.globalDescription??stock.desc)+'</p></div>':'')+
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
   t.gear={...u.gear,cone:f.get('cone'),super:f.get('cone')?+f.get('super'):1}
   if(!validCone(r,t.gear))throw Error('请检查光锥与叠影等级')
   return recompute(t)
 }
 const updatePreview=()=>{
   if(customKit)form.elements.super.disabled=!form.elements.cone.value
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
     const c=cones[f.get('cone')],desc=coneDescription(c,+f.get('super'))
     $('#conePreview').innerHTML=conePicture(f.get('cone'))+'<small>'+icon('Search',12)+'比较</small>'
     $('#gearInfo').innerHTML='<p><b>'+esc(c?.name||'未装备光锥')+'</b><br>'+esc(desc)+'</p>'+list.map(k=>'<p><b>'+esc(relics[k])+' · '+(k===t.gear.outer?'4':'2')+' 件</b><br>'+esc(relicHelp[k])+'</p>').join('')
   }
 }
 updatePreview()
 const mark=()=>{updatePreview();libraryDirty=true;$('#saveState').textContent='未保存';$('#saveMsg').textContent=''}
 if($('#conePreview'))$('#conePreview').onclick=()=>compareCones(form,r,Object.keys(coneOptions),calculate,mark)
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

// A temporary comparison never writes to a build or to the running encounter.
function coneDescription(c,rank){
 if(!c)return '未装备光锥，只有角色白值和当前遗器参与配装。'
 const row=c.params[rank-1]
 if(!row)return '叠影范围为 1 至 5'
 return c.text.replace(/#(\d+)\[.*?\](%?)/g,(_,i,pc)=>n(row[i-1]*(pc?100:1),4)+pc)
}
function conePicture(id){
 const img=DATA.coneArt?.[id]
 return img?'<img loading="lazy" src="'+esc(img)+'" alt="">':icon('Layers3',22)
}
function compareCones(form,r,ids,calculate,mark){
 const initial=new FormData(form),equipped=initial.get('cone')
 const original=calculate(initial).stats
 let selected=equipped,rank=Number(initial.get('super'))||1
 const priority=id=>id===equipped?0:id===r.featured?1:/^9/.test(id)?2:3
 const options=ids.sort((a,b)=>priority(a)-priority(b)||Number(b)-Number(a))
 modal(r.name+' · 选择光锥',
   '<div class="coneChooser"><div class="coneShelf"><label class="libSearch">'+icon('Search',16)+
   '<input id="findCone" type="search" aria-label="搜索光锥" placeholder="光锥名、编号或效果" autocomplete="off"></label>'+
   '<div class="coneList" id="coneList"></div></div><div id="coneDetail"></div></div>',()=>{
   form.elements.cone.value=selected
   form.elements.super.value=selected?rank:1
   mark()
 },'换上这张',false)
 const show=()=>{
   const c=cones[selected],f=new FormData(form)
   f.set('cone',selected);f.set('super',String(selected?rank:1))
   const preview=calculate(f).stats
   const delta=[...new Set([...statKeys,...Object.keys(original),...Object.keys(preview)])].filter(k=>Math.abs((preview[k]||0)-(original[k]||0))>=.0005)
   $('#coneDetail').innerHTML='<div class="coneFocus">'+conePicture(selected)+'<div><small>'+esc(r.path)+(selected?'　·　'+esc(selected):'')+'</small><strong>'+esc(c?.name||'卸下光锥')+'</strong>'+
     (c?'<div class="coneWhite">'+['生命','攻击','防御'].map((s,i)=>'<span>'+s+' <b>'+n(c.white[i],2)+'</b></span>').join('')+'</div>':'')+'</div></div>'+
     (c?'<div class="coneRanks"><span>叠影</span>'+[1,2,3,4,5].map(k=>'<button type="button" data-rank="'+k+'" aria-pressed="'+(rank===k)+'">'+k+'</button>').join('')+'</div>':'')+
     '<p>'+esc(coneDescription(c,rank))+'</p><section class="coneDelta"><strong>入场前面板</strong>'+
     (delta.length?delta.map(k=>{
       const start=original[k]||0,end=preview[k]||0
       return '<div><span>'+esc(K[k]||k)+'</span><b>'+n(start,2)+pct(k)+'</b>'+icon('ArrowRight',13)+'<b class="'+(end>start?'up':'down')+'">'+n(end,2)+pct(k)+'</b></div>'
     }).join(''):'<small>面板无变化</small>')+'</section><small>与当前编辑中的实例比较。战斗内触发的效果请在行动详情查看。</small>'
   for(const b of $$('#coneDetail [data-rank]'))b.onclick=()=>{
     rank=Number(b.dataset.rank);show()
     $('#coneDetail [aria-pressed=true]').focus({preventScroll:true})
   }
 }
 const filter=()=>{
   const q=$('#findCone').value.trim().toLowerCase().split(/\s+/)
   const results=options.filter(id=>{
     const c=cones[id]
     return q.every(s=>(id+' '+(c?c.name+' '+c.text:'卸下光锥')+(id===r.featured?' 专武':'')+(/^9/.test(id)?' 自定义':'')).toLowerCase().includes(s))
   })
   $('#coneList').innerHTML=results.map(id=>'<button type="button" data-cone="'+esc(id)+'" aria-pressed="'+(selected===id)+'">'+conePicture(id)+
    '<span>'+esc(cones[id]?.name||'卸下光锥')+'<small>'+[id===equipped?'当前':null,id===r.featured?'专武':null,/^9/.test(id)?'自定义':null,id].filter(Boolean).join(' · ')+'</small></span>'+icon('Check',15)+'</button>').join('')||'<p>没有匹配的光锥</p>'
   for(const b of $$('#coneList button'))b.onclick=()=>{
     selected=b.dataset.cone
     for(const el of $$('#coneList button'))el.setAttribute('aria-pressed',el===b)
     show()
     $('#coneDetail').scrollTop=0
   }
 }
 $('#findCone').oninput=filter
 $('#findCone').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$('#coneList button')?.click()}}
 show();filter();$('#findCone').focus({preventScroll:true})
}
