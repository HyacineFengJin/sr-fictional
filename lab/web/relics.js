// The workshop keeps inventory independent from all equipped copies.
const relicStore='star-lab:relics:1'
let stock=[],wearTarget
const shop={tab:0,slot:0,set:['122','318'],main:['hp','atk','cr','spd','冰','atkPct'],start:0,level:15,locked:[],seed:'1',index:0,draws:0,blocked:'',filter:'all',role:'1401',build:0,budget:30}
try{stock=JSON.parse(localStorage.getItem(relicStore)||'[]').filter(x=>checkPiece(x.p))}catch{}
const kitReady=u=>!!kits[u.id]
const amplifiers=()=>[...new Set([...statKeys,'hpPct','atkPct','defPct','amplify','shieldBonus','aggro','vul',...unitKeys])]
const activeSets=g=>[...(g.pairs||[]),...(+g.inner?[g.inner]:[])]
const relicArt=p=>'<img class="gem" alt="" src="'+DATA.relicArt[p.set+(p.slot+1)]+'">'
const propText=(k,val)=>n(val,2)+pct(k)
const mainText=p=>affixNames[p.main]+' '+propText(p.main,mainRoll(p.main,p.slot,p.level))
const affixOpts=keys=>Object.fromEntries(keys.map(k=>[k,affixNames[k]]))
const setOpts=slot=>Object.fromEntries(Object.entries(relics).filter(([k])=>+k>0&&(+k>300)===(slot>=4)))
const lineSummary=p=>p.subs.map(s=>affixNames[s.k]+' '+propText(s.k,subTotal(s))).join('　')
function briefPanel(s){
 return '<div class="statRibbon">'+['hp','atk','def','spd','cr','cd','err','be'].map(k=>'<div><small>'+esc(K[k]||affixNames[k])+'</small><b>'+propText(k,s[k])+'</b></div>').join('')+'</div>'
}
function gearTile(p,i,op,extra=''){
 return btn(op,(p?pieceTitle(p)+' · '+lineSummary(p):'导入'+slots[i]),(p?relicArt(p):icon('Plus',24))+'<span><small>'+slots[i]+(p?'　+'+p.level:'')+esc(extra)+'</small><strong>'+esc(p?mainText(p):'导入遗器')+'</strong></span>'+icon('ChevronRight',14),'gearTile')
}
function subRow(s,old){
 const delta=old?subTotal(s)-subTotal(old):0
 return '<div class="subLine"><span>'+affixNames[s.k]+'</span><span class="tiers">'+s.rolls.map(t=>'<i data-tier="'+t+'" title="'+['低','中','高'][t]+'档 · '+n(subRoll(s.k,t),4)+pct(s.k)+'"></i>').join('')+'</span>'+(old?'<small class="'+(delta>0?'up':delta<0?'down':'')+'">'+(delta>0?'+':'')+propText(s.k,delta)+'</small>':'')+'<b>'+propText(s.k,subTotal(s))+'</b></div>'
}
function inspectPiece(p,prev){
 return '<div class="relicSpot"><div class="rOrbit">'+relicArt(p)+'</div><div><small>'+slots[p.slot]+'　·　'+esc(relics[p.set])+'</small><h2>'+esc(pieceTitle(p))+'</h2><div class="rarity">★★★★★ <b>+'+p.level+'</b></div><div class="mainAffix">'+affixNames[p.main]+'<b>'+propText(p.main,mainRoll(p.main,p.slot,p.level))+'</b></div></div></div>'+
 '<div class="rollBody"><div class="rollTip">副属性 · 初始 '+p.start+' 条 <small>'+(prev?'相对原件的变化':'档位　<i data-tier="0"></i>低　<i data-tier="1"></i>中　<i data-tier="2"></i>高')+'</small></div>'+
 p.subs.map(s=>subRow(s,prev?.subs.find(v=>v.k===s.k))).join('')+
 (p.subs.length===3?'<div class="subLine muted">强化至 +3 时解锁第四条</div>':'')+
 '<details class="rollMore"><summary>'+icon('ChevronRight',13)+'数值明细与套装效果</summary>'+p.subs.map(s=>'<p>'+affixNames[s.k]+'　'+s.rolls.map(t=>propText(s.k,subRoll(s.k,t))).join(' ＋ ')+'</p>').join('')+'<p>'+esc(relicHelp[p.set])+'</p></details></div>'
}
function writeStock(list){
 try{localStorage.setItem(relicStore,JSON.stringify(list))}catch{throw Error('遗器仓库写入失败，请检查本地存储空间')}
 stock=list
}
function keepPieces(items,title=''){
 const group=title?crypto.randomUUID():null
 const entries=items.map(p=>({key:crypto.randomUUID(),group,title,p:structuredClone(checkPiece(p))}))
 writeStock([...entries,...stock]);shop.filter='all'
 toast('已存入 '+items.length+' 件遗器')
}
function stockGroups(){
 const groups={}
 for(const v of stock)if(v.group)(groups[v.group]??=[]).push(v)
 return Object.values(groups).filter(g=>g.length===6&&new Set(g.map(x=>x.p.slot)).size===6)
}
function pickerPiece(p,op,label){
 return '<div class="relicChoice">'+gearTile(p,p.slot,op,label?' · '+label:'')+'<small>'+esc(lineSummary(p))+'</small></div>'
}
function openWear(slot){
 const t=wearTarget.u,p=t.pieces[slot],list=stock.filter(v=>v.p.slot===slot)
 modal('导入遗器 · '+slots[slot],(p?'<div class="insetPiece">'+inspectPiece(p)+'</div>':'')+
 '<div class="preset">'+(p?btn('relicPocket:'+slot,'复制当前遗器到遗器仓库',icon('Copy',15)+'存入仓库','secondary')+btn('relicUnequip:'+slot,'卸下',icon('Minus',14)+'卸下','secondary'):'')+btn('relicRestore:'+slot,'使用角色预设','使用预设','secondary')+'</div><h4>同部位藏品 <small>'+list.length+' 件</small></h4>'+
 (list.length?list.map(v=>pickerPiece(v.p,'relicTake:'+v.key,v.title)).join(''):'<p>尚未收藏这个部位的遗器。可以在遗器工坊抽取，或将其他角色穿戴的单件存入仓库。</p>'+btn('relicVisit:'+slot,'去遗器工坊','去遗器工坊 '+icon('ArrowRight',14),'link')))
}
function bulkPicker(){
 const groups=stockGroups()
 modal('导入整套遗器','<p>替换当前编辑中的六件遗器，保留光锥、额外增幅和开局资源。保存角色后生效。</p>'+
 groups.map((g,i)=>btn('relicGroup:'+i,'导入 '+g[0].title,'<strong>'+esc(g[0].title)+'</strong><span>'+g.map(x=>relicArt(x.p)).join('')+'</span>'+icon('ChevronRight',15),'groupPick')).join('')+
 (groups.length?'':'<p>还没有整套藏品。在工坊生成后点「整套入库」即可导入。</p>')+
 '<div class="preset">'+btn('relicVisit:opt','前往整套生成',icon('WandSparkles')+'前往整套生成','secondary')+btn('relicDefault','恢复六件预设','恢复六件预设','secondary')+'</div>')
}
function wheelRandom(){return rollStream(shop.seed+'-'+shop.index++)}
function loadPiece(p){
 shop.p=structuredClone(p);shop.pending=null;shop.blocked='';shop.slot=p.slot
 shop.set[+(p.slot>=4)]=p.set;shop.main[p.slot]=p.main;shop.locked=[];shop.tab=0
}
function drawNow(){
 const t=shop
 if(!t.main[t.slot]&&t.locked.some(Boolean))throw Error('定向副属性时需先选定主属性')
 t.draws++;t.p=drawPiece({slot:t.slot,set:t.set[+(t.slot>=4)],main:t.main[t.slot],locked:t.locked.filter(Boolean),start:t.start,level:t.level},wheelRandom())
 t.pending=null;t.blocked=''
}
function workshopPage(){
 if($('.rConfig'))shop.more=$('.rConfig').open
 if(shop.result&&(!catalog[shop.role]||!kits[shop.role])){shop.result=null;shop.role='1401';shop.build=0;shop.weights=null}
 if(!shop.p)drawNow()
 const t=shop,slot=t.slot,rand=t.main[slot],names=Object.keys(subTable).filter(k=>k!==rand)
 const body=t.tab?optimizerPage():
 '<section class="panel scroll rControl"><div class="sectionTitle">'+icon('SlidersHorizontal',18)+'抽取设置</div>'+
 '<div class="rSlots">'+slots.map((label,i)=>btn('relicSlot:'+i,label,relicArt({slot:i,set:t.set[+(i>=4)]})+label,'rSlot '+(i===slot?'selected':''))).join('')+'</div>'+
 selectBox('rSet','所属套装',setOpts(slot),t.set[+(slot>=4)])+
 selectBox('rMain','主属性',slot<2?affixOpts(Object.keys(mainTable[slot])):{'':'随机主属性',...affixOpts(Object.keys(mainTable[slot]))},rand)+
 '<div class="rTwo">'+selectBox('rStart','初始副属性',{0:'随机',3:'三条',4:'四条'},t.start)+selectBox('rLevel','强化等级',{0:'+0',15:'+15'},t.level)+'</div>'+
 '<details class="rConfig" '+(t.more?'open':'')+'><summary>'+icon('ChevronRight',14)+'定向副属性与种子</summary>'+
 [0,1].map(i=>selectBox('rLock'+i,'定向 '+(i+1),{'':'不指定',...affixOpts(names.filter(k=>k!==t.locked[1-i]))},t.locked[i])).join('')+
 '<label class="field">种子<input id="rSeed" maxlength="40" value="'+esc(t.seed)+'"></label><p>相同种子和操作顺序可复现。初始四条按 20% 抽取，出现权重为社区估算。</p></details>'+
 btn('relicDraw','抽取或重新抽取遗器',icon('WandSparkles')+(rand?'自塑尘脂 · 重抽':'随机抽取'),'primary rDraw')+'</section>'+
 singlePage()+stockPage()
 const main=$('#main'),old=$('.rControl')?.scrollTop||0,sy=$('.rStock')?.scrollTop||0
 main.innerHTML='<div class="rHeader"><div class="rTab">'+btn('relicTab:0','单件抽取',icon('Dices')+'单件抽取',!t.tab?'chosen':'')+btn('relicTab:1','整套生成',icon('Layers3')+'整套生成',t.tab?'chosen':'')+'</div><small>'+(t.tab?'配装方案 · 六件套':'五星遗器　/　已抽取 '+t.draws+' 次')+'</small></div>'+body
 if($('.rControl'))$('.rControl').scrollTop=old
 if($('.rStock'))$('.rStock').scrollTop=sy
 if($('.rConfig'))$('.rConfig').ontoggle=e=>{t.more=e.target.open}
 main.onchange=e=>workshopChange(e.target)
 if(t.tab&&t.weightsOpen)$('.rOpt .rollMore').open=true
 if(t.tab)$('.rOpt .rollMore').ontoggle=e=>t.weightsOpen=e.target.open
}
function singlePage(){
 const t=shop,p=t.p,q=t.pending
 return '<section class="panel scroll rDisplay"><div class="sectionTitle">'+icon(q?'RefreshCw':'Sparkles',18)+(q?'重掷结果':'遗器详情')+(q?'':btn('relicManual','手动调整属性和强化档位',icon('Pencil',14)+'归寂的馈赠','link end'))+'</div>'+
 inspectPiece(q||p,q?p:null)+'<div class="rActions">'+(q?
 '<div class="rTwo">'+btn('relicCancel','保留原件','保留原件','secondary')+btn('relicAccept','采用新值','采用新值','primary')+'</div>':
 (p.level<15?'<div class="rTwo">'+btn('relicUp:next','强化至下一档',icon('Plus')+'强化至 +'+(Math.floor(p.level/3)*3+3),'secondary')+btn('relicUp:max','强化至满级','强化至 +15','secondary')+'</div>':
 '<div class="rTwo rDice">'+selectBox('rBlock','干涉密钥',{'':'不屏蔽',...Object.fromEntries(p.subs.map(s=>[s.k,'屏蔽 '+affixNames[s.k]]))},t.blocked)+btn('relicDice','重掷强化分配和档位',icon('Dices')+'变量骰子','secondary')+'</div>')+
 btn('relicKeep','存入遗器仓库',icon('Plus',17)+'存入遗器仓库','primary rKeep'))+'</div></section>'
}
function stockPage(){
 const items=stock.filter(v=>shop.filter==='all'||v.p.slot===+shop.filter)
 return '<section class="panel scroll rStock"><div class="sectionTitle">'+icon('Box',18)+'遗器仓库 <small class="count">'+stock.length+'</small><div class="end">'+btn('relicExport','备份遗器',icon('Download',16))+btn('relicImport','导入备份',icon('Upload',16))+'</div></div><input type="file" accept=".json" hidden id="relicFile">'+
 selectBox('rFilter','部位筛选',{all:'全部部位',...slots},shop.filter)+
 '<div class="stockRows">'+(items.map(v=>'<div>'+gearTile(v.p,v.p.slot,'relicView:'+v.key)+btn('relicDelete:'+v.key,'移出仓库',icon('X',14))+'</div>').join('')||'<div class="rEmpty">'+icon('Box',32)+'<strong>暂无收藏</strong><small>存入后，在实例仓库点对应部位<br>就能换上这件遗器。</small></div>')+'</div>'+
 '<details class="rollMore"><summary>'+icon('ChevronRight',13)+'从角色实例取出副本</summary>'+selectBox('rFrom','角色',roleChoices(),shop.from||'1401')+selectBox('rCopy','实例',instanceChoices(shop.from||'1401'),shop.copy||0)+
 '<div class="rSlots">'+slots.map((s,i)=>btn('relicSource:'+i,s,s,'secondary')).join('')+'</div></details></section>'
}
const roleChoices=()=>Object.fromEntries(roleOrder().filter(kitReady).map(v=>[v.id,v.name]))
const instanceChoices=id=>Object.fromEntries(getBuilds(id).map((v,i)=>[i,v.instance]))
function optimizerPage(){
 const t=shop,id=t.role,w=t.weights??=weightsFor(id),result=t.result?.stale?null:t.result
 const u=getBuilds(id)[t.build]||teamSpec(id),v=result?.build||u
 return '<section class="rOpt panel scroll"><div class="sectionTitle">'+icon('WandSparkles')+'整套生成</div>'+
 selectBox('rRole','目标角色',roleChoices(),id)+selectBox('rBuild','配装基础',instanceChoices(id),t.build)+
 '<p>沿用该实例的套装和主属性，空位按推荐补齐。</p>'+
 btn('relicBest:full','理论最优遗器',icon('Sparkles')+'理论最优遗器','primary rDraw')+
 '<div class="rBudget">'+num('rBudget','有效词条数',t.budget,0,54,1)+btn('relicBest:budget','按指定有效词条数优化','指定词条最优','secondary')+'</div>'+
 '<details class="rollMore"><summary>'+icon('ChevronRight',14)+'有效词条与权重</summary><div class="rTwo">'+Object.keys(subTable).map(k=>num('weight_'+k,affixNames[k],w[k]||0,0,999)).join('')+'</div>'+btn('relicWeights','恢复角色权重','恢复推荐','link')+'</details>'+
 '<p>权重大于 0 的初始副词条和强化各算 1 条。每件初始四条，满级、最高档。固定主属性下最大化加权总分，暴击率超出 100% 的部分不计分。未计战斗内增益和配速要求。</p></section>'+
 '<section class="panel scroll optView"><div class="optHero" style="--c:'+color(id)+'">'+portrait(id)+'<small>'+esc(result?result.title:'当前配装')+'</small><h2>'+esc(catalog[id].name)+'</h2><strong>'+(result?result.used+' 条有效　·　'+n(result.score,2)+' 分':esc(u.instance))+'</strong></div><div class="optBody">'+briefPanel(v.stats)+
 substatReport(v,result?v.weights:w)+'<div class="optGrid">'+v.pieces.map((p,i)=>'<div>'+gearTile(p,i,'relicInspect:'+i)+'<small>'+esc(p?lineSummary(p):'空位')+'</small></div>').join('')+'</div>'+
 (result?'<div class="rTwo">'+btn('relicKeepSet','存入六件遗器',icon('Box',16)+'整套入库','secondary')+btn('relicAsBuild','导入为新角色实例',icon('Save',16)+'存为角色实例','primary')+'</div>':'')+'</div></section>'
}
function workshopChange(el){
 if(page!=='relics')return
 const t=shop,key=el.name,v=el.value
 if(el.id==='relicFile')return readInventory(el)
 if(el.id==='rSeed'){t.seed=v;t.index=t.draws=0;return}
 if(key==='rBudget'||key.startsWith('weight_')){
   if(key==='rBudget')t.budget=el.valueAsNumber
   else t.weights[key.slice(7)]=el.valueAsNumber
   const panel=$('.optView')
   if(t.result&&panel){
     panel.querySelector('.optHero small').textContent='上次生成 · 参数已变更，请重新生成'
     for(const button of panel.querySelectorAll('[data-do="relicKeepSet"],[data-do="relicAsBuild"]'))button.disabled=true
     t.result.stale=true
   }
   return
 }
 switch(key){
 case 'rSet':t.set[+(t.slot>=4)]=v;break
 case 'rMain':t.main[t.slot]=v;t.locked=[];break
 case 'rStart':t.start=+v;return
 case 'rLevel':t.level=+v;return
 case 'rLock0':case 'rLock1':t.locked[+key.at(-1)]=v;break
 case 'rBlock':t.blocked=v;return
 case 'rFilter':t.filter=v;break
 case 'rRole':t.role=v;t.build=0;t.result=null;t.weights=null;break
 case 'rBuild':t.build=+v;t.result=null;t.weights={...(getBuilds(t.role)[t.build]?.weights||weightsFor(t.role))};break
 case 'rFrom':t.from=v;t.copy=0;updateSource();return
 case 'rCopy':t.copy=+v;return
 default:return
 }
 workshopPage()
}
function updateSource(){
 const el=$('[name=rCopy]')
 el.closest('label').outerHTML=selectBox('rCopy','实例',instanceChoices(shop.from),0)
}
async function readInventory(el){
 if(!el.files[0])return
 try{
  if(el.files[0].size>5000000)throw Error('备份文件过大')
  const rows=JSON.parse(await el.files[0].text()),keys=new Set(stock.map(v=>v.key))
  const valid=k=>typeof k==='string'&&/^[0-9a-f-]{36}$/.test(k)
  if(!Array.isArray(rows)||!rows.every(v=>valid(v.key)&&(!v.group||valid(v.group))&&typeof v.title==='string'&&checkPiece(v.p)))throw Error('无效的遗器备份')
  const list=rows.filter(v=>{if(keys.has(v.key))return false;keys.add(v.key);return true})
  writeStock([...list,...stock]);workshopPage();toast('已新增 '+list.length+' 件遗器')
 }catch(e){toast(e.message);el.value=''}
}
function tunePiece(){
 const p=shop.p
 modal('归寂的馈赠 · 手动调节','<div class="rTwo">'+selectBox('set','套装',setOpts(p.slot),p.set)+selectBox('main',slots[p.slot]+' · 主属性',affixOpts(Object.keys(mainTable[p.slot])),p.main)+selectBox('start','初始副属性',{3:'三条',4:'四条'},p.start)+num('level','强化等级',p.level,0,15,1)+'</div>'+
 '<p>每个数字代表一次获得的数值，1 低档、2 中档、3 高档。比如 132 代表初始低档，再强化高档、中档各一次。未解锁的第四条留空。</p>'+
 [0,1,2,3].map(i=>'<div class="rManual">'+selectBox('line'+i,'副属性 '+(i+1),{'':'未解锁',...affixOpts(Object.keys(subTable))},p.subs[i]?.k||'')+'<label class="field">档位序列<input inputmode="numeric" pattern="[123]*" maxlength="6" name="rolls'+i+'" value="'+(p.subs[i]?.rolls.map(x=>x+1).join('')||'')+'"></label><b id="total'+i+'"></b></div>').join('')+'<p id="manualHint"></p>',f=>{
   const item=read(f)
   loadPiece(checkPiece(item));workshopPage()
 },'应用调整',false)
 function read(f){
   const subs=[]
   for(let i=0;i<4;i++){
    const k=f.get('line'+i),rolls=[...f.get('rolls'+i)].map(d=>+d-1)
    if(k||rolls.length)subs.push({k,rolls})
   }
   return {slot:p.slot,set:f.get('set'),main:f.get('main'),level:+f.get('level'),start:+f.get('start'),subs}
 }
 const form=dlog.querySelector('form')
 form.oninput=()=>{
   const f=new FormData(form),item=read(f)
   for(let i=0;i<4;i++){
     const k=f.get('line'+i),rolls=[...f.get('rolls'+i)].map(d=>+d-1)
     $('#total'+i).textContent=k&&rolls.every(v=>v>=0&&v<=2)?propText(k,subTotal({k,rolls})):'—'
   }
   $('#manualHint').textContent='已分配 '+item.subs.reduce((v,s)=>v+s.rolls.length,0)+' / '+(item.start+Math.floor(item.level/3))+' 次　·　'+mainText(item)
 }
 form.oninput()
}
function relicAction(op,arg){
 const t=shop,i=+arg,p=t.p,slot=t.slot
 const wear=list=>{dlog.close();wearTarget.change(list)}
 const saved=stock.find(v=>v.key===arg)
 switch(op){
 case 'relicWear':return openWear(i)
 case 'relicPocket':keepPieces([wearTarget.u.pieces[i]]);return openWear(i)
 case 'relicTake':return wear([[saved.p.slot,saved.p]])
 case 'relicUnequip':return wear([[i,null]])
 case 'relicRestore':return wear([[i,teamSpec(wearTarget.u.id).pieces[i]]])
 case 'relicBulk':return bulkPicker()
 case 'relicGroup':return wear(stockGroups()[i].map(v=>[v.p.slot,v.p]))
 case 'relicDefault':return wear(teamSpec(wearTarget.u.id).pieces.map((p,i)=>[i,p]))
 case 'relicVisit':
   dlog.close();t.tab=+(arg==='opt');t.role=wearTarget.u.id;t.build=Math.max(0,getBuilds(t.role).findIndex(v=>sameBuild(v,wearTarget.u)));t.result=null;t.weights=null
   if(!t.tab)loadPiece(wearTarget.u.pieces[i]||teamSpec(t.role).pieces[i])
   return navigate('relics')
 case 'relicDraw':drawNow();break
 case 'relicSlot':t.slot=i;t.locked=[];break
 case 'relicTab':t.tab=i;break
 case 'relicDice':t.pending=rerollPiece(p,t.blocked,wheelRandom());break
 case 'relicAccept':t.p=t.pending;t.pending=null;t.blocked='';break
 case 'relicCancel':t.pending=null;break
 case 'relicUp':t.p=levelPiece(p,arg==='max'?15:Math.floor(p.level/3)*3+3,wheelRandom());break
 case 'relicManual':return tunePiece()
 case 'relicKeep':keepPieces([p]);break
 case 'relicView':loadPiece(saved.p);break
 case 'relicImport':return $('#relicFile').click()
 case 'relicExport':return download('遗器仓库.json',JSON.stringify(stock,null,2))
 case 'relicDelete':return modal('移出遗器仓库','<p>移出「'+esc(pieceTitle(saved.p))+'」后，已装备的角色副本会保留。</p>',()=>{writeStock(stock.filter(v=>v!==saved));workshopPage()},'移出',false)
 case 'relicSource':{
  const v=getBuilds(t.from||'1401')[t.copy||0].pieces[i]
  if(!v)throw Error('这个部位未穿戴遗器')
  loadPiece(v);break
 }
 case 'relicWeights':t.weights=weightsFor(t.role);t.result=null;break
 case 'relicBest':{
  for(const f of $$('.rOpt input'))if((arg!=='full'||f.name!=='rBudget')&&!f.reportValidity())return
  const v=getBuilds(t.role)[t.build]||teamSpec(t.role)
  const result=bestSet(v,arg==='full'?null:t.budget,t.weights)
  t.result={...result,title:arg==='full'?'理论最优':result.used+' 词条最优'}
  t.result.build.instance=t.result.title
  break
 }
 case 'relicKeepSet':keepPieces(t.result.build.pieces,catalog[t.role].name+' · '+t.result.title);return
 case 'relicAsBuild':return saveBuild(t.result.build,true)
 case 'relicInspect':{
  const v=(!t.result?.stale&&t.result?.build)||getBuilds(t.role)[t.build],p=v.pieces[i]
  if(!p)return toast('未穿戴遗器，生成时按推荐补齐')
  return modal(slots[i]+' · '+pieceTitle(p),'<div class="insetPiece">'+inspectPiece(p)+'</div>',()=>{loadPiece(p);workshopPage()},'在单件抽取中打开',false)
 }
 }
 workshopPage()
}
function substatReport(u,weights=u.weights||weightsFor(u.id)){
 const summary=substatCount(u.pieces,weights)
 const rows=summary.rows.map(r=>'<div class="subCountRow '+(r.positive?'useful':'')+'"><span>'+esc(affixNames[r.key])+'</span><span>'+r.initial+'</span><span>+'+r.upgraded+'</span><b>'+(r.initial+r.upgraded)+'</b><span>'+propText(r.key,r.value)+'</span></div>').join('')
 return '<details class="subCount"><summary>'+icon('ChevronRight',15)+'词条统计 <small>有效 <b>'+summary.positive+'</b> / '+summary.count+' 条</small></summary>'+
 '<div class="subCountBody"><div class="subCountRow"><span>副属性</span><span>基础</span><span>强化</span><span>总条数</span><span>属性合计</span></div>'+rows+
 '<p>基础 '+summary.initial+' 条，强化 '+summary.upgraded+' 条。紫色为角色权重大于 0 的属性，有效数值折合 '+n(summary.normalized,2)+' 条最高档。主属性不计入，三词条遗器在 +3 补出的新属性计入基础。</p></div></details>'
}
