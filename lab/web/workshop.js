// The home, full catalog and editor use the same project list. A route never
// embeds source code, and switching views keeps the editor's cursor positions.
const studioDefault=studioSite?'home':'ide'
const studioPage=()=>['home','warehouse','ide'].includes(location.hash.slice(1))?location.hash.slice(1):studioDefault
const recentKey='star-lab:recent:1'
const elemental={冰:['Snowflake','#83d8ff'],火:['Flame','#ff967f'],雷:['Zap','#d59aff'],风:['Wind','#72e9cd'],物理:['Swords','#cbcede'],量子:['Atom','#a8a1ff'],虚数:['Sparkle','#ffe28d']}
let searchRole='',roleGroup='all',pathFilter='',elementFilter='',homeTop=0,previousPage
const templateIndex=id=>Math.max(0,srProjects.findIndex((g,i)=>i!==0&&g.roleId===id))
const nativeRole=id=>DATA.roster.find(x=>x.id===id)
function studioNav(active){
 const nav=(id,label,glyph)=>'<a href="#'+id+'" class="studioNav"'+(active===id?' aria-current="page"':'')+'>'+icon(glyph,16)+label+'</a>'
 return '<a href="#home" class="studioBrand">'+icon('Orbit',28)+'星轨工坊</a><nav aria-label="工坊导航">'+nav('home','首页','Layers3')+nav('warehouse','角色仓库','UsersRound')+nav('ide','IDE','CodeXml')+'</nav>'
}
function projectInfo(i){
 const g=srProjects[i]
 if(!g)return null
 const files=g.draft||srDrafts
 const asts=[]
 for(const f of g.files)try{const m=srParse(f,files[f]);if(m.kind==='role')asts.push(m)}catch{}
 const m=asts.find(m=>m.parent)||asts[0],id=g.record?.ids[0]||m?.key||g.roleId
 const props=Object.fromEntries(asts.reverse().flatMap(a=>a.members.filter(d=>d.k==='prop').map(d=>[d.name,d.value])))
 const orig=nativeRole(id),file=m?.file||g.files[0]
 return {i,id,file,files:g.files,name:props.name||orig?.name||g.record?.title||m?.name||file.replace(/\.sr[ez]$/i,''),element:props.element||orig?.element||'',path:props.path||orig?.path||'',saved:!!g.record,custom:i>=defaultGroupCount,dirty:g.record?modified(g):g.files.some(f=>files[f]!==originals[f]&&f!=='战斗.srz'&&f!=='Combat.sre')}
}
function projectKey(g){return g.record?'r:'+g.record.key:'f:'+g.files[0]}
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
function catalogEntries(){
 const items=new Map()
 for(const r of DATA.roster){
   const i=templateIndex(r.id)
   items.set(r.id,{...r,i,custom:false})
 }
 const extras=[]
 for(const [i,g] of srProjects.entries()){
   if(i===0&&srDrafts[g.files[0]]===originals[g.files[0]])continue
   if(i<defaultGroupCount&&g.files.every(k=>srDrafts[k]===originals[k]||k==='战斗.srz'||k==='Combat.sre'))continue
   const x=projectInfo(i)
   if(x.saved){
     for(const id of g.record.ids){
       const base=items.get(id)||nativeRole(id)
       items.set(id,id===x.id?x:{...base,i,id,name:base?.name||id,custom:true,saved:true,dirty:x.dirty})
     }
   }else if(!x.id||!items.has(x.id)||x.dirty){
     if(!extras.some(p=>p.file===x.file&&p.id===x.id))extras.push({...x,custom:true,dirty:true})
   }
 }
 // Definitions are indexed by role ID, independently of any simulator builds.
 // Divergent drafts remain available in the project selector.
 for(const x of extras){
   const key=x.id||'draft:'+x.i
   if(!items.get(key)?.saved)items.set(key,x)
 }
 const weight=x=>x.custom?1e6+x.i:x.id==='1401'?2e5:x.id==='8008'?1400:Number(x.id)
 return [...items.values()].sort((a,b)=>weight(b)-weight(a))
}
function themeFor(r){
 return '--tone:'+(elemental[r.element]?.[1]||'#bdabff')+';--hue:'+({1401:'#b294f4',1515:'#aeb2ff',1514:'#ec6b74',1513:'#ffbe7f',1511:'#ff8592',1510:'#f47650',1409:'#f69ebb'}[r.id]||elemental[r.element]?.[1]||'#ad91f9')
}
function studioArt(r,large=false){
 const art=Object.hasOwn(DATA.art,r.id)&&DATA.art[r.id]
 return art?'<img draggable="false" alt="" '+(large?'fetchpriority="high"':'loading="lazy"')+' src="'+art+'">':'<span class="drawAvatar">'+icon('Orbit',large?144:58)+'</span>'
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
 '<aside class="quickStarts">'+row('new','FilePlus2','新建角色','从入门模板开始创作')+row('importStudio','Upload','导入项目','打开本地 SRZ / SRE 文件')+row('templates','Layers3','示例项目','查看奇缘、命途与角色写法')+'</aside></section>'
}
function roleCard(r){
 const badge=r.dirty?'草稿':r.saved?'已保存':''
 return '<button class="roleTile" style="'+themeFor(r)+'" data-role="'+esc(r.id||'')+'" data-do="openProject:'+r.i+'" title="编辑 '+esc(r.name)+'" aria-label="编辑 '+esc(r.name)+' · '+esc(r.path)+'">'+
 '<span class="tileArt">'+studioArt(r)+'</span><span class="tileElement" title="'+esc(r.element)+'">'+elementGlyph(r)+'</span>'+
 (badge?'<span class="tileBadge">'+badge+'</span>':'')+'<span class="tileText"><b>'+esc(r.name)+'</b><small>'+esc([r.path,r.element].filter(Boolean).join(' · ')||'角色草稿')+'</small></span><span class="tileEdit">'+icon('Pencil',15)+'</span></button>'
}
let gridItems=[]
function filterGrid(){
 const word=searchRole.trim().toLowerCase()
 const matches=gridItems.filter(r=>[r.name,r.path,r.id,r.element,r.file].join(' ').toLowerCase().includes(word)&&
   (!elementFilter||elementFilter===r.element)&&(!pathFilter||pathFilter===r.path)&&
   (roleGroup==='all'||(roleGroup==='mine'?r.custom:!r.custom)))
 $('#roleCount').textContent=matches.length
 for(const b of $$('[data-do^="group:"]'))b.setAttribute('aria-pressed',b.dataset.do==='group:'+roleGroup)
 $('#roleGrid').innerHTML=matches.map(roleCard).join('')||'<div class="noRoles">'+icon('FolderOpen',32)+'<b>'+(roleGroup==='mine'&&!gridItems.some(r=>r.custom)?'还没有自己的角色':'没有找到匹配的角色')+'</b>'+btn('clearFilters','查看全部','查看全部','link')+btn('new','新建角色','新建角色','secondary')+'</div>'
}
function drawHome(){
 const home=studioPage()==='home'
 document.body.className='studio lobby'
 document.title=(home?'星轨工坊':'角色仓库 · 星轨工坊')+' · Littleica'
 $('#studioHead').innerHTML=studioNav(home?'home':'warehouse')+'<div class="headTools">'+btn('back','打开星轨演算',icon('Activity',17)+'星轨演算'+icon('ExternalLink',14),'secondary simJump')+'</div>'
 gridItems=catalogEntries()
 const select=(field,label,key,value)=>'<select aria-label="'+label+'" id="'+field+'"><option value="">'+label+'</option>'+Array.from(new Set(gridItems.map(r=>r[key]).filter(Boolean))).map(x=>'<option'+(x===value?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'
 $('#main').innerHTML='<div class="studioHome">'+(home?homeHeader():'')+
 '<div class="catalogHead"><h2>'+icon('UsersRound',22)+'角色仓库 <span id="roleCount"></span></h2>'+
 (home?'<a class="allRoles" href="#warehouse">查看全部 '+icon('ArrowRight',15)+'</a>':'<div class="libraryActions">'+btn('importStudio','导入项目',icon('Upload',16)+'导入项目','secondary')+btn('new','新建角色',icon('Plus')+'新建角色','primary')+'</div>')+'</div>'+
 '<div class="catalogControls"><div class="scope">'+btn('group:all','全部','全部','')+btn('group:mine','我的角色','我的角色','')+btn('group:built','内置角色','内置角色','')+'</div>'+
 '<div class="searchTools">'+select('pathSelect','全部命途','path',pathFilter)+select('elementSelect','全部属性','element',elementFilter)+'<label>'+icon('Search',16)+'<input type="search" aria-label="搜索角色" placeholder="搜索角色" value="'+esc(searchRole)+'" id="searchStudio"></label></div></div>'+
 '<div id="roleGrid"></div><input hidden type="file" multiple accept=".srz,.sre,.png,.json" id="homeImport"></div>'
 $('#searchStudio').oninput=e=>{searchRole=e.target.value;filterGrid()}
 $('#elementSelect').onchange=e=>{elementFilter=e.target.value;filterGrid()}
 $('#pathSelect').onchange=e=>{pathFilter=e.target.value;filterGrid()}
 $('#homeImport').onchange=importStudio
 filterGrid()
}
function importCardProject(doc){
 if(!doc.files||typeof doc.files!=='object'||Array.isArray(doc.files))throw Error('角色卡缺少项目文件')
 refreshLibrary()
 srIndex=addProject(doc.files);srTab=0;goEditor()
}
async function importStudio(e){
 const list=Array.from(e.target.files);if(!list.length)return
 try{
   e.target.value=''
   if(list.some(f=>/[.](png|json)$/i.test(f.name))){
     if(list.length===1&&/[.]png$/i.test(list[0].name)){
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
function gotoRole(i){
 if(!srProjects[i])return
 if(dlog.open)dlog.close()
 srIndex=i;srTab=0;goEditor()
}
function renderRoute(){
 const page=studioPage()
 if(previousPage==='ide'&&$('#src')){
   keepPosition();storeDraft();worker?.terminate();worker=null;clearTimeout(pending);revision++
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
   if(op==='openProject')gotoRole(+value)
   if(op==='group'){roleGroup=value;filterGrid()}
   if(op==='clearFilters'){searchRole=elementFilter=pathFilter='';roleGroup='all';drawHome()}
   if(op==='importStudio')$('#homeImport').click()
   if(op==='templates')modal('示例项目',srProjects.slice(0,6).map((g,i)=>btn('openProject:'+i,g.name,icon('FileCode2',16)+esc(g.name)+icon('ChevronRight',16),'secondary srInstance')).join(''))
 })
 renderRoute()
}
