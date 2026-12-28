// The workshop stores declarations, never party builds. A library can be
// used by many independently saved definitions. Editing a draft is local.
let ruleReading={}
const ruleView={tab:'mine',q:'',path:'',active:null,rank:1}
const ruleKinds={mine:['我的模块','FolderOpen'],cones:['光锥','Layers3'],sets:['遗器','Box'],base:['内置规则','Braces']}
function isRuleProject(g){
 if(g.native)return false
 if(g.record)return srPublished(g.record)
 if(g.initial)return false
 return g.files.every(file=>{
   try{return srParse(file,g.draft[file]).kind!=='role'}catch{return false}
 })
}
function ruleModules(files){
 return Object.entries(files).map(([file,text])=>{
   try{return srParse(file,text)}catch{return null}
 }).filter(Boolean)
}
function ruleExports(m){
 return m.members.flatMap(d=>d.k==='battle'?d.members.filter(x=>x.k==='routine'||x.k==='system'):[d])
   .filter(x=>x.name)
}
function ruleAssets(){
 const records=srVault.read(),published=records.filter(srPublished)
 const used=srWorkspace(records,DATA.srLib),assets={mine:[],cones:[],sets:[],base:[]}
 const catalog=(gear,owner)=>{
   for(const [id,cone] of Object.entries(gear.cones)){
     assets.cones.push({id,kind:'cones',label:cone.path,name:cone.name,cone,owner,search:cone.text})
   }
   for(const [id,set] of Object.entries(gear.sets)){
     assets.sets.push({id,kind:'sets',label:set.inner?'位面饰品':'隧洞遗器',name:set.name,owner,set,search:set.help})
   }
 }
 const paths=published.filter(p=>!p.paused).flatMap(p=>ruleModules(p.files)).filter(m=>m.kind==='path')
 const sharedPaths=[...paths,...ruleModules(DATA.srLib).filter(m=>m.kind==='path')]
 for(const [i,g] of srProjects.entries()){
   const saved=g.record
   if(!isRuleProject(g)){
     // A private library inside a character project can declare equipment
     // without publishing its functions as shared modules.
     if(saved&&!saved.paused){
       const local=ruleModules(saved.files)
       if(local.some(m=>m.gear?.length))catalog(srGearDeclarations(local.concat(sharedPaths)),i)
     }
     continue
   }
   const modules=ruleModules(g.draft)
   const declared=modules.flatMap(m=>m.gear||[])
   const kind=declared.length?'装备':modules.some(m=>m.kind==='path')?'命途':'规则库'
   let users=[],deps=[],issue=''
   if(saved&&!saved.paused)try{
     users=used.users(saved.key)
     deps=used.resolve(saved)
     const data=srGearDeclarations(ruleModules(saved.files).concat(sharedPaths))
     catalog(data,i)
   }catch(e){issue=e.message}
   const label=!saved?'草稿':saved.paused?'停用':modified(g)?'有修改':kind
   const name=saved?.title||declared[0]?.name||modules[0]?.name||g.name
   assets.mine.push({kind:'mine',id:projectKey(g),name,owner:i,g,label,issue,users,deps,modules,
     search:modules.map(m=>m.name+' '+ruleExports(m).map(x=>x.name).join(' ')).join(' ')})
 }
 const {cones,relics,help}=DATA.srGear
 const sets=Object.fromEntries(Object.entries(relics).map(([id,name])=>[id,{name,inner:Number(id)>=300,help:help[id]}]))
 catalog({cones,sets},null)
 for(const m of ruleModules(DATA.srLib)){
   const tools=ruleExports(m)
   assets.base.push({kind:'base',id:m.file,name:m.name,label:m.kind==='path'?'命途':tools.length+' 项',modules:[m],search:tools.map(x=>x.name).join(' ')})
 }
 return {assets,paths,used}
}
function ruleBadge(entry,size=19){
 const {kind,id}=entry
 const src=entry.cone?DATA.coneArt?.[id]:entry.set?DATA.relicArt?.[id+(entry.set.inner?'5':'1')]:null
 if(src)return '<span class="rulePic '+(entry.cone?'conePic':'')+'"><img alt="" loading="lazy" src="'+esc(src)+'"></span>'
 return '<span class="ruleGlyph rg-'+kind+'">'+icon(ruleKinds[kind][1],size)+'</span>'
}
function ruleRelation(title,list){
 if(!list.length)return ''
 return '<section class="ruleRelation"><h3>'+esc(title)+'<small>'+list.length+'</small></h3>'+list.map(p=>{
   const i=srProjects.findIndex(g=>g.record?.key===p.key)
   return btn('openProject:'+i,'打开 '+p.title,icon(srPublished(p)?'Braces':'UserRound',15)+'<span>'+esc(p.title)+'</span>'+icon('ChevronRight',14),'relationRow')
 }).join('')+'</section>'
}

