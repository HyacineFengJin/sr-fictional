'use strict'
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const n=(x,d=0)=>Number(x??0).toLocaleString('en-US',{maximumFractionDigits:d}), fmt=x=>Number(x.toFixed(3)).toString()
const icon=(name,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(DATA.icons[name]||DATA.icons.Star)+'</svg>'
const btn=(op,label,inner,cls='icon')=>'<button type="button" class="'+cls+'" data-do="'+esc(op)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+inner+'</button>'
const text=(k,t)=>'<span class="muted">'+esc(k)+'</span><b>'+esc(t)+'</b>'
const palette={1401:'#c09aff',1505:'#fa9cb1',1508:'#ee7884',1509:'#ffd470',1002:'#5edbb8',1101:'#88c5f7',1102:'#b799ff',1104:'#ffca70',1105:'#62d6c1',1106:'#809cff',1222:'#ff9b81',1225:'#f3b85b',1302:'#ffaca2',1310:'#67e0c0',1321:'#ca94fd',1403:'#ff8c73',1407:'#d3a2ff',1409:'#f196b3',1413:'#87adff',1414:'#6fd7be',1415:'#ffbf86',1502:'#f9a3d3',1504:'#b891fe',1507:'#ff895f',1510:'#ff8e9b',1512:'#81cafa',1513:'#ffce6f',1514:'#90a9ff',1515:'#ffbf73','1506':'#ac96ff','1501':'#ff849b','1511':'#ffc074','1503':'#64d6e6','1001':'#91bffe','1013':'#cf9cff',aha:'#ffc66f'}
const battleTones={冰:'#83d8ff',火:'#ff967f',雷:'#d59aff',风:'#72e9cd',物理:'#cbcede',量子:'#a8a1ff',虚数:'#ffe28d'}
const color=id=>Object.hasOwn(palette,id)?palette[id]:battleTones[catalog[id]?.element]||(id?'#7edcba':'#a8b2c4')
const art=id=>Object.hasOwn(DATA.art,id)&&DATA.art[id]?'<img src="'+DATA.art[id]+'" alt="" draggable="false">':
 id&&Object.hasOwn(catalog,id)?railMonogram(catalog[id].name):icon(id==='aha'?'Sparkles':id?'UserRound':'Target',24)
const actionFace=r=>r.id||!Object.hasOwn(DATA.monsters,r.actor)?face(r.id):'<span class="face mobFace">'+foeArt(r.actor)+'</span>'
const actionArt=r=>r.id||!Object.hasOwn(DATA.monsters,r.actor)?portrait(r.id):'<div class="portrait mobArt">'+foeArt(r.actor)+'</div>'
const face=id=>'<span class="face f'+esc(id)+'" style="--c:'+color(id)+'">'+art(id)+'</span>'
const K={追击进度:'追击进度',sharedShield:"悲剧内核",incomingHeal:'受到治疗量提高',superBreak:'超击破倍率',efficiency:'弱点击破效率提高',breakBonus:'击破增伤',rainbow:'无视弱点削韧比例',dancer:'共舞者',volleyCount:'追击次数',rabbit:'浮元剩余行动',cool:'遗爇冷却',burn:'完全燃烧',extraUsed:'本回合额外行动已触发',blaze:'炽灼剩余回合',target:'狐祈目标',delays:'倒计时延后次数',sun:'雨过天晴',ika:'小伊卡生命',heals:'累计治疗',stacks:'叠层',stackTurns:'叠层回合',firstSummon:'首次召唤待用',dragon:'死龙生命',ember:'残焰',overflow:'溢出',night:'长夜',dark:'暗夜',charge:'充能',essence:'精粹',veil:'帷幕',haste:'加速',demi:'半神',story:'故事',songs:'歌',dances:'舞',poems:'诗',apotheosis:'升格',marchSkillOwner:'三月七护盾来源',marchTaunt:'护盾提高受击概率',natHot:'战技持续治疗',natUltHot:'终结技持续治疗',revived:'已复活',selfHealUsed:'自救已触发',spinCritStacks:'转圈暴击层数',gepShieldUntil:'护盾到期回合',defToAtk:'防御转攻击',followUsed:'本回合已追击',refundReady:'战技返还可触发回合',penReady:'穿透已就绪',nextPen:'穿透冷却结束回合',bronyaSpeedOwner:'加速来源',victory:'制胜的瞬间',battleRefund:'光锥返还冷却',sigonia:'茨冈尼亚层数',breakfast:'早餐叠层',nextAllyDamage:'下一位队友增伤',study:'下次战技增伤',pursuit:'追击准备',ehr:'效果命中',shieldBonus:'护盾量提高',aggro:'受击权重提升',field:'结界剩余回合',firstUltimate:'已施放首次终结技',resC:'救援',effectRes:'效果抵抗',roll:'抽样',healing:'治疗量加成',amplify:'增笑',punk:'朋克洛德暴伤',nextCone:'光锥可用回合',lucky:'好手气层数',rescues:'免于退场',promo:'推流叠层',broadcast:'推流',rearm:'光锥重置剩余普攻',milestones:'二魂已触发',hp:'生命上限',atk:'攻击力',def:'防御力',cr:'暴击率',cd:'暴击伤害',dmg:'普通增伤',be:'击破特攻',el:'欢愉度',err:'能量恢复效率',spd:'速度',ignore:'无视防御',eIgnore:'欢愉额外无视防御',vul:'敌人易伤',pen:'抗性穿透',good:'好活当赏',barrier:'抵御值',shield:'护盾',sp:'战技点',joy:'笑点',hpNow:'生命',energy:'能量',nextBonus:'真珠附伤',asc:'升格剩余回合',shieldTurns:'护盾剩余回合',received:'治疗触发',envoy:'令使',model:'美学底本',refund:'回能待触发',took:'本轮获点',show:'时刻计入'}
const statKeys=['hp','atk','def','spd','cr','cd','el','dmg','be','err','pen','ignore','eIgnore','ehr','effectRes','healing']
const pct=k=>['hp','atk','def','spd'].includes(k)?'':'%'
const unitKeys=['火','冰','虚数','量子','雷','风','物理']
let catalog={},sources={...DATA.scripts},cfg,runCfg,sim,sel=0,tab=0,actor='全部',filter='全部',viewer=0,dirty=false,page='sim',chosenFile='回响.js',worker,timeout,dialogSave,toastTimer
const dlog=$('#dialog')
const toast=t=>{clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').className='on';toastTimer=setTimeout(()=>$('#toast').className='',3200)}
const storeKey='star-lab:instances:1'
let shelf=[]
try{const saved=JSON.parse(localStorage.getItem(storeKey)||'[]');if(Array.isArray(saved))shelf=saved}catch{}
const kitNames={memoSkill:'忆灵技',memoTalent:'忆灵天赋',basic:'普攻',skill:'战技',ultimate:'终结技',talent:'天赋',show:'欢愉技'}
function persist(list){
 try{localStorage.setItem(storeKey,JSON.stringify(list))}catch{throw Error('浏览器不允许储存，请允许本地存储或导出配置')}
 shelf=list
}
const teamSpec=id=>defaultBuild(catalog[id])
function fresh(){return scenario(catalog)}
function normalizeBuild(v){
 const r=catalog[v.id]
 if(!r?.gear)return v
 const base=defaultBuild(r)
 const migrated={...base,...v,gear:{...base.gear,...v.gear},traces:{...base.traces,...v.traces},state:{...base.state,...v.state}}
 if(!kits[v.id])return migrated
 if(kits[v.id].srBlank&&!v.pieces?.length){
   migrated.pieces=base.pieces
   return recompute(migrated)
 }
 if(v.pieces?.length===6&&v.pieces.every(p=>p===null||Array.isArray(p?.subs)))return recompute(migrated)
 // Old imports have only aggregate stats. Keep their totals as visible adjustments.
 migrated.pieces=base.pieces.map(p=>{const set=migrated.gear[p.slot<4?'outer':'inner'];return +set?{...p,set}:null})
 migrated.bonus={}
 recompute(migrated)
 for(const [key,x] of Object.entries(v.stats||{}))if(Number.isFinite(x)){
   const target=x+({el:traceStats[v.id]?.el||0,healing:v.id==='1503'?34.56:0}[key]||0)
   const diff=+(target-(migrated.stats[key]||0)).toFixed(6)
   if(diff)migrated.bonus[key]=diff
 }
 for(const key of unitKeys)if(!v.stats?.[key]&&migrated.stats[key])migrated.bonus[key]=-migrated.stats[key]
 return recompute(migrated)
}
function getBuilds(id){
 return [teamSpec(id),...(catalog[id].featured?[e2build(catalog[id])]:[]),...(catalog[id].gear&&catalog[id].maxRank===6?[fullBuild(catalog[id])]:[]),...shelf.filter(v=>v.id===id)]
}
function techSummary(){
 const list=cfg.team.filter(u=>catalog[u.id].techName),on=list.filter(u=>u.tech).length
 return !on?'全部关闭':on===list.length?'全部开启':on+' / '+list.length+' 开启'
}
function techModal(){
 modal('开局秘技','<div class="preset">'+[['all','全员秘技'],['off','全部关闭']].map(([id,name])=>btn('techSet:'+id,name,name,'secondary')).join('')+'</div><div class="techlist">'+cfg.team.map((u,i)=>{
 const r=catalog[u.id]
 return '<label class="check">'+face(u.id)+esc(r.name)+'<small>'+esc(r.techName||'无秘技脚本')+'</small><input type="checkbox" name="t'+i+'" '+(u.tech?'checked ':'')+(r.techName?'':'disabled')+'></label>'
 }).join('')+'</div><p>勾选火花表示主动攻击已被拉黑的目标，进战对敌方全体造成 50% 攻击力的火属性伤害，恢复 2 战技点。真珠默认选一号位，不能选自己时顺延。</p>',f=>cfg.team.forEach((u,i)=>u.tech=f.has('t'+i)))
}
function compare(){
 const labels=['当前出战实例','全队零魂','全队一魂','全队二魂','全队满魂']
 const configs=labels.map((_,j)=>{
  const c=structuredClone(cfg)
  c.team=c.team.map(u=>{
    const r=catalog[u.id]
    return r.gear&&j?{...u,rank:Math.min(r.maxRank,[0,0,1,2,6][j])}:u
  })
  c.sp=Math.min(c.sp,openingCap(c))
  return c
 })
 modal('同条件对照','<p id="compareProgress">正在试算五组配装…</p>')
 exec('compare',{configs},sources,({results})=>{
   if(!dlog.open||!dlog.querySelector('#compareProgress'))return
   const peak=Math.max(1,...results.map(r=>r.sum))
   modal('同条件对照 · '+endLabel(cfg),'<p>'+esc(cfg.preset)+'　·　'+techSummary()+'　·　Seed '+esc(cfg.seed)+'　·　'+(cfg.meanCrit?'暴击期望':'逐段暴击抽样')+'</p>'+
     results.map((r,i)=>'<div class="comparison"><div class="diff"><strong>'+labels[i]+'</strong><b>'+n(r.sum)+'　'+(results[0].sum?(r.sum/results[0].sum).toFixed(2)+'×':'')+'</b></div><div class="bar"><span style="flex:none;width:'+100*r.sum/peak+'%;background:'+['#8776ce','#66ccdf','#ffae82','#bea1ff','#f28ba8'][i]+'"></span></div><small>0 AV 伤害 '+n(r.early)+'　·　额外回合 '+r.turns+' 次　·　'+(r.resultTime?medalText(r.resultTime)+' '+n(r.av,2)+' AV · 剩 '+n(r.resultTime.left,2)+' AV':n(r.av,2)+' AV')+' · '+esc(r.reason)+'</small></div>').join('')+
     '<p>'+'沿用当前出战面板、配装和开局资源，只调整内置角色的星魂。'+'当前种子仅代表一次模拟，出手顺序会改变后续抽样。</p><div class="preset">'+btn('close','关闭','关闭','secondary')+btn('batch:e2','查看二魂行动轴',recorded?'查看 2+1 行动轴':'查看二魂行动轴','secondary')+btn('batch:full','查看满魂行动轴','查看满魂行动轴','primary')+'</div>')
 })
}
function equipAll(mode){
 cfg.team=cfg.team.map(u=>{
   const r=catalog[u.id]
   if(!r.gear)return u
   const v={...u,rank:Math.min(mode==='full'?6:2,r.maxRank),instance:mode==='full'?'满魂对照':'二魂对照'}
   delete v.key;return v
 })
 cfg.sp=Math.min(cfg.sp,openingCap(cfg))
 dlog.close();changed();run()
}
const selectBox=(name,title,opts,val)=>'<label class="field">'+esc(title)+'<select name="'+esc(name)+'">'+Object.entries(opts).map(([k,t])=>'<option value="'+esc(k)+'" '+(String(val)===k?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
function exec(type,body,src,cb,onError){
 if(worker)worker.terminate()
 clearTimeout(timeout)
 const script=[DATA.engine,...Object.values(src).map(s=>'(function(){\n'+s+'\n})()'),DATA.worker].join('\n;\n')
 const url=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
 const w=worker=new Worker(url);URL.revokeObjectURL(url)
 const button=$('#run')
 if(button&&body.cfg?.auto?.mode==='plan'){
   button.disabled=true
   button.innerHTML=icon('Bot',16)+'推演中…'
 }
 const finish=()=>{
   w.terminate();clearTimeout(timeout);worker=null
   if(button){button.disabled=false;button.innerHTML=icon('Play',16)+'运行模拟'}
 }
 const fail=t=>{finish();if(onError)return onError(t);toast(t);if($('#errors'))$('#errors').textContent=t}
 timeout=setTimeout(()=>fail('脚本运行超时，已停止'),body.cfg?.auto?.mode==='plan'||body.configs?.some(c=>c.auto?.mode==='plan')?60000:15000)
 w.onerror=e=>{e.preventDefault();fail(e.message||'脚本解析失败')}
 w.onmessage=({data})=>{if(data.error)return fail(data.error);finish();cb(data)}
 w.postMessage({type,traceSource:true,srLib:DATA.srLib,srNative:DATA.srNative,projects:srLibrary,...body})
}
function run(){
 if(!cfg)return
 if(!cfg.seed.trim())cfg.seed='0'
 cfg.sp=Math.min(cfg.sp,openingCap(cfg))
 const copy=structuredClone(cfg)
 if($('#run'))$('#run').disabled=true
 exec('simulate',{cfg:copy},sources,({result})=>{
  if(result.orders?.ignored){
    copy.orders=result.orders.applied
    cfg.orders=copy.orders
    toast(result.orders.ignored+' 处手动指令不再适用，已恢复自动')
  }
  runCfg=copy;sim=result;sel=tab=0;actor=filter='全部';viewer=Math.max(0,sim.initial.units.findIndex(u=>u.uid===sim.rows[0]?.uid));dirty=JSON.stringify(cfg)!==JSON.stringify(copy)
  if(!$('#main').className)page=locationPage()
  if(page==='sim'||!$('#main').className)render()
  // The price sheet can be opened while the simulation worker is running.
  const guide=dlog.open&&dlog.querySelector('.costGuide')
  if(guide){
    const top=dlog.querySelector('.mbody').scrollTop,expanded=guide.open
    showTeamGold()
    dlog.querySelector('.costGuide').open=expanded
    dlog.querySelector('.mbody').scrollTop=top
  }
 })
}
function changed(){
 priorOrders.length=0;dirty=true
 const cost=$('.setup .goldButton')
 if(cost)cost.outerHTML=goldButton()
 $('#dirty')?.classList.add('visible');$('#run')?.classList.add('changed')
}
function newSeed(){
 cfg.seed=String(crypto.getRandomValues(new Uint32Array(1))[0]);$('#seed').value=cfg.seed;changed()
}
function title(){
 $('#head').innerHTML=railHeader(page)+
 '<div class="toptools">'+btn('srIDE','打开星轨工坊',icon('Orbit',16)+' 工坊','link srOpen')+btn('help','机制与假设',icon('CircleHelp',19)+'<span>机制说明</span>','link help')+
 (page==='sim'?'<div class="seed">'+icon('Hash',15)+'<label for="seed">Seed</label><input id="seed" maxlength="32" autocomplete="off" value="'+esc(cfg.seed)+'" aria-label="随机种子">'+btn('shuffle','更换种子',icon('Dices',18))+'</div><button id="run" class="primary '+(dirty?'changed':'')+'" data-do="run">'+icon('Play',16)+'运行模拟</button>':'')+'</div>'
}
function portrait(id){return '<div class="portrait" data-id="'+esc(id)+'">'+art(id)+'</div>'}
const hasJoy=c=>c.team.some(t=>catalog[t.id]?.path==='欢愉')||stageWaves(c).flat().some(e=>e.script==='503501202')
const globalIds=()=>[...new Set(['1506','1407','1511',...Object.keys(catalog)])].filter(id=>catalog[id]?.globalSkill)
const shortGlobal=id=>({'1506':'银狼','1407':'遐蝶','1511':'阿哈'}[id]||catalog[id].name)
function globalButton(id,wide=false){
 const skill=catalog[id].globalSkill,on=globalEnabled(cfg,id,catalog)
 const desc=esc(shortGlobal(id)+' · '+skill.name+' · '+(on?'已开启':'已关闭')+(cfg.globalSkills?.[id]==null?'（随出战）':''))
 return '<button type="button" class="globalSwitch" data-do="global:'+esc(id)+'" aria-label="'+desc+'" title="'+desc+'" aria-pressed="'+on+'"><i></i>'+esc(wide?skill.name:shortGlobal(id))+'</button>'
}
function globalRow(){
 return '<div class="globalRow">'+btn('globalOptions','管理仓库技与场外实例','仓库技'+icon('ChevronRight',13),'link')+globalIds().map(id=>globalButton(id)).join('')+'</div>'
}
function globalOptions(){
 const stock=catalog['1511']?getBuilds('1511'):[],ids=globalIds(),owner=globalOwner(cfg.team,'1511',catalog)
 const options={'none':'基础速度 94 · 无专武'}
 if(cfg.ahaReserve)options.saved=cfg.ahaReserve.instance+' · '+whiteSpeed('1511',cfg.ahaReserve.gear)+'（当前副本）'
 stock.forEach((u,i)=>options['b'+i]=u.instance+' · '+whiteSpeed('1511',u.gear)+' 速度')
 modal('仓库技','<p>默认跟随出战。选择“开启”后，即使角色不在队也生效。关闭可对照没有该效果的战斗。设置随开局配置保存。</p>'+
 ids.map(id=>'<div class="globalItem">'+face(id)+selectBox('g'+id,shortGlobal(id)+' · '+catalog[id].globalSkill.name,{auto:'跟随出战',on:'开启',off:'关闭'},cfg.globalSkills?.[id]==null?'auto':cfg.globalSkills[id]?'on':'off')+'<p>'+esc(catalog[id].globalSkill.desc)+'</p></div>').join('')+
 (stock.length?selectBox('reserve','场外阿哈 · 导入基础速度',options,cfg.ahaReserve?'saved':'none')+(owner?'<p>本场阿哈在队，开启后使用出战实例的 '+whiteSpeed('1511',owner.gear)+' 点基础速度。</p>':''):''),f=>{
   cfg.globalSkills={}
   for(const id of ids)if(f.get('g'+id)!=='auto')cfg.globalSkills[id]=f.get('g'+id)==='on'
   const k=f.get('reserve')
   if(k==='none')delete cfg.ahaReserve
   else if(k?.startsWith('b')){const v=stock[+k.slice(1)];cfg.ahaReserve={instance:v.instance,gear:structuredClone(v.gear)}}
 })
}
function roster(){
 return '<aside class="panel setup"><div class="sectionTitle">'+icon('UsersRound',19)+'出战队伍'+goldButton()+btn('team','快速编队或从仓库导入','快速编队'+icon('ChevronRight',14),'link end')+'</div><div class="roster">'+cfg.team.map(({id,stats,rank,gear,instance},i)=>{
  const r=catalog[id];return '<button class="char" title="'+esc(instance)+' · '+esc(cones[gear.cone]?.name||(kits[id]?.srBlank?'未装备光锥':'手填面板'))+'" data-do="pick:'+i+'" style="--c:'+color(id)+'" aria-label="第 '+(i+1)+' 位，导入仓库实例，当前为'+esc(r.name)+' '+esc(instance)+'">'+portrait(id)+'<div><strong><small>0'+(i+1)+'</small>'+esc(r.name)+'</strong><span><i>'+rank+'魂</i><em></em>'+icon('Gauge',13)+n(stats.spd,1)+'</span><small class="instName">'+(snapshotOutdated(cfg.team[i])?'<b>'+(shelf.some(v=>sameBuild(v,cfg.team[i]))?'有更新':'已移除')+'</b> ':'')+esc(instance)+'</small></div>'+icon('ChevronRight',16)+'</button>'
 }).join('')+(cfg.team.length<4?btn('pick:'+cfg.team.length,'从仓库添加队员',icon('Plus',14)+'添加队员','addSlot'):'')+'</div>'+(cfg.augments?.['1401']&&cfg.team.some(t=>t.id==='1401')?btn('affOff','卸下试作奇缘',icon('Sparkles',15)+'试作中 · 卸下奇缘','secondary affOff'):'')+stageSummary()+globalRow()+
 '<div class="line techLine"><span>开局秘技</span>'+btn('tech','开局秘技',techSummary()+icon('ChevronRight',15),'link techbtn')+'</div>'+
 '<div class="battleTools">'+btn('resources',sim?.ruleOptions?'本场资源与规则':'本场角色资源',icon('Bolt',14)+(sim?.ruleOptions?'资源与规则':'角色资源'),'link')+btn('compare','对照试算',icon('BarChart3',15)+'对照试算','link')+'</div>'+
 '<div class="battleTools tacticLine">'+btn('autoPlan','自动战斗策略',icon('Bot',15)+'自动战斗 · '+(cfg.auto?.mode==='simple'?'基础':cfg.auto?.mode==='plan'?'推演':'策略'),'link')+btn('critMode','切换暴击计算方式',icon('Dices',14)+(cfg.meanCrit?'暴击期望':'逐段暴击'),'link')+'</div>'+
 '<div class="sideBottom">'+btn('reset','还原默认配置',icon('RotateCcw',15)+'还原默认配置','link')+btn('file','导入与导出',icon('FolderOpen',16)+'配置','link')+'</div></aside>'
}
function summary(){
 const list=runCfg.team.map((s,i)=>({id:s.id,uid:'p'+i,value:0}))
 let env=0
 for(const r of sim.rows)for(const hit of r.hits){
   if(hit.owner==='environment'){env+=hit.value;continue}
  const a=list.find(x=>x.uid===hit.owner)||list.find(x=>x.uid===r.uid);if(a)a.value+=hit.value
 }
 return '<section class="panel summary"><div class="sum"><label>'+icon('ChartNoAxesCombined',17)+'总伤害</label><strong>'+railNumber(sim.total)+railCurve(sim.rows)+'</strong><small>'+sim.rows.filter(r=>r.uid!=='stage').length+' 次行动 <i>·</i> '+n(sim.av,2)+(runCfg.finish==='av'?' / '+n(runCfg.limit):'')+' AV</small></div>'+
 '<div class="contrib"><div class="sharetitle"><span>伤害占比'+(env?' · 环境 '+n(env/sim.total*100,1)+'%':'')+'</span><small id="dirty" class="'+(dirty?'visible':'')+'">配置已修改，请重新运行</small><span class="end">'+esc(resultCaption())+'</span></div><div class="bar">'+list.map(x=>'<span style="background:'+color(x.id)+';flex:'+x.value+'"></span>').join('')+(env?'<span style="background:#bcbdd7;flex:'+env+'" title="环境伤害 '+n(env)+'"></span>':'')+'</div><div class="legend" aria-label="按角色筛选行动">'+list.map(x=>'<button aria-pressed="'+(actor===x.uid)+'" title="'+esc(catalog[x.id].name)+' · '+n(x.value)+' 伤害" data-do="actor:'+x.uid+'">'+face(x.id)+'<span>'+esc(catalog[x.id].name.replace(' LV.999',''))+'</span> <b style="color:'+color(x.id)+'">'+(sim.total?100*x.value/sim.total:0).toFixed(1)+'%</b><small class="shareNumber">'+n(x.value)+'</small></button>').join('')+'</div></div></section>'
}
const category=k=>['终结技','强化普攻','额外回合'].includes(k)?'gold':k==='欢愉技'||k==='阿哈时刻'||k==='时刻结束'?'lav':k==='敌方行动'?'red':k==='战技'||k==='追加攻击'?'blue':'mint'
const matches=r=>(actor==='全部'||actor===r.uid)&&(filter==='全部'||(filter==='可调整'?r.choices?.length:filter==='手动调整'?manualRow(r):filter==='有伤害'?r.damage>0:filter==='环境交互'?r.decisions?.some(environmentDecision):filter===r.kind))
function timeline(){
 const joy=hasJoy(runCfg)
 const tracked=Object.entries(sim.trackedInfo||{}).find(([,d])=>d.timeline)
 const heading=tracked?tracked[1].label:joy?'笑点':'能量'
 const title=tracked?heading+(tracked[1].cap?' · 上限 '+tracked[1].cap:''):joy?'笑点或爽点':'行动者行动后能量'
 const kinds=['全部','有伤害','可调整',...(sim.rows.some(manualRow)?['手动调整']:[]),...(sim.rows.some(t=>t.decisions?.some(environmentDecision))?['环境交互']:[]),...new Set(sim.rows.map(r=>r.kind))]
 const who=[...new Map(sim.rows.map(r=>[r.uid,r.actor]))]
 const options=(items,cur)=>items.map(([id,v])=>'<option value="'+esc(id)+'" '+(id===cur?'selected':'')+'>'+esc(v)+'</option>').join('')
 const peak=sim.rows.reduce((v,r)=>Math.max(v,r.damage||0),1)
 const items=sim.rows.map((r,i)=>({r,i})).filter(({r})=>matches(r))
 return '<section class="panel timeline" data-long="'+(peak>=1e8)+'"><div class="sectionTitle">'+icon('ListOrdered',19)+'行动轴 <small class="count">'+items.length+'</small><div class="end filters">'+(priorOrders.length?btn('orderUndo','撤销上次调轴',icon('RotateCcw',15)):'')+'<label>'+icon('Users',14)+'<select aria-label="筛选行动者" id="who">'+options([['全部','全部单位'],...who],actor)+'</select></label><label>'+icon('ListFilter',15)+'<select aria-label="筛选动作" id="filter">'+options(kinds.map(k=>[k,k==='全部'?'全部行动':k]),filter)+'</select></label>'+btn('export','导入或导出行动轴 JSON',icon('FolderOpen',16))+'</div></div>'+
 '<div class="gridrow colTitle"><span>AV</span><span>行动</span><span>伤害</span><span title="剩余战技点">战技点</span><span class="resHeading" title="'+esc(title)+'">'+esc(heading)+'</span></div>'+
 '<div class="scroll rows" role="listbox" aria-label="行动轴">'+(items.map(({r,i})=>{
   const id=r.id
   const energy=()=>{
     const u=r.after.units.find(v=>v.uid===r.uid),v=r.before.units.find(v=>v.uid===r.uid)
     if(!u?.maxEnergy)return '<span class="res muted">—</span>'
     return '<span class="res '+(u.energy===v.energy?'':u.energy>v.energy?'up':'down')+'" title="'+n(v.energy,2)+' → '+n(u.energy,2)+'">'+n(u.energy,1)+'</span>'
   }
   const res=k=>{const v=r.after.shared[k],old=r.before.shared[k];return '<span title="'+n(old)+' → '+n(v)+'" class="res '+(old===v?'':old<v?'up':'down')+'">'+n(v,1)+(old===v?'':icon(old<v?'ArrowUp':'ArrowDown',11))+'</span>'}
   return '<button role="option" aria-selected="'+(i===sel)+'" class="gridrow act '+(r.uid==='stage'?'stageMarker':'')+'" data-do="sel:'+i+'" style="--c:'+color(id)+'"><span class="av" title="'+n(r.av,4)+' AV">'+r.av.toFixed(1)+(cyclesVisible()?'<small>'+r.round+' 轮</small>':'')+'</span><span class="who">'+actionFace(r)+'<span><strong>'+esc(r.label)+'</strong><small>'+esc(r.actor)+'<i class="'+category(r.kind)+'">'+esc(r.kind)+'</i>'+(manualRow(r)?'<i class="gold manualMark">手动</i>':r.choices?.length?'<span class="orderDot" title="本步可调整">'+icon('Pencil',11)+'</span>':'')+'</small></span></span><span class="dmg" style="--share:'+Math.max(0,100*(r.damage||0)/peak).toFixed(3)+'%">'+(r.damage?railNumber(r.damage):'—')+(r.hits.length?'<small class="hitCount">'+r.hits.length+' 段'+(runCfg.meanCrit?'':('<span> · '+r.hits.filter(h=>h.crit).length+' 暴击</span>'))+'</small>':'')+'</span>' +res('sp')+(tracked?res(tracked[0]):joy?res('joy'):energy())+'</button>'
 }).join('')||'<div class="empty">当前条件下没有行动</div>')+'</div></section>'
}
function diff(r){
 const out=[]
 const add=(key,name,x=0,y=0,digits=1)=>{
   if(Math.abs(x-y)<(digits>1?1e-8:.00001))return
   out.push('<div class="diff"><span>'+esc(name)+'</span><span>'+n(x,digits)+icon('ArrowRight',13)+'<b>'+n(y,digits)+'</b><em class="'+(y>x?'up':'down')+'">'+(y>x?'+':'−')+n(Math.abs(y-x),digits)+'</em></span></div>')
 }
 const mainKeys=['sp','joy','asc','sharedShield']
 for(const k of new Set([...Object.keys(r.after.shared).filter(k=>k.startsWith('sr.')),...r.after.tracked||[]])){
   if(!mainKeys.includes(k))add(k,sim.trackedInfo?.[k]?.label||(k.startsWith('sr.')?k.slice(3).replace('.',' · '):k),r.before.shared[k],r.after.shared[k],6)
 }
 for(const k of mainKeys)add(k,k==='joy'&&r.after.shared.asc?'爽点':K[k],r.before.shared[k],r.after.shared[k])
 r.after.units.forEach((u,i)=>{
   const old=r.before.units[i],pre=u.uid===r.uid?'':u.name.split(' ')[0]+' · '
   for(const k of ['energy','hp','shield'])add(k,pre+(k==='hp'?'生命':K[k]),old[k],u[k])
   for(const k of new Set(['good','barrier',...Object.keys(catalog[u.id].fields),'追击进度']))add(k,pre+(catalog[u.id].fields[k]?.[0]||K[k]),old.state[k],u.state[k],catalog[u.id].fields[k]?.[2]||1)
 })
 return out.join('')||'<small class="muted">本次没有数值资源变动</small>'
}
function showHits(r){
 const groups={}
 r.hits.forEach((h,i)=>{(groups[(r.attacks.length>1?'#'+(h.attack||'–')+' ':'')+h.name+' · '+h.type]??=[]).push({...h,i})})
 const list=Object.entries(groups).map(([k,arr])=>'<details><summary>'+icon('ChevronRight',14)+'<span>'+esc(k)+'</span><small>×'+arr.length+'</small><b>'+n(arr.reduce((v,h)=>v+h.value,0))+'</b></summary>'+arr.map(h=>'<button class="hit" data-do="hit:'+h.i+'"><small>#'+(h.i+1)+'</small>'+esc(h.target)+(h.crit?'<i class="gold">暴击</i>':'')+'<b>'+n(h.value)+'</b>'+icon('ChevronRight',13)+'</button>').join('')+'</details>').join('')
 return list
}
function resultView(r){
 const cr=r.hits.filter(h=>h.crit).length
 const gains=(list,title)=>list?.length?'<details class="gainList"><summary>'+icon('ChevronRight',14)+title+' · '+list.length+' 项</summary><div class="effectBody">'+list.map(g=>'<p>'+esc(effectUnit(r.before,g.unit)?.name)+' · '+esc(g.source)+'<br>'+n(g.base,3)+(g.fixed?'　固定回能':' × '+n(g.rate*100,3)+'%')+'　实得 +'+n(g.actual,4)+'（'+n(g.before,3)+' → '+n(g.after,3)+'）</p>').join('')+'</div></details>':''
 const opening=(r===sim.rows[0]?gains(sim.openingGains,'入场回能'):'')+gains(r.gains,'本次回能')
 const shield=r.after.foes.find(e=>e.state?.shieldStage==='active'||e.state?.shieldStage==='pending'||e.state?.shieldStage==='spent'&&r.before.foes.some(v=>v.uid===e.uid&&v.state?.shieldStage==='active'))
 return stageProgress(r)+orderNotes(r)+decisionView(r)+(shield?barrierInfo(shield):'')+(r.cause?'<div class="trigger">额外回合来源　'+esc(r.cause)+'</div>':'')+'<h4>资源变化</h4>'+diff(r)+opening+srLocations(r)+(r.hits.length?'<h4>伤害明细 <small>'+r.hits.length+' 段 · '+(runCfg.meanCrit?'暴击期望':cr+' 暴击')+'</small></h4>'+showHits(r):'')+
 (r.trace.length?'<h4>结算记录</h4>'+r.trace.map(e=>'<div class="trace">'+esc(e.text)+'</div>').join(''):'')+
 '<h4>敌方状态</h4>'+r.after.foes.map(foeStatus).join('')
}
function stateView(r){
 const a=r.before.units[viewer],u=r.after.units[viewer]
 const line=(key,x,y,k='')=>'<div class="triple"><span>'+esc(key)+'</span><span>'+esc(x)+k+'</span><b class="'+(x!==y?'change':'')+'">'+esc(y)+k+'</b></div>'
 return '<div class="pickunit">'+r.after.units.map((p,i)=>btn('viewer:'+i,p.name,face(p.id),'icon '+(i===viewer?'focus':''))).join('')+btn('jumpEffects','定位状态效果','效果 ↓','link end jumpEffects')+'</div><div class="triple hd"><strong>'+esc(u.name)+'</strong><span>行动前</span><span>行动后</span></div>'+
 [...new Set([...Object.keys(a.state),...Object.keys(u.state)])].filter(k=>typeof u.state[k]==='number'||typeof a.state[k]==='number').map(k=>line(catalog[u.id].fields[k]?.[0]||effectLabel(k),n(a.state[k],catalog[u.id].fields[k]?.[2]||2),n(u.state[k],catalog[u.id].fields[k]?.[2]||2))).join('')+
 spriteView(r,a,u,line)+line('生命',n(a.hp),n(u.hp))+line('能量',n(a.energy,3),n(u.energy,3))+line('护盾',n(a.shield),n(u.shield))+
 [...new Set([...statKeys,...Object.keys(a.stats),...Object.keys(u.stats)])].filter(k=>!['foxStacks','budStacks'].includes(k)).map(k=>line(effectLabel(k),n(a.stats[k]*(k==='rainbow'?100:1)||0,3),n(u.stats[k]*(k==='rainbow'?100:1)||0,3),pct(k))).join('')+
 effectBlock(r,u,a)+r.after.foes.map(e=>effectBlock(r,e,r.before.foes.find(t=>t.uid===e.uid))).join('')
}
function detail(){
 const r=sim.rows[sel]
 if(!r)return '<section class="panel detail"><div class="empty">尚无结算动作</div></section>'
 return '<section class="panel detail" style="--c:'+color(r.id)+'"><div class="sectionTitle">'+icon('Layers3',18)+'行动详情 '+editTrigger(r)+'<div class="end">'+btn('prev','上一个动作',icon('ChevronLeft',17))+'<small>'+String(sel+1).padStart(2,'0')+' / '+sim.rows.length+'</small>'+btn('next','下一个动作',icon('ChevronRight',17))+'</div></div>'+
 '<div class="focusart">'+actionArt(r)+'<div class="caption"><small><span>'+esc(r.actor)+'</span><i>'+esc(r.kind)+'</i></small><strong>'+esc(r.label)+'</strong><b>'+railNumber(r.damage)+'<small> 伤害</small></b></div></div>'+
 '<div class="tabs">'+['结算明细','属性状态','随机记录'].map((s,i)=>btn('tab:'+i,s,s,'tab '+(tab===i?'active':''))).join('')+'</div>'+
 '<div class="scroll record">'+[()=>resultView(r),()=>stateView(r),()=>'<h4>Seed '+esc(runCfg.seed)+'</h4>'+(r.rolls.map((x,i)=>'<div class="roll"><small>'+(i+1)+'</small><span>'+esc(x.label)+'</span><b>'+x.n.toFixed(5)+'</b></div>').join('')||'<p>本次行动没有随机判定</p>')][tab]()+'</div></section>'
}
function render(){
 title()
 $('#main').className=page
 if(page==='affinity'){affinityPage();return}
 if(page==='code'){codePage();return}
 if(page==='warehouse'){warehousePage();return}
 if(page==='stages'){stagePage();return}
 if(page==='relics'){workshopPage();return}
 $('#main').innerHTML=roster()+'<div class="results"><div class="resultHead">'+summary()+clearBanner()+'</div><div class="bodygrid">'+timeline()+detail()+'</div></div>'
 railPosition()
}
function select(i,scroll=false){
 if(i<0||i>=sim.rows.length)return
 sel=i;viewer=Math.max(0,sim.rows[i].after.units.findIndex(u=>u.uid===sim.rows[i].uid))
 railPosition()
 $$('.act').forEach(t=>t.setAttribute('aria-selected',t.dataset.do==='sel:'+sel))
 $('.detail').outerHTML=detail()
 if(scroll)$('.act[aria-selected="true"]')?.scrollIntoView({block:'nearest'})
 if(innerWidth<860&& !scroll){$('.detail').classList.add('open');$('.detail .sectionTitle').insertAdjacentHTML('beforeend',btn('back','关闭详情',icon('X')))}
}
const num=(name,label,v=0,min=0,max=99999,step='any')=>'<label class="field">'+esc(label)+'<input type="number" name="'+esc(name)+'" value="'+esc(v)+'" min="'+min+'" max="'+max+'" required step="'+step+'"></label>'
const checkbox=(name,label,v)=>'<label class="check"><input type="checkbox" name="'+esc(name)+'" '+(v?'checked':'')+'>'+esc(label)+'</label>'
function modal(name,html,fn,action='保存设置',affectsBattle=true){
 dialogSave=fn
 dlog.innerHTML='<form><div class="modalhead">'+esc(name)+btn('close','关闭',icon('X',20),'icon end')+'</div><div class="mbody">'+html+'</div><div class="modalfoot"><span id="errors"></span>'+btn('close','关闭',fn?'取消':'关闭','secondary')+(fn?'<button class="primary">'+action+'</button>':'')+'</div></form>'
 dlog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   try{if(fn){fn(new FormData(e.target));dlog.close();if(page==='sim'&&affectsBattle){changed();cfg.sp=Math.min(cfg.sp,openingCap(cfg));$('.setup').outerHTML=roster()}}}
   catch(err){dlog.querySelector('#errors').textContent=err.message}
 }
 if(!dlog.open)dlog.showModal();dlog.querySelector('.mbody').scrollTop=0
}
function advanced(){
 const k=cfg.rates,spark=cfg.team.some(u=>u.id==='1501'),wolf=cfg.team.some(u=>u.id==='1506')
 if(!spark&&!wolf)return
 modal('高级设置',checkbox('meanCrit','暴击取期望值（弹射与奖励仍按种子抽样）',cfg.meanCrit)+
   (spark?'<h4>火花 · 互动奖励 <i class="gold">考据模型</i></h4><p>每轮从 28 份礼物中不放回抽取，含 3 份红红火火。连续第 7 抽保底，抽中后计数归零。大奖耗尽时暂停计数。连空跨轮保留，初值在火花实例中修改，默认 4。首轮计数与重置时点仍待验证。</p><div class="formGrid">'+selectBox('model','抽取规则',{pool:'不放回',curve:'自定义曲线'},k.model)+num('pool','奖池总量',k.pool,20,100,1)+num('cap','单轮大奖数',k.cap,0,20,1)+num('pity','第几次保底',k.pity,1,100,1)+'</div><p>选择自定义曲线后按此前连空次数查表，最后一项重复使用，替代奖池和保底。填一个数即可使用固定概率。</p><label class="field">自定义条件概率 %<input name="curve" value="'+esc(k.curve.join(', '))+'"></label>':'')+
   (wolf?'<h4>银狼 · 盲盒相对权重 <i class="gold">首抽等权假设</i></h4><p>秘技固定开出怪味豆。结界按 100% → 20% → 4% 递减，下面只调整盒内奖励。抽中的一项下次沿用本轮档位调整后的权重 × 1%，另外两项恢复基础权重。</p><p>默认战技点 ≤ 1 时炸蛋 × 10，≥ 4 时 × 0.1。隐藏分 &lt; 60 时怪味豆 × 10，≥ 120 时 × 0.1。资源满时对应奖励改为 × 0.001。档位强度填 1 使用上述倍率，填 0 关闭该项调整。</p><div class="formGrid">'+[['sword','大剑'],['bomb','炸蛋'],['bean','怪味豆'],['lowSP','战技点档位强度'],['lowScore','隐藏分档位强度']].map(([x,v])=>num(x,v,k[x],0,100)).join('')+'</div>':''),f=>{
   const next={...k}
   for(const key of Object.keys(k))if(f.has(key))next[key]=key==='model'?f.get(key):+f.get(key)
   if(spark){
     const curve=f.get('curve').trim().split(/[，,\s]+/).filter(Boolean).map(Number)
     if(!curve.length||curve.some(v=>!Number.isFinite(v)||v<0||v>100))throw Error('概率范围为 0 到 100')
     next.curve=curve
   }
   if(wolf&&!(next.sword+next.bomb+next.bean))throw Error('权重不能全部为零')
   cfg.rates=next;cfg.meanCrit=f.has('meanCrit')
 })
}
function hitModal(i){
 const h=sim.rows[sel].hits[i]
 const vals=[['出手者',h.actor],['伤害来源',h.from],['采用面板',h.src],['目标',h.target],['类型',h.element+' · '+h.type],['所属攻击',h.attack?'#'+h.attack+' '+h.tag:'独立结算'],[hasJoy(runCfg)?'当段战技点 / 笑点':'当段战技点 / 能量',n(h.resources.sp)+' / '+n(hasJoy(runCfg)?h.resources.joy:h.resources.energy,1)],['面板攻 / 防 / 速',[h.stats.atk,h.stats.def,h.stats.spd].map(v=>n(v,2)).join(' / ')],['基础值',n(h.base,4)],['倍率',n(h.n*100,4)+'%'],...(h.type==='欢愉'?[['欢愉度',n(h.el,2)+'%'],['计入点数',h.points],['增笑',n(h.amplify,2)+'%']]:[]),['增幅',n(h.bonus,5)],['减防与无视防御合计',n(h.ign,3)+'%'],['防御乘数',n(h.def,5)],['抗性乘数',n(1-h.res/100,3)],['易伤乘数',n(1+h.vul/100,4)],['韧性乘数',h.tough],['独立倍率',n(h.mult,3)],...(h.mid?[['其中 · 中盘最终伤害','+'+h.mid+'%']]:[]),['实际扣血',n(h.taken,2)],...(h.negated!=null?[['屏障抵挡',n(h.negated,2)]]:[]),...(h.absorbed!=null?[['护盾抵挡',n(h.absorbed,2)]]:[]),...(h.locked?[['锁血拦截',n(h.locked,2)]]:[]),...(h.shieldTaken!=null?[['血脑屏障倍率',h.type==='欢愉'?'1':'0.25'],['屏障损耗',n(h.shieldTaken,2)],['破盾流失 · 不计伤害',n(h.mechanicLoss,2)]]:[]),...(h.debtAdded?[['新增欢愉负债',n(h.debtAdded,2)]]:[]),...(h.suppression?[['压制流失 · 不计伤害',n(h.suppression,2)]]:[]),...(h.roll===null?[]:[['暴击抽样 / 暴击率',n(h.roll*100,3)+'% / '+n(h.cr,3)+'%'],['暴击伤害',n(h.cd,2)+'%']]),[runCfg.meanCrit?'期望暴击乘数':'暴击乘数',n(h.factor,5)]]
 const attack=sim.rows[sel].attacks.find(a=>a.id===h.attack)
 const eventInfo=attack?'<h4>这次攻击内的资源变化</h4>'+diff({...attack,uid:h.owner}):''
 const local=Object.entries(h.resources).filter(([k,t])=>typeof t==='number'&&!['joy','sp'].includes(k)).map(([k,t])=>'<div class="diff">'+text(catalog[runCfg.team[+h.owner.slice(1)]?.id]?.fields[k]?.[0]||sim.trackedInfo?.[k]?.label||K[k]||k,n(t,3))+'</div>').join('')
 modal('第 '+(i+1)+' 段 · '+h.name,'<div class="formula">'+n(h.value,2)+'<small> 伤害</small></div>'+vals.map(([x,v])=>'<div class="diff">'+text(x,v)+'</div>').join('')+eventInfo+'<h4>出伤时的个人资源</h4>'+local+'<p>结算保留内部精度，界面按显示位数取整。</p>')
}
function help(){
 modal('机制说明','<h4>清场用时</h4>'+medalLegend()+'<p>全灭模式按普通王棋分档，超过第 6 轮显示灰色。T 表示已经过去的完整轮数。用时为累计行动值，余量取最后一轮的倒计时。首轮用时不超过 50 AV 会加上闪电。点击用时栏定位最后一击。</p><h4>关卡与轮次</h4><p>在关卡仓库管理敌方、初始资源和结束条件。异相首轮 300 AV，混沌和虚构首轮 150 AV，后续每轮 100 AV。混沌换波重置当前轮和单位行动条，异相与虚构保留进度。转阶段及污染回复不计击败。选择全灭时超过目标轮数会继续试算并标记超时。</p><h4>怎么读这条轴</h4><p>选择任一动作可查看它前后的资源、属性、敌方剩余生命和所有随机记录。展开伤害明细再点一段可复核乘数。概览按实际伤害来源归属，行动行合计包含同一次操作中触发的附伤。</p><h4>自动决策</h4><p>策略模式由角色脚本决定是否保留终结技、刷新状态或节省战技点，目前针对艾莲、耀嘉音、晴歌与藿藿。支持在零号连线提供的额外回合前插入耀嘉音终结技。其余角色沿用基础逻辑，清空队列后按站位开大，常规动作优先强化普攻、战技、普攻。可在「自动战斗」选择辅助目标及环境交互。火花先花爆点，本轮最多互动 20 次。</p><h4>可复现的随机</h4><p>相同脚本、参数、站位和 Seed 会生成相同的暴击、弹射、互动和盲盒。使用模拟器自己的伪随机数流，无法由游戏结果反推原种子。火花按 28 份中 3 份大奖的不放回模型，连续未中计数跨轮继承。初始计数和保底重置细节有不确定性。银狼盲盒的具体奖励权重为估计。详见高级设置。</p><h4>当前覆盖范围</h4><p>预设开启全部仓库技和可用秘技。光锥、遗器与额外增幅共同计算属性。内置 '+Object.keys(kits).length+' 位角色的 0 至 6 魂配置、'+Object.keys(cones).length+' 张光锥和 '+Object.keys(relics).length+' 套遗器。三魂与五魂按角色加级。仓库可查各魂与装备效果，脚本页可查具体简化项。关卡仓库支持多波与多阶段。训练靶默认受击回能 5。归寂使用独立脚本，普通招式回能 10，好戏开场回能 20。王棋的掷骰、引爆和亚婆离的幻身策略可在敌人编辑中设置。标有 WIP 的敌人仍在制作中，展开关卡的「机制覆盖」查看各自缺项。击杀默认回能 10，虚构为 5。可在关卡仓库修改或对敌人单独设置。圣婴的抓人、轮盘与转阶段由关卡脚本结算，训练场的静态神颅仅用于面板试算。多波续击、异常状态和同帧优先级只覆盖部分情形。虚数击破、冻结等按简化规则。部分多段直伤按一次命中结算。</p><h4>新队伍与适用范围</h4><p>水砂的热意、艾莲和耀嘉音的连线、姬子的助战技、死龙自爆和超击破均可在行动轴展开。记忆队采用固定赐福顺序。艾莲与耀嘉音采用 4.7.55 测试数据，连线普攻按 4.7.54 规则不回战技点。默认试算面板为参考值，单次结果不能用来比较队伍强弱。</p><h4>技能与考据</h4><p><a href="https://hsr.nanoka.cc/character" target="_blank" rel="noreferrer">Nanoka 4.7.55 角色资料</a> · <a href="https://www.bilibili.com/video/BV1RBPZzjE7Z/" target="_blank" rel="noreferrer">火花保底考据</a> · <a href="https://www.reddit.com/r/SparkleMains/comments/1ry0u9m/weve_got_the_real_odds_for_sparxies_skill_btw_see/" target="_blank" rel="noreferrer">28 份奖池</a> · <a href="https://forum.gamer.com.tw/Co.php?bsn=72822&amp;sn=157051" target="_blank" rel="noreferrer">起始计数讨论</a> · <a href="https://wikiwiki.jp/star-rail/銀狼LV.999" target="_blank" rel="noreferrer">银狼盲盒</a> · <a href="https://srl.keqingmains.com/combat-mechanics/turn-order/turn-order-mechanics" target="_blank" rel="noreferrer">行动条</a></p><p>本地非官方机制研究工具。角色图片来自 Nanoka，原作素材归原权利方所有。</p>')
}
function download(name,t){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)
}
function storeAxisTeam(team){
 const list=shelf.slice()
 const signature=u=>JSON.stringify({...axisBuild(u),instance:''},(_,x)=>
   x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)
 for(const u of team){
   const known=getBuilds(u.id)
   if(known.some(v=>signature(v)===signature(u)))continue
   const v=structuredClone(u)
   v.key=crypto.randomUUID();v.revision=crypto.randomUUID()
   v.instance=v.instance.slice(0,48)
   for(let i=1;known.some(t=>t.instance===v.instance);i++)v.instance=u.instance.slice(0,38)+' · '+i
   list.push(v)
 }
 const count=list.length-shelf.length
 if(count)persist(list)
 return count
}
function compareAxisModal(result,comparison,apply){
 const {before,after,changes}=comparison
 const names={specialAttack:'同一时刻的特殊攻击',tail:'同一时刻的自动结算',targets:'命中目标',rng:'随机抽样',damage:'伤害',sp:'战技点',joy:'笑点',av:'行动值',round:'轮次'}
 const format=(key,value)=>{
   if(key==='tail'||key==='specialAttack')return value?value.actor+' · '+value.kind+' · '+format('damage',value.damage)+' 伤害':'无'
   if(key==='targets')return value.join('、')||'无'
   if(key==='rng')return value.length+' 次'
   return Number(value).toLocaleString('zh-CN',{maximumFractionDigits:5})
 }
 const lines=changes.slice(0,160).map(c=>{
   const row=c.field==='specialAttack'&&!c.after?null:result.rows[c.step-1]
   let detail=''
   if(c.field==='rng'){
     const pos=c.before.findIndex((v,i)=>v!==c.after[i])
     detail=' · 从第 '+((pos<0?c.before.length:pos)+1)+' 次开始变化'
   }
   return '<div class="axisDiff"><b>'+c.step+' · '+esc(row?.actor??c.before?.actor??'')+' · '+esc(row?.label??(c.field==='specialAttack'?'原轴特殊攻击':'原轴末尾'))+'</b><span>'+names[c.field]+'　'+esc(format(c.field,c.before))+' → '+esc(format(c.field,c.after))+detail+'</span></div>'
 }).join('')
 const delta=after.damage-before.damage
 modal('按原操作重算 · '+result.rows.length+' 步',
   '<div class="axisTop"><b>总伤害 '+format('damage',before.damage)+' → '+format('damage',after.damage)+'</b><small>变化 '+(delta>0?'+':'')+format('damage',delta)+'　·　'+before.av+' → '+after.av+' AV</small></div>'+
   '<p>已核对行动者、波次和每一步操作。'+(changes.some(c=>c.field==='specialAttack')?'同一时刻自动触发的特殊攻击有增减。':'')+''+(changes.some(c=>c.field==='tail')?'最后一击同一时刻的自动行动有变化。':'')+''+(changes.length?new Set(changes.map(v=>v.step)).size+' 步发生变化，共 '+changes.length+' 处。':'重算结果一致。')+'导入后可另行导出新轴，原文件保留。</p>'+
   lines+(changes.length>160?'<p>仅显示前 160 处变化。</p>':''),apply,'导入重算结果',false)
}
function axisModal(){
 const summary=runCfg.team.map(u=>'<div>'+face(u.id)+'<span><b>'+esc(catalog[u.id].name)+'</b><small>'+esc(u.instance)+' · '+u.rank+' 魂</small></span><span><b>'+esc(coneName(u))+(u.gear?.cone?' · 叠 '+u.gear.super:'')+'</b><small>'+u.pieces.filter(Boolean).length+' 件遗器 · '+Object.keys(u.bonus||{}).length+' 项额外增幅</small></span></div>').join('')
 modal('行动轴 · JSON','<div class="axisTop"><b>'+esc(axisStageName(runCfg))+'</b><small>Seed '+esc(runCfg.seed)+' · '+sim.rows.length+' 步 · '+(sim.orders?.applied.length||0)+' 条手动指令</small></div>'+
   '<div class="axisSquad">'+summary+'</div><p>导出包含角色实例、开局设置与操作。关卡按名称匹配，角色脚本和装备效果由本地加载。</p>'+
   '<div class="preset">'+btn('axisSave','导出已结算的行动轴',icon('Download')+'导出行动轴','primary')+'<label class="secondary">'+icon('Upload')+'导入 JSON<input type="file" id="axisFile" accept=".json,application/json" hidden></label></div>'+
   checkbox('axisStore','导入时将新实例另存到实例仓库',false)+
   checkbox('axisCompare','按原操作重算并对比差异',false)+
   '<p class="muted">默认逐步校验。改过脚本时可勾选重算，操作或时机对不上会在该步停下。</p>'+
   '<details class="axisHint"><summary>只写阵容和关卡也能开战</summary><p>完整行动轴会逐步复核。下面的简写会按默认配装开始新模拟，角色可以写名称或编号。用 instance 指定已有实例名。</p><pre>'+esc(JSON.stringify({stage:'三目标训练',seed:'97',team:['艾莲',{id:'1515',rank:2},'藿藿']},null,2))+'</pre></details>'+
   btn('axisDebug','保存完整结算数据','导出逐段调试记录','link'))
}
function fileModal(){
 modal('模拟配置','<p>配置包括编队、初始资源、敌人、随机参数和 Seed。自编角色脚本需单独保存和加载。</p><div class="preset">'+btn('save','导出配置',icon('Download')+'导出配置','secondary')+'<label class="secondary">'+icon('Upload')+'加载配置<input type="file" id="configFile" accept=".json" hidden></label></div>')
}
const modules={'autoplay.js':'自动战斗','planner.js':'成绩推演','orders.js':'行动选择','Enemies/503501202.js':'敌人 · 圣婴','rules.js':'角色与奇缘规则','Enemies/5034010.js':'敌人 · 亚婆离','Enemies/knights.js':'敌人 · 骑士','season.js':'当期关卡','relics.js':'遗器生成','Enemies/801503006.js':'敌人 · 归寂','stages.js':'关卡数据','encounters.js':'关卡效果','engine.js':'行动与伤害','elation.js':'欢愉命途','equipment.js':'光锥与遗器','instances.js':'实例与换装'}
// An SRE file is compiler input. Keep it separate from the optional trusted
// JavaScript extension list, including when a project shadows a builtin id.
let sourceRole,sourceSearch=''
function roleDocument(r){
 const project=srLibrary.find(p=>p.ids.includes(r.id))
 const file=project?r.sourceFile:DATA.nativeRoles?.[r.id]
 const value=(project?.files??DATA.srNative)?.[file]
 if(typeof value==='string')return {file,value,project}
}
function codePage(shared){
 const scroll=$('.scriptList')?.scrollTop||0
 const team=cfg.team.map(u=>u.id)
 const slot=id=>team.includes(id)?team.indexOf(id):team.length
 const docs=Object.values(catalog).filter(r=>roleDocument(r)).sort((x,y)=>slot(x.id)-slot(y.id))
 if(sourceRole!==null&&!docs.some(r=>r.id===sourceRole))sourceRole=docs[0]?.id
 const r=catalog[sourceRole],doc=!shared&&r&&roleDocument(r)
 const title=shared||doc?.file||chosenFile
 const button=doc?btn('srEdit:'+r.id,'在工坊编辑 '+r.name,icon('FileCode2')+'在工坊编辑','primary'):
   !shared?btn('apply','加载脚本',icon('Play')+'加载脚本','primary'):''
 const sourceRows=docs.map(x=>{
   const {file,project}=roleDocument(x)
   const hint=project?'本地':team.includes(x.id)?'出战':''
   return btn('roleSource:'+x.id,x.name+' · '+x.path+' · '+file,face(x.id)+'<span>'+esc(x.name)+'<small>'+esc(x.path)+' · '+esc(file)+'</small></span>'+(hint?'<i>'+hint+'</i>':''),'source srRoleSource'+(doc&&x.id===r.id?' active':''))
 }).join('')
 $('#main').innerHTML='<aside class="panel scriptList"><div class="sectionTitle">'+icon('Braces')+'角色脚本<small class="count">'+docs.length+'</small></div>'+
   '<div class="sourceTools"><input type="search" id="sourceSearch" aria-label="查找角色脚本" placeholder="角色、命途或编号" value="'+esc(sourceSearch)+'">'+
   btn('srIDE','打开星轨工坊',icon('Orbit',16),'icon')+'</div>'+
   '<details class="sourceRules"'+(shared?' open':'')+'><summary>公共规则</summary><div class="commonRules">'+Object.entries(modules).map(([file,label])=>btn('shared:'+file,label,label,'secondary '+(shared===file?'active':''))).join('')+'</div></details>'+
   '<details class="sourceRules"'+(!shared&&!doc?' open':'')+'><summary>JavaScript 扩展</summary>'+
   Object.keys(sources).map((k,i)=>{
     const ext=Object.values(catalog).find(r=>r.id===k.split('.')[0])||Object.values(catalog).find(r=>sources[k].includes("id:'"+r.id+"'"))
     return btn('source:'+i,k,face(ext?.id||k)+'<span>'+esc(ext?.name||k)+'<small>'+esc(k)+'</small></span>','source '+(!shared&&!doc&&k===chosenFile?'active':''))
   }).join('')+'<div class="preset">'+btn('example','新建 JS 示例',icon('Plus')+'新建示例','secondary')+'<label class="secondary">'+icon('Upload')+'导入 JS<input type="file" id="roleFile" accept=".js,.txt" hidden></label></div><p>只加载你信任的 JS。脚本在本地 Worker 执行，刷新后清除。</p></details>'+
   sourceRows+'<p id="noSources" hidden>没有符合条件的脚本</p></aside>'+
   '<section class="panel editor"><div class="sectionTitle">'+icon('FileCode2')+'<span id="fileName">'+esc(title)+'</span><div class="end">'+
   (!shared&&!doc?btn('api','JS 接口说明',icon('BookOpen')+'接口说明','link'):'')+btn('savecode','下载脚本',icon('Download')+'下载','link')+button+'</div></div>'+
   '<textarea spellcheck="false" id="src" aria-label="角色脚本源码"></textarea><div class="codefoot" id="errors"></div></section>'
 const input=$('#sourceSearch')
 input.oninput=()=>{
   sourceSearch=input.value
   const q=sourceSearch.trim().toLowerCase()
   let shown=0
   for(const row of $$('.srRoleSource')){
     row.hidden=!row.title.toLowerCase().includes(q)
     if(!row.hidden)shown++
   }
   $('#noSources').hidden=!!shown
 }
 input.oninput()
 $('.scriptList').scrollTop=scroll
 const src=$('#src')
 src.readOnly=!!(shared||doc)
 src.value=shared?DATA.engine.slice(...DATA.sections[shared]):doc?.value??sources[chosenFile]??DATA.example
 $('#errors').textContent=shared?'公共规则 · '+modules[shared]+'　只读，可下载源文件。':
   doc?r.name+' · '+(doc.project?'本地项目':'内置角色')+'　'+(r.coverage||'保存到工坊的项目会在这里同步更新。'):
   '新建 JS 扩展请使用独立编号。编辑内置角色请在星轨工坊保存。'
 if(innerWidth<860&&shared)src.scrollIntoView({block:'center'})
}
function applyCode(){
 if($('#src').readOnly||sourceRole)return
 const updated={...sources,[chosenFile]:$('#src').value}
 exec('catalog',{},updated,({list})=>{
   const previous=Object.keys(catalog)
   const added=list.filter(r=>!previous.includes(r.id))
   if(added.length!==Object.keys(updated).length-Object.keys(sources).length||previous.some(id=>!list.some(d=>d.id===id)))return toast('每个文件需注册一个角色，内置角色请保留原 id')
   const oldCatalog=catalog
   catalog=Object.fromEntries(list.map(r=>[r.id,r]))
   const next=structuredClone(cfg)
   if(added.length){
     sources=updated
     searchText=''
     openLibrary(added[0].id)
     toast('新角色已加入仓库，出战队伍保持不变')
     return
   }
   for(const t of next.team){
     const old=oldCatalog[t.id],r=catalog[t.id]
     if(old){
      for(const key of Object.keys(r.traces||{}))if(t.traces[key]==null)t.traces[key]=r.traces[key]
      for(const key of Object.keys(r.stats))if(t.stats[key]===undefined)t.stats[key]=r.stats[key]
      for(const key of Object.keys(r.state))if(t.state[key]===undefined)t.state[key]=r.state[key]
     }
   }
   catalog=oldCatalog
   exec('simulate',{cfg:next},updated,({result})=>{
    catalog=Object.fromEntries(list.map(r=>[r.id,r]));sources=updated;cfg=next;runCfg=structuredClone(cfg);sim=result;sel=viewer=tab=0;dirty=false;actor=filter='全部';history.pushState(null,'','#sim');page='sim';render();toast('脚本已加载 · 试算完成')
   })
 })
}
function refreshTimeline(){
 $$('.legend [data-do^="actor:"]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.do==='actor:'+actor))
 $('.timeline').outerHTML=timeline()
 const first=sim.rows.findIndex(matches)
 if(first<0){sel=-1;railPosition();$('.detail').outerHTML=detail()}else if(!sim.rows[sel]||!matches(sim.rows[sel]))select(first)
}
function setNewCode(fn,content){
 sourceRole=null
 chosenFile=fn
 if(Object.hasOwn(sources,fn)&&sources[fn]!==content&&fn==='回响.js')chosenFile='新角色.js'
 codePage();$('#src').value=content
}
function replaceDetail(){const opened=$('.detail').classList.contains('open');$('.detail').outerHTML=detail();if(opened){$('.detail').classList.add('open');$('.detail .sectionTitle').insertAdjacentHTML('beforeend',btn('back','关闭详情',icon('X')))}}
document.addEventListener('toggle',e=>{
 if(!e.target.matches('details.effectCard'))return
 const section=e.target.closest('.effectList'),button=section?.querySelector('[data-do="expandEffects"]')
 if(button)button.textContent=section.querySelector('.effectCard:not([open])')?'全部展开':'全部收起'
},true)
document.addEventListener('click',e=>{
 const t=e.target.closest('[data-do]');if(!t)return
 const [op,arg,v]=t.dataset.do.split(':'),i=+arg
 if(op.startsWith('sr'))return srAction(op,arg)
 if(op.startsWith('squad'))return squadAction(op,arg,v)
 if(op.startsWith('order'))return orderAction(op,i,v)
 if(op.startsWith('aff'))return affinityAction(op,arg)
 if(op.startsWith('relic')){try{return relicAction(op,arg,v)}catch(err){return toast(err.message)}}
 if(op.startsWith('stage'))return stageAction(op,arg,v)
 switch(op){
 case 'page':navigate(arg);break
 case 'shuffle':newSeed();break
 case 'run':run();break
 case 'close':dlog.close();break
 case 'globalOptions':globalOptions();break
 case 'global':{
   const on=!globalEnabled(cfg,arg,catalog)
   ;(cfg.globalSkills??={})[arg]=on
   changed()
   if(page==='sim'){$('.globalRow').outerHTML=globalRow();run()}
   else{t.outerHTML=globalButton(arg,true);toast(shortGlobal(arg)+'仓库技已'+(on?'开启':'关闭')+' · 应用于本场配置')}
   break
 }
 case 'more':advanced();break
 case 'help':help();break
 case 'pick':importModal(i);break
 case 'pickRole':importModal(pickIndex,arg);break
 case 'importBuild':{
   const team=cfg.team.slice(),v=getBuilds(pickId)[i]
   team[pickIndex]=battleCopy(v,team[pickIndex]);commitLineup(team)
   toast('已导入 '+catalog[v.id].name+' · '+v.instance)
   break
 }
 case 'goLibrary':dlog.close();searchText='';openLibrary(arg,cfg.team[pickIndex]?.id===arg?keyOf(cfg.team[pickIndex]):null);break
 case 'autoPlan':autoPlan();break
 case 'critMode':cfg.meanCrit=!cfg.meanCrit;changed();$('.setup').outerHTML=roster();run();break
 case 'resources':battleResources();break
 case 'tech':techModal();break
 case 'techSet':cfg.team.forEach((u,i)=>{const el=dlog.querySelector('[name=t'+i+']');el.checked=!el.disabled&&(arg==='all')});break
 case 'libRole':if(arg!==warehouseId)discardIfNeeded(()=>openLibrary(arg));break
 case 'batch':equipAll(arg);break
 case 'compare':compare();break
 case 'build':{
   const k=keyOf(getBuilds(warehouseId)[i])
   if(k!==selectedKey||editingNew)discardIfNeeded(()=>openLibrary(warehouseId,k))
   if(innerWidth<860&&!dlog.open)$('#instanceEditor').scrollIntoView({block:'start'})
   break
 }
 case 'newBuild':discardIfNeeded(()=>openLibrary(warehouseId,selectedKey,true));break
 case 'revertBuild':openLibrary(warehouseId,selectedKey);break
 case 'duplicate':{
   const form=$('#instanceEditor')
   if(form.reportValidity()){form.copyRequested=true;form.requestSubmit()}
   break
 }
 case 'importShelf':discardIfNeeded(()=>$('#shelfFile').click());break
 case 'removeBuild':{
   const a=shelf.find(v=>v.key===selectedKey)
   if(a)modal('删除实例','<p>删除「'+esc(a.instance)+'」的仓库记录。已导入的出战副本会保留。</p>',()=>{persist(shelf.filter(v=>v.key!==a.key));openLibrary(warehouseId)},'删除')
   break
 }
 case 'saveShelf':download('实例仓库.json',JSON.stringify(shelf,null,2));break
 case 'reset':modal('还原默认配置','<p>恢复默认四人编队、初始资源、训练目标和种子，保留已加载的角色脚本。</p>',()=>{cfg=fresh();title()},'还原');break
 case 'file':fileModal();break
 case 'save':download('开局配置.json',JSON.stringify(cfg,null,2));break
 case 'goldInfo':showTeamGold();break
 case 'team':teamModal();break
 case 'actor':actor=actor===arg?'全部':arg;filter='全部';refreshTimeline();break
 case 'jumpLast':{
   if(actor!=='全部'||filter!=='全部'){actor=filter='全部';refreshTimeline()}
   const last=sim.rows.findLastIndex(r=>r.uid!=='stage')
   if(last>=0){select(last);$('.act[aria-selected="true"]')?.scrollIntoView({block:'nearest'})}
   break}
 case 'sel':select(i);break
 case 'prev':case 'next':{
  let step=op==='next'?1:-1,j=sel+step
  while(sim.rows[j]&&!matches(sim.rows[j]))j+=step
  if(sim.rows[j]){let opened=$('.detail').classList.contains('open');select(j,true);if(opened){$('.detail').classList.add('open');replaceDetail()}}
  break}
 case 'jumpEffects':$('.effectList:not(.spritePanel .effectList)')?.scrollIntoView({block:'start'});break
 case 'expandEffects':{
   const cards=[...t.closest('.effectList').querySelectorAll('details.effectCard')],open=cards.some(f=>!f.open)
   for(const card of cards)card.open=open
   t.textContent=open?'全部收起':'全部展开';break
 }
 case 'tab':tab=i;replaceDetail();break
 case 'viewer':viewer=i;replaceDetail();break
 case 'back':$('.detail').classList.remove('open');break
 case 'hit':hitModal(i);break
 case 'export':axisModal();break
 case 'axisSave':{
   try{
     const axis=exportAxis(runCfg,sim)
     const restored=axisConfig(axis,allStages(),catalog)
     if(JSON.stringify(stageCopy(restored))!==JSON.stringify(stageCopy(runCfg)))throw Error('关卡仓库与出战副本不同，请先同步关卡再导出行动轴')
     download('行动轴-'+runCfg.seed+'.axis.json',JSON.stringify(axis))
   }catch(err){$('#errors').textContent=err.message}
   break
 }
 case 'axisDebug':download('调试记录-'+runCfg.seed+'.json',JSON.stringify({config:runCfg,...sim},null,2));break
 case 'shared':codePage(arg);break
 case 'roleSource':sourceRole=arg;codePage();if(innerWidth<860)$('#src').scrollIntoView({block:'center'});break
 case 'source':sourceRole=null;chosenFile=Object.keys(sources)[i];codePage();if(innerWidth<860)$('#src').scrollIntoView({block:'center'});break
 case 'example':setNewCode('回响.js',DATA.example);break
 case 'savecode':download($('#fileName').textContent,$('#src').value);break
 case 'apply':applyCode();break
 case 'api':modal('角色接口','<p>用 defineRole 注册 id、面板、普攻和可选技能。效果逻辑由普通 JavaScript 执行。新建示例附带一个独立的层数和追击实现。</p><h4>回调</h4><p>setup 初始化，modifiers 修改计算面板，on 响应事件。basic / skill / enhanced / ultimate 的 run 执行实际效果，ready 控制可用条件。choose 可以自定义通常回合决策。</p><h4>常用操作</h4><p>b.strike 包裹一次攻击，b.deal 结算一段伤害，b.enqueue 排入后续动作，b.advance 调整进度，b.extraTurn 插入回合。使用 b.random 取可复现随机数，u.state 保存战斗状态。u.rank、u.traces、u.gear 读取出战实例，maxRank 与 traces 指定可编辑范围。百分比属性以 100 为满值，伤害倍率以 1 为 100%。</p><h4>事件</h4><p>boot · turnStart · spent · ultimate · attackStart · damage · attackEnd · kill · break · beforeHurt · hurt · healed · turnEnd · joy · charged</p><p>详细签名和数据结构见源代码包内的接口说明。</p>');break
 }
})
document.addEventListener('input',e=>{if(e.target.id==='seed'){cfg.seed=e.target.value;changed()}})
document.addEventListener('change',async e=>{
 const t=e.target
 if(['killEnergy','hitEnergy'].includes(t.name)&&$('#energyHint')&&!t.closest('dialog'))$('#energyHint').textContent='击杀 '+stageDraft.killEnergy+'　受击 '+stageDraft.hitEnergy
 if(t.id==='filter'||t.id==='who'){if(t.id==='filter')filter=t.value;else actor=t.value;refreshTimeline()}
 if(t.id==='roleFile'&&t.files[0]){const f=t.files[0];if(!/\.(js|txt)$/i.test(f.name))return toast('请从 SRZ / SRE 入口导入规则');if(f.size>500000)return toast('脚本过大');setNewCode(f.name,await f.text())}
 if(['configFile','axisFile','shelfFile'].includes(t.id)&&t.files[0])try{
   if(t.files[0].size>16000000)throw Error('配置文件过大')
   const doc=JSON.parse(await t.files[0].text(),(k,v)=>{
     if(['__proto__','prototype','constructor'].includes(k))throw Error('无效的键')
     return v
   })
   const axis=t.id==='axisFile'||doc?.format==='ahalab.axis'||(t.id==='configFile'&&typeof doc?.stage==='string')
   const val=axis?axisConfig(doc,allStages(),catalog,getBuilds):doc
   const validBuild=v=>{
     if(v.pieces&&(!Array.isArray(v.pieces)||![0,6].includes(v.pieces.length)||!(v.pieces.every(x=>x===null||x?.subs&&checkPiece(x))||v.pieces.every(x=>typeof x?.notes==='string'&&[x.level,x.hp,x.atk,x.def].every(a=>Number.isFinite(a)&&a>=0)))))throw Error('遗器数据有误')
     if(v.weights&&!Object.entries(v.weights).every(([k,x])=>Object.hasOwn(subTable,k)&&Number.isFinite(x)&&x>=0))throw Error('词条权重有误')
     if(v.bonus&&!Object.entries(v.bonus).every(([k,x])=>amplifiers().includes(k)&&Number.isFinite(x)))throw Error('额外增幅数据有误')
     if(typeof v.id!=='string'||!Object.hasOwn(catalog,v.id))throw Error('请先加载相应的角色脚本')
     Object.assign(v,normalizeBuild(v))
     const r=catalog[v.id],nums=o=>o&&Object.values(o).every(Number.isFinite)
     if(typeof v.instance!=='string'||!v.instance.trim()||typeof v.tech!=='boolean'||!Number.isInteger(v.rank)||v.rank<0||v.rank>(r.maxRank??r.rank)||!nums(v.stats)||!nums(v.traces)||!(v.stats.spd>0&&v.stats.hp>0)||!v.state||!Number.isFinite(v.energy)||!Number.isFinite(v.hp)||v.hp<=0||v.hp>100||!v.gear||!Object.keys(r.fields).every(k=>Number.isFinite(v.state[k]))||!Object.entries(r.traces||{}).every(([k,m])=>Number.isInteger(v.traces[k])&&v.traces[k]>=1&&v.traces[k]<=m))throw Error('角色实例格式错误')
     const g=v.gear
     if(r.gear&&(!validCone(r,g)||
        !['outer','inner'].every((k,i)=>typeof g[k]==='string'&&(g[k]==='0'||Object.hasOwn(relics,g[k])&&(+g[k]>300)===!!i))))throw Error('装备数据无效')
     if(v.key&&typeof v.key!=='string')throw Error()
   }
   if(t.id==='shelfFile'){
     if(!Array.isArray(val))throw Error('需要仓库备份文件')
     const next=shelf.slice()
     for(const v of val){
       validBuild(v)
       if(!v.key||next.some(x=>x.key===v.key))continue
       const base=v.instance;let i=1
       while(next.some(x=>x.id===v.id&&x.instance===v.instance)||getBuilds(v.id).some(x=>x.instance===v.instance))v.instance=base+' · '+i++
       next.push(v)
     }
     const count=next.length-shelf.length;persist(next);openLibrary(warehouseId,selectedKey)
     toast('已新增 '+count+' 个实例')
   }else{
     if(!Array.isArray(val.team)||val.team.length<1||val.team.length>4||new Set(val.team.map(u=>u.id)).size!==val.team.length||!Array.isArray(val.enemies)||!val.enemies.length||val.enemies.length>5)throw Error('编队或敌人有误')
     val.team.forEach(validBuild)
     if(!['pool','curve'].includes(val.rates?.model)||!Number.isInteger(val.rates.pool)||val.rates.pool<20||!Number.isInteger(val.rates.pity)||val.rates.pity<1||typeof val.seed!=='string'||typeof val.preset!=='string'||!Array.isArray(val.rates?.curve)||!val.rates.curve.length||!val.rates.curve.every(v=>Number.isFinite(v)&&v>=0&&v<=100)||![val.sp,val.spMax,val.limit,val.shared.joy].every(Number.isInteger)||![...['cap','sword','bomb','bean','lowSP','lowScore'].map(k=>val.rates[k])].every(v=>Number.isFinite(v)&&v>=0)||val.spMax<1||val.limit>100000||val.limit<1||!val.enemies.every(e=>typeof e.name==='string'&&[e.hp,e.level,e.speed,e.tough,e.atk,...Object.values(e.res)].every(Number.isFinite)&&e.hp>0&&e.speed>0&&Array.isArray(e.weak)))throw Error('战斗配置无效')
     if(val.globalSkills&&Object.values(val.globalSkills).some(v=>typeof v!=='boolean'))throw Error('无效的仓库技配置')
     if(val.ahaReserve){
       const g=val.ahaReserve.gear
       if(!g||!cones[g.cone]||!Number.isInteger(g.super)||g.super<1||g.super>5)throw Error('无效的场外阿哈配置')
     }
     if(val.auto&&!axis)val.auto=autoSettings(val.auto)
     if(val.orders&&(!Array.isArray(val.orders)||val.orders.length>5000||val.orders.some((v,i)=>!Number.isInteger(v?.pos)||v.pos<0||i&&v.pos<=val.orders[i-1].pos||typeof v.key!=='string'||typeof v.value!=='string')))throw Error('手动指令格式错误')
     const imported=validateStage(stageCopy(val))
     if(axis){
       const status=dlog.querySelector('#errors')
       const saveInstances=dlog.querySelector('[name=axisStore]')?.checked
       const compare=!!doc.format&&!!dlog.querySelector('[name=axisCompare]')?.checked
       status.textContent=compare?'正在按原操作重算…':doc.format?'正在重放校验…':'正在补全实例并试算…';t.disabled=true
       exec('axis',{axis:doc,cfg:val,compare},sources,({cfg:next,result,comparison})=>{
         if(!dlog.open||!t.isConnected)return
         const apply=()=>{
           const note=saveInstances?' · 新增 '+storeAxisTeam(next.team)+' 个实例':''
           priorOrders.length=0;cfg=next;runCfg=structuredClone(cfg);sim=result
           stageDraft=null;stageDirty=dirty=false;sel=viewer=tab=0;actor=filter='全部'
           dlog.close();render();toast((comparison?'已导入重算结果 · '+result.rows.length+' 步':doc.format?'行动轴已导入 · '+result.rows.length+' 步核对一致':'已补全并模拟 · '+result.rows.length+' 步')+note)
         }
         if(comparison)return compareAxisModal(result,comparison,apply)
         try{apply()}catch(err){status.textContent=err.message;t.value='';t.disabled=false}
       },message=>{status.textContent=message;t.value='';t.disabled=false})
       return
     }
     priorOrders.length=0;cfg=loadStage(val,imported);stageDraft=null;dlog.close();render();run()
   }
 }catch(err){if(t.id==='shelfFile'){toast(err.message||'无法导入');t.value=''}else{t.value='';dlog.querySelector('#errors').textContent=err.message||'无效的配置文件'}}
})
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&e.target.id==='seed')run()
 if(dlog.open||page!=='sim'||e.target.matches('input,textarea,select'))return
 if(e.key==='Escape')$('.detail')?.classList.remove('open')
 if(['ArrowUp','ArrowDown'].includes(e.key)&&!$('.detail.open')){e.preventDefault();$('.detail [data-do="'+(e.key==='ArrowUp'?'prev':'next')+'"]')?.click()}
})
if(location.hash==='#sre')location.replace(studioLinks.workshop+'#ide')
else srBoot(resumeBattle())
