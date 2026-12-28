// The home, full catalog and editor use the same project list. A route never
// embeds source code, and switching views keeps the editor's cursor positions.
const studioDefault=studioSite?'home':'ide'
const studioPage=()=>['home','warehouse','rules','ide'].includes(location.hash.slice(1))?location.hash.slice(1):studioDefault
const recentKey='star-lab:recent:1'
const elemental={冰:['Snowflake','#83d8ff'],火:['Flame','#ff967f'],雷:['Zap','#d59aff'],风:['Wind','#72e9cd'],物理:['Swords','#cbcede'],量子:['Atom','#a8a1ff'],虚数:['Sparkle','#ffe28d']}
let searchRole='',roleGroup='all',pathFilter='',elementFilter='',homeTop=0,previousPage
function templateIndex(id){
 const native=srProjects.findIndex(g=>g.native&&g.roleId===id)
 return native>=0?native:Math.max(0,srProjects.findIndex((g,i)=>i!==0&&g.roleId===id))
}
const nativeRole=id=>DATA.roster.find(x=>x.id===id)
function studioNav(active){
 const nav=(id,label,glyph)=>'<a href="#'+id+'" class="studioNav"'+(active===id?' aria-current="page"':'')+'>'+icon(glyph,16)+label+'</a>'
 return '<a href="#home" class="studioBrand">'+railSignet(30)+'星轨工坊</a><nav aria-label="工坊导航">'+nav('home','首页','Layers3')+nav('warehouse','角色仓库','UsersRound')+nav('rules','规则与装备','Orbit')+nav('ide','IDE','CodeXml')+'</nav>'
}
function projectRoles(g){
 const asts=[]
 for(const file of g.files)try{
   const m=srParse(file,g.draft[file])
   if(m.kind==='role')asts.push(m)
 }catch{}
 return asts
}
function roleTab(g,id){
 const m=projectRoles(g).filter(x=>x.key===id)
 return Math.max(0,g.files.indexOf((m.find(x=>x.parent)||m[0])?.file))
}
function focusedId(){
 const g=srProject(),m=projectRoles(g).find(m=>m.file===srName())
 return g.record?.ids.find(id=>id===m?.key)||g.record?.ids[0]||nativeRole(g.roleId)?.id
}
function projectInfo(i,requestedId,preferredFile,asts){
 const g=srProjects[i]
 if(!g)return null
 asts??=projectRoles(g)
 const matches=asts.filter(x=>!requestedId||x.key===requestedId)
 const m=matches.find(m=>m.file===preferredFile)||matches.find(m=>m.parent)||matches[0]
 const id=requestedId||m?.key||g.record?.ids[0]||g.roleId
 const seen=new Set(),chain=[]
 let parent=m
 while(parent&&!seen.has(parent)){
   seen.add(parent);chain.unshift(parent)
   const name=parent.parent
   parent=name?asts.find(x=>x.name===name)||srReadback.original(name):null
 }
 const props=Object.fromEntries(chain.flatMap(a=>a.members.filter(d=>d.k==='prop').map(d=>[d.name,d.value])))
 const first=chain[0]
 const originId=first?.builtinId||first?.key||id,orig=nativeRole(originId),file=m?.file||g.files[0]
 const name=props.name||(m&&m.key!==originId?m.name:orig?.name)||m?.name||g.record?.title||file.replace(/\.sr[ez]$/i,'')
 return {i,id,originId,file,files:g.files,name,element:props.element||orig?.element||'',path:props.path||orig?.path||'',saved:!!g.record,custom:i>=defaultGroupCount,dirty:modified(g)}
}
function projectKey(g){return g.record?'r:'+g.record.key:g.uid||'f:'+g.files[0]}
function rememberProject(){
 try{localStorage.setItem(recentKey,projectKey(srProject()))}catch{}
}
function getRecent(){
 let key
 try{key=localStorage.getItem(recentKey)}catch{}
 let i=srProjects.findIndex(g=>projectKey(g)===key)
 if(i<0)i=srProjects.findLastIndex(g=>g.record)
 return {...projectInfo(i<0?1:i),recent:i>=0}
}
function catalogEntries(group='all'){
 const items=new Map()
 if(group!=='mine')for(const r of DATA.roster){
   const i=templateIndex(r.id)
   items.set(r.id,{...r,i,file:srProjects[i]?.files[0],custom:false})
 }
 const extras=[]
 if(group!=='built')for(const [i,g] of srProjects.entries()){
   if(i<defaultGroupCount&&!modified(g))continue
   const asts=projectRoles(g)
   const ids=g.record?.ids||[...new Set(asts.map(m=>m.key))]
   if(!ids.length&&(srPublished(g.record)||!g.initial&&isRuleProject(g)))continue
   for(const id of ids.length?ids:[undefined]){
     const x=projectInfo(i,id,undefined,asts)
     if(x.saved)items.set(id,x)
     else if(!x.id||!items.has(x.id)||x.dirty)extras.push({...x,custom:true,dirty:true})
   }
 }
 // Definitions are indexed by role ID, independently of any simulator builds.
 // Divergent drafts remain available in the project selector.
 for(const x of extras){
   const key=x.id||'draft:'+x.i
   // A recovered 0.4 parameter sheet is still editable under 我的角色.
   // It must not replace a full native definition with the same role ID.
   if(group==='all'&&srProjects[x.i].recoveredTemplate&&items.has(key))continue
   if(!items.get(key)?.saved)items.set(key,x)
 }
 const weight=x=>x.custom?1e6+x.i:x.id==='1401'?2e5:x.id==='8008'?1400:Number(x.id)
 return [...items.values()].sort((a,b)=>weight(b)-weight(a))
}
function themeFor(r){
 return '--tone:'+(elemental[r.element]?.[1]||'#bdabff')+';--hue:'+({1401:'#b294f4',1515:'#aeb2ff',1514:'#ec6b74',1513:'#ffbe7f',1511:'#ff8592',1510:'#f47650',1409:'#f69ebb'}[r.id]||elemental[r.element]?.[1]||'#ad91f9')
}
function studioArt(r,large=false){
 const id=r.originId||r.id,art=Object.hasOwn(DATA.art,id)&&DATA.art[id]
 return art?'<img draggable="false" alt="" '+(large?'fetchpriority="high"':'loading="lazy"')+' src="'+art+'">':'<span class="drawAvatar">'+railMonogram(r.name,large?144:58)+'</span>'
}
function elementGlyph(r,size=16){
 return icon(elemental[r.element]?.[0]||'Sparkle',size)
}
function homeHeader(){
 const r=getRecent()
 const row=(op,glyph,title,sub)=>btn(op,title,'<span class="jumpGlyph">'+icon(glyph,21)+'</span><span><b>'+title+'</b><small>'+sub+'</small></span>'+icon('ChevronRight',16),'jumpRow')
 return '<section class="homeTop"><article class="cover" style="'+themeFor(r)+'"><div class="orbits"><i></i><i></i><i></i></div><div class="coverArt">'+studioArt(r,true)+'</div><div class="coverCopy">'+
 '<div class="introMark">'+icon(r.recent?'Clock3':'Sparkles',15)+(r.recent?'最近编辑':'示例项目')+'</div>'+
 '<h1>'+esc(r.name)+'</h1><div class="coverMeta">'+elementGlyph(r,17)+esc([r.element,r.path].filter(Boolean).join(' · '))+'<i></i>'+esc(r.file)+'</div>'+
 btn('openProject:'+r.i,r.recent?'继续编辑':'打开 IDE',icon('CodeXml',17)+(r.recent?'继续编辑':'打开 IDE')+icon('ArrowRight',16),'primary editHero')+'</div></article>'+
 '<aside class="quickStarts">'+row('new','FilePlus2','新建角色','从入门模板开始创作')+row('importStudio','Upload','导入项目','打开项目或 SRZ / SRE 源文件')+row('templates','Layers3','示例项目','查看奇缘、命途与双人联动')+'</aside></section>'
}
function roleCard(r){
 const badge=srProjects[r.i]?.recoveredTemplate?'原型草稿':r.dirty?'草稿':srProjects[r.i]?.record?.paused?'已停用':r.saved?'已保存':''
 return '<button class="roleTile" style="'+themeFor(r)+'" data-role="'+esc(r.id||'')+'" data-do="openProject:'+r.i+'" title="编辑 '+esc(r.name)+'" aria-label="编辑 '+esc(r.name)+' · '+esc(r.path)+'">'+
 '<span class="tileArt">'+studioArt(r)+'</span><span class="tileElement" title="'+esc(r.element)+'">'+elementGlyph(r)+'</span>'+
 (badge?'<span class="tileBadge">'+badge+'</span>':'')+'<span class="tileText"><b>'+esc(r.name)+'</b><small>'+esc([r.path,r.element].filter(Boolean).join(' · ')||'角色草稿')+'</small></span><span class="tileEdit">'+icon('Pencil',15)+'</span></button>'
}
let gridItems=[],gridGroups={}
function filterGrid(){
 gridItems=gridGroups[roleGroup]||gridGroups.all
 const word=searchRole.trim().toLowerCase()
 const matches=gridItems.filter(r=>[r.name,r.path,r.id,r.element,r.file].join(' ').toLowerCase().includes(word)&&
   (!elementFilter||elementFilter===r.element)&&(!pathFilter||pathFilter===r.path)&&
   (roleGroup==='all'||(roleGroup==='mine'?r.custom:!r.custom)))
 $('#roleCount').textContent=matches.length
 for(const b of $$('[data-do^="group:"]'))b.setAttribute('aria-pressed',b.dataset.do==='group:'+roleGroup)
 $('#roleGrid').innerHTML=matches.map(roleCard).join('')||'<div class="noRoles">'+icon('FolderOpen',32)+'<b>'+(roleGroup==='mine'&&!gridItems.some(r=>r.custom)?'还没有自己的角色':'没有找到匹配的角色')+'</b>'+btn('clearFilters','查看全部','查看全部','link')+btn('new','新建角色','新建角色','secondary')+'</div>'
}
function drawHome(){
 if(studioPage()==='rules')return drawRules()
 const home=studioPage()==='home'
 document.body.className='studio lobby'
 document.title=(home?'星轨工坊':'角色仓库 · 星轨工坊')+' · Littleica'
 $('#studioHead').innerHTML=studioNav(home?'home':'warehouse')+'<div class="headTools">'+btn('back','打开星轨演算',icon('Activity',17)+'星轨演算'+icon('ExternalLink',14),'secondary simJump')+'</div>'
 gridGroups={all:catalogEntries(),built:catalogEntries('built'),mine:catalogEntries('mine')}
 gridItems=[...gridGroups.all,...gridGroups.built,...gridGroups.mine]
 const select=(field,label,key,value)=>'<select aria-label="'+label+'" id="'+field+'"><option value="">'+label+'</option>'+Array.from(new Set(gridItems.map(r=>r[key]).filter(Boolean))).map(x=>'<option'+(x===value?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'
 $('#main').innerHTML='<div class="studioHome">'+(home?homeHeader():'')+
 '<div class="catalogHead"><h2>'+icon('UsersRound',22)+'角色仓库 <span id="roleCount"></span></h2>'+
 (home?'<a class="allRoles" href="#warehouse">查看全部 '+icon('ArrowRight',15)+'</a>':'<div class="libraryActions">'+btn('importStudio','导入项目',icon('Upload',16)+'导入项目','secondary')+btn('new','新建角色',icon('Plus')+'新建角色','primary')+'</div>')+'</div>'+
 '<div class="catalogControls"><div class="scope">'+btn('group:all','全部','全部','')+btn('group:mine','我的角色','我的角色','')+btn('group:built','内置角色','内置角色','')+'</div>'+
 '<div class="searchTools">'+select('pathSelect','全部命途','path',pathFilter)+select('elementSelect','全部属性','element',elementFilter)+'<label>'+icon('Search',16)+'<input type="search" aria-label="搜索角色" placeholder="搜索角色" value="'+esc(searchRole)+'" id="searchStudio"></label></div></div>'+
 '<div id="roleGrid"></div><input hidden type="file" multiple accept="'+studioAccept()+'" id="homeImport"></div>'
 $('#searchStudio').oninput=e=>{searchRole=e.target.value;filterGrid()}
 $('#elementSelect').onchange=e=>{elementFilter=e.target.value;filterGrid()}
 $('#pathSelect').onchange=e=>{pathFilter=e.target.value;filterGrid()}
 $('#homeImport').onchange=importStudio
 filterGrid()
}
function importCardProject(doc){
 if(doc.format!=='littleica.project/1')throw Error('请导入 Littleica 项目')
 if(!doc.files||typeof doc.files!=='object'||Array.isArray(doc.files))throw Error('角色卡缺少项目文件')
 validProject(doc.files)
 function open(files){
   refreshLibrary()
   srIndex=addProject(files);srTab=0;goEditor()
 }
 if(!Object.hasOwn(doc,'shared'))return open(doc.files)
 const before=srVault.read()
 const plan=srUnbundleProject(doc,before,DATA.srLib)
 if(!plan.added.length&&!plan.changed.length){
   open(plan.files)
   toast('已关联 '+plan.reuse.length+' 个本地同版模块')
   return
 }
 const added=plan.added.map(item=>({...item,key:srVault.rev(),version:srVault.rev()}))
 const after=[...before,...added]
 const row=(label,list)=>list.length?'<p>'+label+'「'+esc(list.join('、'))+'」</p>':''
 modal('关联项目中的共享规则',row('将保存到规则与装备',added.map(x=>x.title))+
    row('将复用同版模块',plan.reuse)+row('以下模块存在版本差异，将使用你的本地版本',plan.changed)+
    '<p>已有模块会保留。主项目以草稿打开，仍需在编辑器中检查并保存。</p>',async()=>{
   try{
     await checkVault(after)
     srVault.commit(before,after)
     open(plan.files)
   }catch(e){toast(e.message)}
 },plan.changed.length?'使用本地版本并打开':'关联并打开')

}
async function importStudio(e){
 const list=Array.from(e.target.files);if(!list.length)return
 try{
   e.target.value=''
   if(list.some(f=>/[.](png|json)$/i.test(f.name))){
     if(list.length===1&&/[.]json$/i.test(list[0].name)&&list[0].size<=8000000){
       const doc=JSON.parse(await list[0].text())
       if(doc?.format==='littleica.collection/1'){importCollection(doc);return}
       if(doc?.format==='littleica.project/1'){importCardProject(doc);return}
     }
     if(list.length===1&&/[.]png$/i.test(list[0].name)&&typeof LittleicaPNG!=='undefined'){
       const card=await LittleicaPNG.read(list[0])
       if(card.format==='littleica.project/1'){importCardProject(card);return}
     }
     if(typeof localPacks==='undefined')throw Error('请在网页版中打开脚本包')
     localPacks.open(list);return
   }
   if(list.length>78||list.some(x=>x.size>800000)||new Set(list.map(x=>x.name)).size!==list.length)throw Error('请检查大小与文件名')
   const files=Object.fromEntries(await Promise.all(list.map(async f=>[f.name,await f.text()])))
   refreshLibrary();srIndex=addProject(files);srTab=0;goEditor()
 }catch(e){toast(e.message)}
}
function goEditor(){
 rememberProject()
 if(studioPage()!=='ide')location.hash='ide'
 else draw()
}
function gotoRole(i,id){
 if(!srProjects[i])return
 if(studioPage()==='ide')keepPosition()
 if(dlog.open)dlog.close()
 srIndex=i;srTab=id?roleTab(srProject(),id):0;goEditor()
}
function renderRoute(){
 const page=studioPage()
 if(previousPage==='ide'&&$('#src')){
   storeDraft();unmountEditor()
 }else if(previousPage)homeTop=window.scrollY
 draw()
 window.scrollTo(0,page==='ide'||page!==previousPage&&previousPage!=='ide'?0:homeTop)
 previousPage=page
}
function bootStudio(){
 if(incoming?.edit&&studioPage()!=='ide')history.replaceState(null,'','#ide')
 addEventListener('hashchange',renderRoute)
 addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!dlog.open)$('#skillText')?.classList.remove('shown')
 })
 document.addEventListener('click',e=>{
   const node=e.target.closest('[data-do]')
   if(!node)return
   const [op,value]=node.dataset.do.split(':')
   if(op==='openProject')gotoRole(+value,node.dataset.role)
   if(op==='group'){roleGroup=value;filterGrid()}
   if(op==='clearFilters'){searchRole=elementFilter=pathFilter='';roleGroup='all';drawHome()}
   if(op==='importStudio')$('#homeImport').click()
   if(op==='templates')modal('示例项目',srProjects.slice(0,showcaseCount).map((g,i)=>btn('openProject:'+i,g.name,icon('FileCode2',16)+esc(g.name)+icon('ChevronRight',16),'secondary srInstance')).join(''))
 })
 renderRoute()
}