function describeGear(entry,rank){
 if(entry.cone){
   const item=entry.cone
   return '<div class="ruleNumbers">'+item.white.map((v,i)=>'<div><small>'+['生命值','攻击力','防御力'][i]+'</small><b>'+n(v,2)+'</b></div>').join('')+'</div>'+
    '<div class="ruleRanks"><span>叠影</span>'+item.params.map((_,i)=>'<button type="button" aria-pressed="'+(rank===i+1)+'" data-rule-rank="'+(i+1)+'">'+(i+1)+'</button>').join('')+'</div>'+
    '<p class="ruleText">'+esc(srGearText(item,rank))+'</p>'
 }
 const text=entry.set.help||''
 return '<p class="ruleText">'+esc(text).replace(/([24])件/g,'<b>$1 件</b>').replace(/(.{1})(<b>4 件)/,'$1<br><br>$2')+'</p>'
}
function ruleDetail(x){
 const {rank}=ruleView
 const head='<header>'+ruleBadge(x,25)+'<div><small>'+esc(x.label)+((x.set||x.cone)?'　/　#'+esc(x.id):'')+'</small><h2>'+esc(x.name)+'</h2></div></header>'
 const foot=[]
 if(Number.isInteger(x.owner)){
   foot.push(btn('openProject:'+x.owner,'打开源码',icon('CodeXml',16)+'打开源码','primary'))
 }
 if(x.kind==='base')foot.push(btn('ruleSource','查看内置规则',icon('FileCode2',16)+'阅读源码','primary'))
 if(x.g?.record){
   foot.push(btn('ruleRemove','移除项目',icon('Eraser',16)+'移除','link ruleRemove'))
 }
 let body=''
 if(x.set||x.cone){
   body=describeGear(x,rank)
   if(x.owner==null){
     const matches=Object.entries(DATA.srLib).filter(([,src])=>src.includes('"'+x.id+'"')||src.includes('/'+x.id+'"'))
     if(matches.length)body+='<section class="ruleRelation"><h3>相关规则</h3>'+matches.map(([file])=>
       btn('ruleFile:'+encodeURIComponent(file),'查看 '+file,icon('FileCode2',15)+'<span>'+esc(file)+'</span>'+icon('ChevronRight',14),'relationRow')).join('')+'</section>'
   }
 }else{
   if(x.issue)body+='<p class="checkNotice warning">'+esc(x.issue)+'</p>'
   if(x.kind==='mine'&&x.g?.record&&!x.g.record.paused){
     const code=x.modules.filter(m=>m.kind!=='role').map(m=>'use '+m.name).join('\n')
     if(code)body+='<div class="ruleImport"><code>'+esc(code)+'</code>'+btn('ruleCopy','复制引用语句',icon('Copy',15))+'</div>'
     body+=ruleRelation('使用此模块',x.users)
     body+=ruleRelation('依赖',Array.from(new Set(x.deps.map(d=>d.project))))
   }
   for(const m of x.modules){
     const names=[...ruleExports(m),...m.gear||[]]
     body+='<section class="ruleRelation"><h3>'+esc(m.file)+'<small>'+names.length+'</small></h3>'+
       '<div class="ruleTokens">'+names.map(d=>'<span>'+esc(d.name)+'</span>').join('')+'</div></section>'
   }
 }
 return head+(foot.length?'<div class="ruleFoot">'+foot.join('')+'</div>':'')+body
}
function ruleSource(file,id){
 const src=DATA.srLib[file]
 if(typeof src!=='string')return
 const lines=src.split('\n')
 modal('内置源码 · '+file,'<div class="ruleSource">'+lines.map((s,i)=>{
   const highlight=id&&(s.includes('"'+id+'"')||s.includes('/'+id+'"'))
   return '<div'+(highlight?' class="here"':'')+'><i>'+(i+1)+'</i><code>'+esc(s)+'</code></div>'
 }).join('')+'</div>')
 dlog.querySelector('.here')?.scrollIntoView({block:'center'})
}