function importCollection(doc){
 const items=srReadCollection(doc,DATA.srLib),before=srVault.read()
 const identical=(a,b)=>{
   const left=Object.values(a.files).sort(),right=Object.values(b.files).sort()
   return left.length===right.length&&left.every((s,i)=>s===right[i])
 }
 const nativeIds=new Set(DATA.roster.map(r=>String(r.id)))
 // Old, disabled versions can coexist with the enabled one. Do not
 // activate them while resolving the dependency graph for a new bundle.
 const local=before.flatMap(p=>ruleModules(p.files).map(m=>({p,m})))
 const names=new Set(local.filter(({p})=>srPublished(p)).map(({m})=>m.name))
 const gear=new Set(local.flatMap(({m})=>(m.gear||[]).map(d=>d.id)))
 const reuse=new Map(),added=[],changes=[],conflicts=[]
 const parts=items.map(p=>{
   validProject(p.files)
   const same=before.filter(t=>identical(p,t)&&srPublished(p)===srPublished(t))
   const existing=same.find(t=>!t.paused)||same[0]
   let issue=''
   if(existing){
     if(existing.paused)issue='本地版本已停用'
     else reuse.set(p,existing)
   }else{
     const taken=before.find(t=>t.ids.some(id=>p.ids.includes(id)))
     const clash=ruleModules(p.files).some(m=>(srPublished(p)&&names.has(m.name))||
       m.gear?.some(d=>gear.has(d.id)))
     if(taken||clash)issue='本地已有不同版本'
     else{
       added.push({...p,...tideExample(p.files),key:srVault.rev(),version:srVault.rev()})
       for(const id of p.ids)if(nativeIds.has(id))changes.push(id)
     }
   }
   if(issue)conflicts.push(p)
   const status=issue||(existing?'复用':p.ids.some(id=>nativeIds.has(id))?'替代内置定义':'新增')
   return '<div class="'+(issue?'warning':'')+'"><small>'+({role:'角色',equipment:'装备',library:'规则库'})[p.kind]+
     '</small><span>'+esc(p.title)+'</span><em>'+status+'</em></div>'
 })
 const after=[...before,...added]
 const review=conflicts.map(p=>libraryUpdateDraft(before,p)).filter(Boolean)
 const msg=conflicts.length?'存在冲突，未写入。请先检查对应的本地项目。':
   !added.length?'项目已全部存在，保留现有版本。':'新增 '+added.length+' 个项目，复用 '+reuse.size+' 个。'+
   (changes.length?'「'+changes.map(id=>DATA.roster.find(r=>String(r.id)===id)?.name||id).join('、')+'」将使用新脚本。停用相应项目后恢复内置定义。':'')+'现有实例不会随文件传递。'
 const apply=async()=>{
   try{
     await checkVault(after)
     srVault.commit(before,after)
     refreshLibrary()
     const first=added.find(p=>!srPublished(p))||added[0]
     gotoRole(srProjects.findIndex(g=>g.record?.key===first.key))
     toast('已导入 '+added.length+' 个项目')
   }catch(e){toast(e.message)}
 }
 modal('导入项目集','<p>'+esc(msg)+'</p><div id="incomingCollection" class="srCollect">'+parts.join('')+'</div>'+
   review.map((pair,i)=>btn('compareLibrary:'+i,'比较「'+pair.title+'」',icon('FileCode2',16)+'比较版本 · '+esc(pair.title),'secondary srPatchButton')).join('')+
   '<p>只接收 SRZ 与 SRE 源码。保存前会一起编译启用的项目，任一失败则整批取消。</p>',
   conflicts.length||!added.length?null:apply,'检查并导入 '+added.length+' 个项目')
 review.forEach((pair,i)=>dlog.querySelector('[data-do="compareLibrary:'+i+'"]').onclick=pair.show)
}