function drawRules(){
 document.body.className='studio lobby rulePage'
 document.title='规则与装备 · 星轨工坊'
 $('#studioHead').innerHTML=studioNav('rules')+'<div class="headTools">'+btn('back','打开星轨演算',icon('Activity',17)+'星轨演算'+icon('ExternalLink',14),'secondary simJump')+'</div>'
 let assets
 try{assets=ruleAssets().assets}catch(e){
   $('#main').innerHTML='<div class="studioHome"><p class="checkNotice warning">'+esc(e.message)+'</p><a href="#ide">去 IDE 检查项目</a></div>'
   return
 }
 const v=ruleView
 const count=assets.mine.filter(r=>r.g.record&&!r.g.record.paused).length
 $('#main').innerHTML='<div class="studioHome ruleHome"><div class="ruleHeading"><div><small>星轨工坊　 /　 '+count+' 个共享项目已启用</small><h1>规则与装备</h1></div>'+
   '<div class="libraryActions">'+btn('importStudio','导入项目',icon('Upload',16)+'导入','secondary')+
   btn('ruleNew','新建模块',icon('Plus',16)+'新建模块','primary')+'</div></div>'+
   '<nav class="ruleTabs" aria-label="分类">'+Object.entries(ruleKinds).map(([k,[name,glyph]])=>
      '<button type="button" data-kind="'+k+'" aria-pressed="'+(v.tab===k)+'">'+icon(glyph,16)+name+' <small>'+assets[k].length+'</small></button>').join('')+
   '</nav><div id="ruleBody"></div><input hidden id="homeImport" type="file" multiple accept="'+studioAccept()+'"></div>'
 $('#homeImport').onchange=importStudio
 $('#main').querySelectorAll('.ruleTabs button').forEach(b=>b.onclick=()=>{
   Object.assign(v,{tab:b.dataset.kind,q:'',path:'',active:null,rank:1})
   drawRules()
 })
 const body=$('#ruleBody'),items=assets[v.tab],my=v.tab==='mine'
 const sample=large=>'<section class="ruleSample '+(large?'large':'')+'"><div><small>'+icon('Waves',17)+' 联动示例</small>'+
   '<h2>潮汐</h2><p>两名角色与一张光锥共用潮位。攒满 6 点，触发一次潮涌。</p>'+
   btn('tideDemo','打开潮汐示例',icon('Layers3',16)+'打开示例'+icon('ArrowRight',15),'secondary')+
   (assets.mine.some(x=>x.g.record?.example==='tide:Tides.sre')?btn('demoTrial','选择示例光锥叠影并前往演算',icon('Play',15)+'试算示例','link demoTrial'):'')+'</div>'+
   (large?'<div class="flowSketch" aria-label="角色和光锥 → 潮汐 → 潮涌"><div><span>守灯人</span><span>摆渡人</span><span>潮痕 · 光锥</span></div><b>'+icon('Waves',30)+'潮汐</b><strong>'+icon('Sparkles',22)+'潮涌</strong></div>':'')+'</section>'
 if(my&&!items.length){
   body.innerHTML=sample(true)+'<h3 class="ruleNewTitle">开始创作</h3><div class="newRuleGrid">'+[
     ['library','Braces','规则库','共享函数、资源与伤害公式'],['path','Orbit','命途','定义专属资源与行动时机'],['cone','Layers3','光锥','白值、叠影与触发条件'],['outer','Box','遗器','二件套、四件套与位面饰品']
   ].map(([id,glyph,name,desc])=>btn('newModule:'+id,'新建'+name,icon(glyph,23)+'<b>'+name+'</b><small>'+desc+'</small>'+icon('Plus',16),'ruleStart')).join('')+'</div>'
   return
 }
 const filter=['cones','sets'].includes(v.tab)
 const paths=[...new Set(items.map(x=>x.label))]
 body.innerHTML='<div class="ruleColumns"><section class="ruleBrowse"><div class="ruleFilters">'+
    '<label>'+icon('Search',17)+'<input type="search" aria-label="搜索'+ruleKinds[v.tab][0]+'" placeholder="搜索名称、编号或效果" value="'+esc(v.q)+'"></label>'+
    (filter?'<select aria-label="筛选" id="rulePath"><option value="">全部'+(v.tab==='cones'?'命途':'部位')+'</option>'+paths.map(x=>'<option'+(x===v.path?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>':'')+
    '</div><div id="ruleList"></div></section><aside><div id="ruleDetail"></div>'+(my?sample(false):'')+'</aside></div>'

 function detail(x){
   v.active=x?.id??null
   const panel=$('#ruleDetail')
   panel.hidden=!x
   if(!x){panel.innerHTML='';return}
   panel.innerHTML=ruleDetail(x)
   panel.querySelectorAll('[data-rule-rank]').forEach(b=>b.onclick=()=>{v.rank=Number(b.dataset.ruleRank);detail(x)})
   const copy=panel.querySelector('[data-do=ruleCopy]')
   if(copy)copy.onclick=()=>navigator.clipboard.writeText(panel.querySelector('code').textContent).then(()=>toast('已复制引用语句')).catch(()=>toast('请选中代码复制'))
   const del=panel.querySelector('[data-do=ruleRemove]')
   if(del)del.onclick=()=>removeRule(x)
   const file=panel.querySelector('[data-do=ruleSource]')
   if(file)file.onclick=()=>ruleSource(x.id)
   panel.querySelectorAll('[data-do^="ruleFile:"]').forEach(row=>row.onclick=()=>ruleSource(decodeURIComponent(row.dataset.do.slice(9)),x.id))
   for(const r of $$('#ruleList button'))r.setAttribute('aria-pressed',String(r.dataset.item===x.id))
 }
 function search(){
   const q=v.q.trim().toLowerCase()
   const group=items.filter(x=>(!v.path||v.path===x.label)&&[x.name,x.id,x.label,x.search].join(' ').toLowerCase().includes(q))
   const grid=$('#ruleList')
   grid.innerHTML=group.map(x=>{
     const tag=Number.isInteger(x.owner)&&!x.g?'自定义 ':''
     const hint=my?(x.g.record?x.users.length+' 个项目引用':'仅本机草稿'):x.kind==='base'?x.id:'#'+x.id
     return '<button type="button" data-item="'+esc(x.id)+'">'+ruleBadge(x)+'<span><b>'+esc(x.name)+'</b><small>'+esc(hint)+'</small></span><em>'+esc(tag+x.label)+'</em>'+icon('ChevronRight',15)+'</button>'
   }).join('')||'<p class="ruleEmpty">没有匹配的条目</p>'
   grid.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
     v.rank=1;detail(group[i])
     if(window.innerWidth<=760)$('#ruleDetail').scrollIntoView({block:'nearest'})
   })
   detail(group.find(x=>x.id===v.active)||group[0])
 }
 $('.ruleFilters input').oninput=e=>{v.q=e.target.value;search()}
 if(filter)$('#rulePath').onchange=e=>{v.path=e.target.value;search()}
 search()
}
function removeRule(x){
 const record=x.g.record
 if(x.users.length)return modal('模块仍在使用','<p>请先在引用它的项目中移除引用。</p>'+ruleRelation('受影响的项目',x.users))
 modal('移除「'+record.title+'」','<p>将移除本机保存的模块与它的草稿。已导出的文件不受影响。依赖这些装备的配装可能无法加载。</p>',async()=>{
   try{
     const before=srVault.read()
     const old=before.find(p=>p.key===record.key)
     if(!old||old.version!==record.version)throw Error('项目已在另一页面更新')
     const next=before.filter(p=>p!==old)
     await checkVault(next)
     srVault.commit(before,next)
     localStorage.removeItem(recordDraft(old))
     if(srProject().record?.key===old.key){srIndex=1;srTab=0}
     refreshLibrary();drawRules();toast('已移除本机模块')
   }catch(e){toast(e.message)}
 },'确认移除')
}

function ruleTemplate(kind,name,id,path){
 if(kind==='library')return 'library '+name+' {\n  // 多个战斗规则可共同调用这个函数。\n  battle {\n    fn amplify(value, stacks) {\n      return value * (1 + stacks * 10%)\n    }\n  }\n}\n'
 if(kind==='path')return 'path '+name+' {\n  // 使用相同命途的成员共用一份资源。\n  resource 共鸣 cap 10 start 0\n}\n'
 const quoted=JSON.stringify(name)
 if(kind==='cone')return 'use '+(path.module||'Battle')+'\n\nlibrary '+name+' {\n'+
   '  lightcone "'+id+'" '+quoted+' {\n    path '+JSON.stringify(path.name)+'\n'+
   '    baseStats {hp: 1000, atk: 500, def: 400}\n    description "装备者攻击力提高#1[i]%。"\n'+
   '    panel {atkPct: rankParam 1}\n'+
   [10,12.5,15,17.5,20].map((x,i)=>'    rank '+(i+1)+' {'+x+'%}').join('\n')+'\n  }\n}\n'
 const outer=kind==='outer'
 return 'library '+name+' {\n  relicSet "'+id+'" '+quoted+' {\n    slot '+kind+'\n    panel 2 {atkPct: 12%}\n    description "2件 攻击力提高12%。'+
   (outer?'4件 施放终结技后暴击率提高10%，持续2回合。':'')+'"\n  }\n'+
   (outer?'  battle {\n    system "relic/'+id+'/ultimate" {\n      equipped: ["'+id+'"], events: ["ultimate"],\n      on: fn(b, event, x) {\n        if x.unit.gear.outer == "'+id+'" { b.buff(x.unit, '+quoted+', 2, {cr: 10}) }\n      }\n    }\n  }\n':'')+'}\n'
}
function newModule(kind='library'){
 const labels={library:'规则库',path:'命途',cone:'光锥',outer:'隧洞遗器',inner:'位面饰品'}
 const all=srVault.read()
 const known=[...ruleModules(DATA.srLib),...all.filter(srPublished).flatMap(r=>ruleModules(r.files))]
 const taken=new Set(all.flatMap(r=>ruleModules(r.files).flatMap(m=>(m.gear||[]).map(z=>z.id))))
 const options=[...new Set(['智识',...DATA.roster.map(r=>r.path),...known.filter(m=>m.kind==='path').map(m=>m.name)])]
 modal('新建模块','<div class="newRuleForm"><label>类型<select id="ruleKind">'+Object.entries(labels).map(([key,label])=>'<option value="'+key+'"'+(key===kind?' selected':'')+'>'+label+'</option>').join('')+'</select></label>'+
   '<label>语言<select id="ruleLanguage"><option value="srz">SRZ · 中文</option><option value="sre">SRE · English</option></select></label>'+
   '<label class="full">模块名<input id="ruleTitle" maxlength="60" autocomplete="off" placeholder="例如　星海余韵"></label>'+
   '<label id="ruleIdRow">装备编号<input id="ruleId" inputmode="numeric"></label>'+
   '<label id="rulePathRow">命途<select id="ruleSelectPath">'+options.map(name=>'<option>'+esc(name)+'</option>').join('')+'</select></label></div>'+
   '<p id="ruleHelp"></p><p id="ruleError" class="warning"></p>',()=>{},'创建并编辑')
 const type=$('#ruleKind'),title=$('#ruleTitle'),id=$('#ruleId'),error=$('#ruleError'),ok=dlog.querySelector('[data-do=confirm]')

 const validate=()=>{
   const name=title.value.trim()
   ok.disabled=true
   if(!name){error.textContent='';return}
   try{
     if(!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name))throw Error('模块名请使用汉字、字母、数字或下划线，首字不能为数字。')
     if(known.some(m=>m.name===name))throw Error('该模块名已经使用。')
     const p=$('#ruleSelectPath').value
     if(!$('#ruleIdRow').hidden&&taken.has(id.value))throw Error('装备编号已使用。')
     let code=ruleTemplate(type.value,name,id.value,{name:p,module:known.find(m=>m.kind==='path'&&m.name===p)?.name})
     const lang=$('#ruleLanguage').value
     if(lang==='srz')code=srDialect(name+'.sre',code,'srz')
     const file=name+'.'+lang
     srGearDeclarations([srParse(file,code),...known.filter(m=>m.kind==='path')])
     error.textContent='';ok.disabled=false
     return {[file]:code}
   }catch(e){error.textContent=e.message}
 }
 type.onchange=()=>{
   const start=({cone:90000,inner:800,outer:200})[type.value]
   let n=start
   while(taken.has(String(n)))n++
   id.value=n?String(n):''
   $('#ruleIdRow').hidden=!start
   $('#rulePathRow').hidden=type.value!=='cone'
   $('#ruleHelp').textContent=start?'保存后即可在演算的实例仓库中选用。装备名可在源码里另行修改。':'保存到本机后，在角色或装备源码顶部用「引用 模块名」调用。'
   validate()
 }
 ok.onclick=()=>{
   const files=validate()
   if(!files)return
   dlog.close()
   if($('#src')){keepPosition();storeDraft()}
   srIndex=addProject(files);srTab=0;goEditor()
 }
 title.oninput=id.oninput=$('#ruleSelectPath').onchange=$('#ruleLanguage').onchange=validate
 title.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()}
 type.onchange();title.focus()
}
// A complete worked example with separate records. No user builds, automatic
// loadout assumptions or simulator settings are written to the save.
function tideExample(files){
 const names=Object.keys(files),file=names[0]
 return names.length===1&&['Surge.sre','潮汐.srz','Tides.sre','航标.srz','Beacon.sre','摆渡人.srz'].includes(file)&&
   files[file]===DATA.srExamples[file]?{example:'tide:'+file}:{}
}
function openTideDemo(){
 const plan=[
   ['Surge.sre','library','Surge'],['潮汐.srz','library','潮汐'],['Tides.sre','library','Tides'],
   ['航标.srz','equipment','航标'],['Beacon.sre','role','守灯人','tide-beacon'],['摆渡人.srz','role','摆渡人','tide-ferry']]
 const installed=srProjects.findIndex(g=>g.record?.example==='tide:Tides.sre')
 const current=srVault.read()
 if(installed>=0&&plan.every(([file])=>current.some(p=>p.example==='tide:'+file)))return gotoRole(installed)
 if(current.some(p=>p.example?.startsWith('tide:')||p.ids.some(id=>['tide-beacon','tide-ferry'].includes(id)))){
   // A single role card may have brought in just part of the sample.
   return importCollection({format:'littleica.collection/1',projects:plan.map(([file])=>({files:{[file]:DATA.srExamples[file]}}))})
 }
 modal('潮汐 · 共享规则示例','<p>将添加 6 个独立项目。两名角色和光锥引用同一片潮汐，潮涌伤害由 Surge 定义。</p>'+
    '<div class="ruleImport"><code>守灯人 3 ＋ 潮痕 1 ＋ 摆渡人 2 = 一次满潮</code></div>'+
    '<p>保存后，给守灯人装备叠影 1 的「潮痕」，与摆渡人一同出战即可验证。现有项目和出战配置都会保留。</p>',async()=>{
    try{
      const before=srVault.read()
      const added=plan.map(([file,kind,title,id])=>{
        const files={[file]:DATA.srExamples[file]}
        validProject(files)
        return {key:srVault.rev(),version:srVault.rev(),title,kind,ids:id?[id]:[],paths:file==='潮汐.srz'?['潮汐']:[],example:'tide:'+file,files}
      })
      if(before.some(p=>p.example?.startsWith('tide:')||p.ids.some(id=>added.some(d=>d.ids.includes(id)))))throw Error('示例或同名角色已存在，请在我的模块中查看。')
      const after=[...before,...added]
      await checkVault(after)
      srVault.commit(before,after)
      refreshLibrary()
      gotoRole(srProjects.findIndex(g=>g.record?.key===added[2].key))
      toast('已创建 6 个潮汐示例项目')
    }catch(e){toast(e.message)}
 },'保存示例并查看')
}

function tryTide(){
 const records=srVault.read().filter(p=>!p.paused)
 if(!['tide-beacon','tide-ferry'].every(id=>records.some(x=>x.ids.includes(id))))
   return toast('需要先启用守灯人和摆渡人')
 const dirty=srProjects.some(g=>g.record?.example?.startsWith('tide:')&&modified(g))
 modal('试算潮汐示例','<p>守灯人和摆渡人依次普攻，同一目标，观察前 115 行动值。使用上次保存的规则，期望暴击。不会修改仓库中的实例。</p>'+
   (dirty?'<p class="warning">当前有未保存的示例修改，本次不会生效。</p>':'')+
   '<label class="field">守灯人 · 光锥<select id="tideRank"><option value="1">潮痕 · 叠影 1</option><option value="5">潮痕 · 叠影 5</option><option value="0">不装备光锥</option></select></label>'+
   '<p>按初始规则，叠一由摆渡人触发「满潮」，叠五则是守灯人。不装备时两人共攒到 5 点潮位。</p>',()=>{
     const rank=Number($('#tideRank').value)
     if(studioPage()==='ide'){keepPosition();storeDraft()}
     srVault.send('battle',{trial:{stage:'单目标训练',team:[{id:'tide-beacon',gear:{cone:rank?'91071':'',super:rank||1}},'tide-ferry'],seed:'tide',limit:115,globalSkills:{},meanCrit:true}})
   },'在演算中运行')
}
function moduleStrip(g){
 const list=srVault.read().filter(p=>!p.paused&&p.key!==g.record?.key&&srPublished(p))
 return '<div class="moduleStrip">'+btn('useLibrary','引用共享模块',icon('Orbit',15)+'引用模块'+(list.length?' <small>'+list.length+'</small>':'')+icon('Plus',14),'modulePicker')+
    (g.record?.example?.startsWith('tide:')?btn('demoTrial','使用已保存的潮汐规则试算',icon('Play',14)+'试算潮汐示例'+icon('ArrowRight',14),'modulePicker demoTrial'):'')+'</div>'
}
function ruleIndex(){
 const files=projectFiles()
 try{
   const names=new Set(ruleModules(files).map(m=>m.name))
   const space=srWorkspace(srVault.read().filter(r=>r.key!==srProject().record?.key),DATA.srLib)
   return srSnapshotFiles([...space.providers.values()].filter(r=>!names.has(r.m.name)),
     [...Object.keys(DATA.srLib),...Object.keys(files)])
 }catch{return {files:{},origins:{}}}
}
function goModule(key,file,line=1,col=1){
 const i=srProjects.findIndex(g=>g.record?.key===key)
 if(i<0)return toast('模块已更新，请重新打开')
 keepPosition();storeDraft()
 srIndex=i;srTab=Math.max(0,srProject().files.indexOf(file));rememberProject()
 draw();jump(line,col,srName())
}
function selectRule(){
 const g=srProject(),file=srName(),files=projectFiles(),known=ruleModules(files)
 const owner=known.find(m=>m.file===file)
 let space
 try{space=srWorkspace(srVault.read().filter(p=>p.key!==g.record?.key),DATA.srLib)}catch(e){return toast(e.message)}
 const list=[...space.providers.values()].map(x=>({...x,saved:true})).concat(
   known.filter(m=>m.file!==file&&m.kind!=='role').map(m=>({m,file:m.file,project:g})),
   ruleModules(DATA.srLib).filter(m=>m.file!==file&&!known.some(n=>n.name===m.name)).map(m=>({m,file:m.file,builtin:true})))
 modal('引用模块','<label class="ruleQuery">'+icon('Search',16)+'<input id="ruleQuery" placeholder="查找模块或函数" autocomplete="off"></label><div id="useModules"></div>'+
   '<div class="ruleTail">'+btn('ruleNew','新建独立模块',icon('Plus',15)+'新建独立模块','secondary')+'<a href="#rules" id="moreRules">管理规则与装备 '+icon('ArrowRight',14)+'</a></div>')
 const update=()=>{
   const q=$('#ruleQuery').value.trim().toLowerCase()
   const matches=list.filter(x=>[x.m.name,x.file,...ruleExports(x.m).map(s=>s.name)].join(' ').toLowerCase().includes(q))
   $('#useModules').innerHTML=matches.map((x,i)=>{
     const inserted=owner?.uses.some(u=>u.name===x.m.name)
     const local=x.saved&&known.some(m=>m.name===x.m.name)
     const functions=ruleExports(x.m)
     return '<button type="button" data-pick="'+i+'" '+(inserted||local?'disabled':'')+'>'+icon(x.saved?'Orbit':x.builtin?'BookOpen':'FileCode2',17)+
       '<span><b>'+esc(x.m.name)+'</b><small>'+esc(functions.slice(0,4).map(d=>d.name).join(' · ')||x.file)+'</small></span>'+
       '<em>'+(inserted?'已引用':local?'本地同名':x.saved?'共享':x.builtin?'内置':'当前项目')+'</em>'+icon(inserted?'Check':'Plus',15)+'</button>'
   }).join('')||'<p>找不到匹配的模块</p>'
   for(const b of $$('#useModules button'))b.onclick=()=>{
     const item=matches[Number(b.dataset.pick)]
     dlog.close()
     const directive=(file.endsWith('.sre')?'use ':'引用 ')+item.m.name+'\n'
     srEditor.insert(directive,0,0)
     srEditor.focus()
   }
 }
 $('#ruleQuery').oninput=update
 $('#moreRules').onclick=()=>dlog.close()
 update();$('#ruleQuery').focus()
}
document.addEventListener('click',event=>{
 const el=event.target.closest('[data-do]')
 if(!el)return
 const [op,key]=el.dataset.do.split(':')
 if(op==='ruleNew'||op==='newModule'){
   if(dlog.open)dlog.close()
   newModule(key||(ruleView.tab==='cones'?'cone':ruleView.tab==='sets'?'outer':'library'))
 }
 if(op==='tideDemo')openTideDemo()
 if(op==='demoTrial')tryTide()
 if(op==='useLibrary')selectRule()
})