// A collection import never replaces a local project. An updated library with
// matching module identities can be reviewed one at a time in a normal draft.
function libraryUpdateDraft(before,incoming){
 if(!srPublished(incoming))return
 function identity(project){
   return JSON.stringify(Object.keys(project.files).sort().map(file=>{
     const m=srParse(file,project.files[file])
     return [file,m.kind,m.name,(m.gear||[]).map(g=>[g.k,g.id]).sort()]
   }))
 }
 const shape=identity(incoming)
 const candidates=before.filter(p=>!p.paused&&p.kind===incoming.kind&&
   Object.keys(incoming.files).every(f=>Object.hasOwn(p.files,f))&&identity(p)===shape)
 if(candidates.length!==1)return
 const old=candidates[0],changed=Object.keys(incoming.files).filter(f=>old.files[f]!==incoming.files[f])
 if(!changed.length)return
 const show=()=>{
   try{
     const users=srWorkspace(before,DATA.srLib).users(old.key)
     const hunks=changed.map((file,i)=>{
       const a=old.files[file].split('\n'),b=incoming.files[file].split('\n')
       let left=0,right=0
       while(left<a.length&&left<b.length&&a[left]===b[left])left++
       while(right<a.length-left&&right<b.length-left&&a[a.length-1-right]===b[b.length-1-right])right++
       const part=(arr,label)=>'<div><small>'+label+'</small><pre tabindex="0">'+
         esc(arr.slice(left,arr.length-right).join('\n')||'（空）')+'</pre></div>'
       return '<details class="srPatch"'+(i?'':' open')+'><summary>'+esc(file)+'　·　第 '+(left+1)+' 行起</summary>'+
         part(a,'本地已保存')+part(b,'文件中的版本')+'</details>'
     })
     dlog.close()
     modal('比较共享版本 · '+old.title,'<p>显示每份文件中首处到末处的差异。只将这个项目放入草稿，演算仍使用本地已保存版本。</p>'+
       (users.length?'<p>保存时一并检查「'+esc(users.map(p=>p.title).join('」「'))+'」。</p>':'')+hunks.join(''),()=>{
       try{
         const at=srProjects.findIndex(g=>g.record?.key===old.key),g=srProjects[at]
         if(!g||g.record.version!==old.version||JSON.stringify(srVault.read())!==JSON.stringify(before))
           throw Error('本地版本已变化，请重新导入并比较')
         if(modified(g)||localStorage.getItem(recordDraft(old))!=null)
           throw Error('已有未保存的草稿，请先处理草稿')
         if(studioPage()==='ide'){keepPosition();storeDraft()}
         srHistory.store(projectKey(g),'导入前 · '+old.title,old.files)
         g.draft={...incoming.files}
         srIndex=at;srTab=g.files.indexOf(changed[0])
         goEditor();storeDraft()
         toast(saved?'新版已作为草稿打开，保存后生效':'草稿暂未存入本机，请检查空间')
       }catch(e){toast(e.message)}
     },'打开为草稿')
   }catch(e){toast(e.message)}
 }
 return {show,title:old.title}
}