// Keep the skill reader useful when its active file is a library. Equipment
// data is read from the draft. The simulator still uses the last valid save.
let incomingCache
function ruleConsumers(ast){
 const current=srProject().record
 if(!srPublished(current)||current.paused)return ''
 try{
   const records=srVault.read(),stamp=JSON.stringify(records.map(p=>[p.key,p.version,!!p.paused]))
   if(incomingCache?.stamp!==stamp)incomingCache={stamp,index:srWorkspace(records)}
   const index=incomingCache.index,def=index.providers.get(ast.name)
   if(def?.project.key!==current.key||def.file!==ast.file)return ''
   const users=index.consumers(ast.name)
   if(!users.length)return ''
   return '<section class="ruleRelation moduleUsers"><h3>使用此模块<small>'+users.length+'</small></h3>'+
     users.map(({project:p,file,use,direct})=>{
       const at=use.at
       return btn(['jumpRule',encodeURIComponent(p.key),encodeURIComponent(file),at.line,at.col].join(':'),
         '查看 '+p.title+' · '+file+' 第 '+at.line+' 行',icon(srPublished(p)?'Braces':'UserRound',14)+
         '<span>'+esc(p.title)+'</span><small>'+esc(direct?'直接引用':'经 '+use.name)+'</small>'+icon('ChevronRight',14),'relationRow')
     }).join('')+'</section>'
 }catch{return ''}
}
function rulePreview(ast){
 let html=''
 const shared=srVault.read().filter(p=>srPublished(p)&&!p.paused)
 if(ast.gear?.length){
   try{
     const paths=[...ruleModules(projectFiles()),...shared.flatMap(p=>ruleModules(p.files)),...ruleModules(DATA.srLib)].filter(m=>m.kind==='path')
     const gear=srGearDeclarations([ast,...paths])
     for(const d of ast.gear){
       const cone=gear.cones[d.id],set=gear.sets[d.id]
       html+='<section class="moduleGear" data-gear-id="'+esc(d.id)+'"><small>'+esc(cone?.path|| (set.inner?'位面饰品':'隧洞遗器'))+'　#'+esc(d.id)+'</small><h3>'+esc(d.name)+'</h3>'+
         '<div class="moduleGearText">'+describeGear({cone,set},1)+'</div></section>'
     }
   }catch(e){html+='<p class="ruleText">'+esc(e.message)+'</p>'}
 }
 const links=[]
 for(const u of ast.uses){
   const local=ruleModules(projectFiles()).find(m=>m.name===u.name)
   if(local)continue
   for(const p of shared){
     const target=ruleModules(p.files).find(m=>m.name===u.name)
     if(target)links.push(btn('jumpRule:'+encodeURIComponent(p.key)+':'+encodeURIComponent(target.file),'打开 '+target.file,
       icon('Orbit',14)+'<span>'+esc(u.name)+'</span>'+icon('ChevronRight',14),'relationRow'))
   }
 }
 if(links.length)html+='<section class="ruleRelation"><h3>引用的模块</h3>'+links.join('')+'</section>'
 return html+ruleConsumers(ast)
}
document.addEventListener('click',e=>{
 const inside=e.target.closest('#skillText .moduleGear [data-rule-rank]')
 if(inside){
   const block=inside.closest('.moduleGear'),id=block.dataset.gearId
   const ast=srParse(srName(),srDraft()[srName()])
   const cone=ast.gear.find(t=>t.id===id)
   const path=cone.fields.find(t=>t.k==='path').value
   const data=srGearDeclarations([{...ast,gear:[cone]},{kind:'path',name:path}])
   block.querySelector('.moduleGearText').innerHTML=describeGear({cone:data.cones[id]},Number(inside.dataset.ruleRank))
 }
 const nav=e.target.closest('[data-do^="jumpRule:"]')
 if(nav){
   const [,key,file,line,col]=nav.dataset.do.split(':')
   goModule(decodeURIComponent(key),decodeURIComponent(file),Number(line)||1,Number(col)||1)
 }
})
