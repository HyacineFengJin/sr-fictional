// The selected draft is separate from both the library entry and the active combat snapshot.
const stageKey='star-lab:stages:1',templates=builtStages()
let customStages=[],stageDraft,stageDirty=false
const allStages=()=>[...templates,...customStages]
const isCustom=s=>customStages.some(t=>t.stageId===s.stageId)
const stageBy=id=>allStages().find(s=>s.stageId===id)
const freshStageId=()=>'custom-'+crypto.getRandomValues(new Uint32Array(2)).join('-')
try{
 for(const s of JSON.parse(localStorage.getItem(stageKey)||'[]'))if(/^custom-\d+-\d+$/.test(s.stageId))customStages.push(validateStage(stageCopy(s)))
}catch{}
function writeStages(list){
 try{localStorage.setItem(stageKey,JSON.stringify(list))}catch{throw Error('无法写入本地仓库，请检查浏览器存储权限')}
 customStages=list
}
const ruleInfo={...importedRules,
 balanceHard:'开局损失生命上限的 70%。最快两人速度降低 20%，最慢一人速度提高 15%。敌人初始 20 层鳞甲，每层减伤 3%，每受一次攻击减少一层。首领转阶段时重置。',
 balance:'开局损失生命上限的 50%。最快角色速度降低 20%，最慢角色速度提高 15%。',
 steady:'开局损失生命上限的 50%。我方造成和受到的伤害均降低 10%。',
 aa1202:'先行版忘却 · 忆灵暴击伤害降低 150%。按忆灵技或忆灵伤害标志判定，正式服待核。',
 moc1037:'普攻增伤 50%，每次普攻累积 1 段，最多 15 段。新轮随机造成真实伤害。分档比例与重置按近似处理。',
 pf2028:'消灭敌人获得 1 笑点，击杀回能 5。按表补位，第二、三波击败主怪换波。时刻结束时以首位参演者面板近似 15 段虚数欢愉伤害。暂未模拟战意汹涌与计分。',
 as3022:'战技易伤 25%，欢愉易伤 15%。击破时全队解控并补满常规能量。未模拟召唤、特殊充能与计分。',
 blood:'我方目标回合开始损失 500 生命，可能退场。',
 armor:'开场 20 层，每层减伤 2%。每次受攻击后减一层，首领换阶段重置。',
 iron:'锁定韧性，击破伤害降低 50%。我方治疗量降低 70%。',
 king:'开局损失生命上限的 50%。敌方攻击后，受击目标行动延后 5% 或 10%。',
 hard:'开局损失生命上限的 70%。敌方攻击后，受击目标行动延后 5% 或 20%。'
}
const quadrantInfo={cleanup:'普攻伤害全属性抗性穿透 +60%，转化饕噬效率等同欢愉伤害。数值按先行版攻略。',laugh:'欢愉度 +50%，每次时刻首次参演时获得 10 笑点。',lead:'首位角色战技与终结技抗性穿透 +50%。',joy:'每名角色首次施放终结技获得 30 笑点。欢愉角色攻击后破空斩充能 2%，仅记录充能。',ult:'我方首个回合开始时全队固定恢复 25% 能量。战技和终结技增伤 40%。',anvil:'获得其他队友的治疗或护盾时，获得 25% 减伤与 20% 全属性抗性穿透，持续两回合。'}
const endLabel=s=>s.finish==='clear'?'全灭敌方':s.finish==='rounds'?s.rounds+' 轮':n(s.limit)+' AV'
const baseHealth=s=>stageWaves(s).flat().reduce((a,e)=>a+phaseLife(e).reduce((x,y)=>x+y,0),0)
const shortHp=hp=>hp>=1e8?n(hp/1e8,2)+' 亿':hp>=10000?n(hp/10000,1)+' 万':n(hp)
const stageMeta=s=>'Lv. '+Math.max(...stageWaves(s).flat().map(e=>e.level))+' · '+stageWaves(s).length+' 波 · '+endLabel(s)
const modeColor={od:'#84e5d5',aa:'#ffbd80',moc:'#b7a0ff',pf:'#5de2c9',as:'#ff89a1',free:'#85c8ff'}
const modeLogo=m=>m==='od'?odysseyMark:DATA.modes[m]?'<span class="modeLogo" style="--em:'+modeColor[m]+';--logo:url('+DATA.modes[m]+')" aria-hidden="true"></span>':icon('Target',21)
const stageIcon=s=>modeLogo(s.mode)
function stageSummary(){
 const saved=stageBy(cfg.stageId)
 const updated=saved&&JSON.stringify(stageCopy(saved))!==JSON.stringify(stageCopy(cfg))
 return '<div class="sectionTitle divider">'+icon('Crosshair',18)+'出战关卡'+btn('stageManage','管理当前关卡','管理'+icon('ChevronRight',14),'link end')+'</div>'+
 '<button class="enemy" data-do="stagePick" aria-label="从关卡仓库导入"><span class="eicon">'+stageIcon(cfg)+'</span><span><strong>'+esc(cfg.preset)+'</strong><small>'+stageMeta(cfg)+'</small></span>'+icon('ChevronsUpDown',16)+'</button>'+
 '<div class="stageBrief"><div><span>'+(aaPeriod(cfg)?periodNumber(aaPeriod(cfg))+' · '+arbitrationNames[aaPeriod(cfg)]:cfg.mode==='od'?'我见奇旅 · 试算':roundModes[cfg.mode])+'</span><b>'+(!saved?'独立副本':updated?(isCustom(cfg)?'仓库有更新':'本场已调整'):cfg.rule==='none'?'':ruleLabels[cfg.rule])+'</b></div>'+
 '<div><span>战技点 '+cfg.sp+' / '+openingCap(cfg)+'</span>'+(hasJoy(cfg)?'<span>笑点 '+cfg.shared.joy+'</span>':'')+(cfg.team.some(u=>['1501','1506'].includes(u.id))?btn('more','高级设置',icon('Settings2',14)+'高级','link'):'')+'</div></div>'
}
const aaPeriod=s=>Number(/^aa(\d+)-/.exec(s?.stageId)?.[1]||0)
const aaEditions=[...new Set(templates.map(aaPeriod).filter(Boolean))].sort((a,b)=>b-a)
const latestAA=aaEditions[0]
const periodNumber=n=>String(n).padStart(3,'0')
const editionLabel=n=>'第 '+periodNumber(n)+' 期 · '+(arbitrationNames[n]||'异相仲裁')
const periodCaption=n=>periodNumber(n)+'　'+(arbitrationNames[n]||'异相仲裁')+(n===latestAA?' · 最新':'')
const editionOf=s=>Number(/^(?:moc|pf|as)(\d+)-/.exec(s.stageId)?.[1]||0)
const aaList=n=>templates.filter(s=>aaPeriod(s)===n)
function periodMenu(n,picker){
 return '<label class="periodMenu">'+icon('CalendarRange',14)+'<select data-aa-edition="'+(picker?'picker':'shelf')+'" aria-label="异相仲裁期数">'+aaEditions.map(t=>'<option value="'+t+'" '+(t===n?'selected':'')+'>'+periodCaption(t)+'</option>').join('')+'</select></label>'
}
document.addEventListener('change',e=>{
 const el=e.target
 if(!el.dataset.aaEdition)return
 const period=+el.value
 if(el.dataset.aaEdition==='picker'){
   const node=el.closest('.modeGroup')
   const box=document.createElement('div')
   box.innerHTML=stageList(true,period)
   node.replaceWith(box.querySelector('.modeGroup'))
   return
 }
 const previous=aaPeriod(stageDraft)||latestAA
 const ix=aaList(previous).findIndex(t=>t.stageId===stageDraft.stageId)
 el.value=String(previous)
 const choices=aaList(period)
 discardStage(()=>chooseStage(choices[Math.min(Math.max(0,ix),choices.length-1)]))
})
const odysseyGuides=new Map(additions.flatMap(p=>(p.stages||[]).filter(s=>s.mode==='od').map(s=>[s.stageId,{...s.guide,title:p.title}])))
const odysseyMark='<span class="odMark" aria-hidden="true"><svg viewBox="0 0 48 48" fill="none"><circle cx="24" cy="24" r="17" stroke="currentColor" stroke-width="2" stroke-dasharray="19 7.7" transform="rotate(14 24 24)"/><path fill="currentColor" d="m24 0 3 12-3-2-3 2Zm0 48-3-12 3 2 3-2ZM0 24l12-3-2 3 2 3Zm48 0-12 3 2-3-2-3Z"/><path stroke="currentColor" stroke-width="2.6" d="m10 38 9-19L38 10 29 29Z"/><path d="M10 38 19 19l10 10Z" fill="currentColor"/><circle cx="24" cy="24" r="3" fill="#19232c" stroke="currentColor" stroke-width="1.4"/></svg></span>'
function journeyList(list,current,row){
 const pf=templates.filter(t=>t.mode==='pf').sort((a,b)=>editionOf(b)-editionOf(a))
 const past=pf.filter(t=>t.stageId.split('-')[1]!=='4')
 const historical=pf.find(t=>t.stageId===current),active=historical||list.find(t=>t.stageId===current)
 const trials=list.filter(s=>s.stageId.includes('-f')),route=list.filter(s=>!trials.includes(s))
 const fold=(label,items,expanded,extra='',cls='')=>'<details class="lowerFloors '+cls+'" '+(expanded?'open':'')+'><summary>'+icon('ChevronRight',13)+label+'</summary>'+items.map(row).join('')+extra+'</details>'
 const subtitle=historical?'已选往期 · 虚构叙事':(odysseyGuides.get(list[0]?.stageId)?.title||'逆旅模式')+' · 试算'
 return '<details data-mode="od" class="modeGroup odGroup '+(active?'chosen':'')+'" style="--em:'+modeColor.od+'" '+(active?'open':'')+'><summary>'+odysseyMark+'<span><strong>我见奇旅</strong><small>'+esc(subtitle)+'</small></span>'+icon('ChevronRight',16)+'</summary><div class="modeRows">'+
   trials.map(row).join('')+fold('旅途 · 已收录 '+route.length+' 关',route,route.includes(active))+
   fold(modeLogo('pf')+'往期 · 虚构叙事',pf.filter(s=>!past.includes(s)),historical,past.length?fold('其余楼层 · 1 – 3 层',past,past.includes(active)):'','odPast')+'</div></details>'
}
function journeyNotice(s){
 if(s.mode!=='od')return ''
 const info=odysseyGuides.get(s.stageId)
 return '<div class="odNotice"><div><b>试算 · '+esc(info?.tag||'自定义')+'</b>'+
 (info?'<a target="_blank" rel="noreferrer" href="https://t.me/cyrleak/'+Number(info.post)+'">敌人手册 ↗</a>':'')+
 btn('stageRescale','调整全关敌方生命值',icon('SlidersHorizontal',14)+'调整生命','link end')+'</div>'+
 '<p>按手册可见图标各放一只，生命取常规模板。实战倍率、数量、站位、阶段和限时待核。'+esc(info?.note||'')+'</p></div>'
}
function rescaleStage(s){
 modal('调整全关敌方生命值','<p>按当前各波、各阶段的生命值相乘。只修改关卡草稿。</p><label class="field">生命倍率<input type="number" name="scale" value="1" min="0.001" max="1000" step="any" required></label>',f=>{
   const scale=+f.get('scale'),next=stageCopy(s)
   for(const enemy of stageWaves(next).flat())for(const e of [enemy,...(enemy.reserve||[])]){
     e.hp*=scale
     if(e.bars)e.bars=e.bars.map(h=>h*scale)
   }
   stageDraft=validateStage(next);dirtyStage();stagePage(true)
 },'应用',false)
}
function stageList(picker=false,displayPeriod){
 const current=(picker?cfg:stageDraft)?.stageId
 const period=displayPeriod||(!picker&&aaPeriod(stageDraft))||latestAA
 const row=s=>{
   const active=current===s.stageId,parts=s.preset.split(' · '),season=/^(moc|pf|as)\d/.test(s.stageId)
   const title=season?(templates.some(t=>t.mode===s.mode&&t.preset.split(' · ')[0]!==parts[0])?parts[0]+' · ':'')+parts[1]+' 层 · '+parts[2]:s.preset
   const label=s.mode==='od'?(s.stageId.includes('-f')?icon('Trophy',15):icon('Sparkles',15)):season?parts[2].endsWith('三')?'Ⅲ':parts[2].endsWith('2')?'Ⅱ':'Ⅰ':isExtreme(s)?icon('Flame'):(s.rule==='king'||s.rule==='balance')?icon('Trophy'):s.mode==='aa'?icon('Swords'):icon('Target')
   return btn((picker?'stageApply:':'stageSelect:')+s.stageId,s.preset,'<i>'+label+'</i><span><strong>'+esc(title)+'</strong><small>'+stageMeta(s)+'</small></span>'+(active?icon('Check',14):''),'stageItem '+(active?'picked ':'')+(s.mode==='od'&&s.stageId.includes('-f')?'odTrial':s.rule))
 }
 const groups=['aa','moc','od','as','free','custom']
 return groups.map(m=>{
   const list=m==='custom'?customStages:m==='aa'?aaList(period):templates.filter(s=>s.mode===m).sort((a,b)=>editionOf(b)-editionOf(a))
   if(m==='od')return journeyList(list,current,row)
   if(!list.length)return ''
   const active=list.find(s=>s.stageId===current),main=m==='moc'?12:4
   const top=['aa','free','custom'].includes(m)?list:list.filter(s=>+s.stageId.split('-')[1]===main),other=list.filter(s=>!top.includes(s))
   const subtitle=m==='custom'?list.length+' 个存档':m==='free'?'模拟训练':m==='aa'?periodCaption(period):list[0].preset.split(' · ')[0]+' · '+main+' 层'
   const open=active||m==='custom'||m==='aa'&&(picker||!stageBy(current))
   return '<details data-mode="'+esc(m)+'" class="modeGroup '+(active?'chosen':'')+'" style="--em:'+(modeColor[m]||'#afabcb')+'" '+(open?'open':'')+'><summary>'+modeLogo(m)+'<span><strong>'+(m==='custom'?'我的关卡':m==='free'?'训练场':roundModes[m])+'</strong><small>'+esc(m==='aa'?(arbitrationNames[period]||'异相仲裁')+' · '+(period===latestAA?'最新':'往期'):active&&m!=='free'?active.preset:subtitle)+'</small></span>'+icon('ChevronRight',16)+'</summary>'+
    '<div class="modeRows">'+(m==='aa'?periodMenu(period,picker):'')+top.map(row).join('')+(other.length?'<details class="lowerFloors" '+(other.includes(active)?'open':'')+'><summary>'+icon('ChevronRight',13)+'其余楼层 · 1 – '+(main-1)+' 层</summary>'+other.map(row).join('')+'</details>':'')+'</div></details>'
 }).join('')
}
function stagePicker(){
 modal('从关卡仓库导入','<p>导入敌方波次、轮次规则与初始资源，保留出战角色和随机种子。点击关卡立即试算。</p><div class="stageList">'+stageList(true)+'</div><div class="preset">'+btn('stageManage','管理关卡',icon('FolderOpen')+'管理关卡','secondary')+'</div>')
}
function applyStage(s){
 dlog.close()
 loadStage(cfg,validateStage(s))
 stageDraft=stageCopy(s);stageDirty=false
 if(page==='stages')navigate('sim')
 else $('.setup').outerHTML=roster()
 changed();run()
}
function dirtyStage(){
 stageDirty=true
 const hint=$('#stageHint')
 if(hint)hint.textContent='未保存 · '+(isCustom(stageDraft)?'修改只影响仓库':'保存为自定义副本')
}
function discardStage(next){
 if(!stageDirty)return next()
 modal('关卡尚未保存','<p>离开后将丢失本次修改，已保存的关卡和出战副本会保留。</p>',()=>{stageDirty=false;next()},'放弃修改',false)
}
function chooseStage(s,newEntry=false){
 stageDraft=stageCopy(s);stageDirty=newEntry
 if(page==='stages')stagePage()
 else navigate('stages')
}
function commitStage(clone=false){
 const s=stageCopy(stageDraft)
 s.preset=s.preset.trim()
 if(clone&&isCustom(s))s.preset=s.preset.slice(0,58)+' · 副本'
 if(!isCustom(s)||clone)s.stageId=freshStageId()
 const name=s.preset.slice(0,56)
 for(let i=1;allStages().some(t=>t.stageId!==s.stageId&&axisStageName(t)===axisStageName(s));i++)s.preset=name+' · '+i
 validateStage(s)
 writeStages([s,...customStages.filter(t=>t.stageId!==s.stageId)])
 chooseStage(s)
 toast('已保存到关卡仓库 · 当前战斗保持原配置')
}
function checkDraft(){
 const f=$('#stageSettings')
 if(!f.reportValidity())return false
 try{validateStage(stageDraft);return true}catch(e){toast(e.message);return false}
}
function stageClock(s){
 const mode=s.mode
 if(mode==='as')return '末日幻影按行动值推进，无轮次。'
 if(mode==='free'&&s.finish==='av')return '按累计行动值推进。换波保留行动进度。'
 const reset=mode==='moc'
 return (mode==='od'?'暂按通用轮次试算，未计星级与旅伴强化。部分关卡击杀回能减半，适用范围待核，默认 10 点，可调为 5 点。':'')+'首轮 '+firstRound(mode)+' AV，后续每轮 100 AV。'+(reset?'换波后轮数不变，当轮重新从 150 AV 开始，单位行动条重排。':'换波保留剩余行动值和单位进度。')+
 (s.finish==='av'||mode==='free'&&s.finish==='clear'?'':(reset?'单波':'')+s.rounds+' 轮共 '+roundBudget(mode,s.rounds)+' AV。'+(s.finish==='clear'?'超出后继续到全灭。':''))
}
const weakChips=e=>e.weak.length?e.weak.map(x=>'<i class="element" data-elem="'+esc(x)+'">'+esc(x)+'</i>').join(''):'<small>无弱点</small>'
const foeArt=name=>Object.hasOwn(DATA.monsters,name)?'<img class="enemyIcon" alt="" src="'+DATA.monsters[name]+'">':''
const priorityScript=e=>['5034010','801503006','503501202'].includes(e.script)
const wipTag='<i class="effectTag wipTag" title="机制尚未补全，展开机制覆盖查看进度">WIP</i>'
function foeLabel(e,s){
 if(priorityScript(e))return '<i class="effectTag bossTag">专属机制</i>'
 if(/^training-[135]$/.test(s.stageId)&&!e.script)return ''
 return wipTag+(!e.script&&!e.group?'<i class="effectTag generic">通用攻击</i>':'')
}
const scriptScope={
 '503501202':['抓人与选手、手偶共享血量、逐枪决策、污染压制、独立贪欢时刻、疯狂与欢笑、锁可回复生命、插队和额外阿哈','普通与绝境共用三阶段脚本。炸膛概率、嵌套技能的充能和插队时序仍需校准。'],
 '5023010':['轮转、四次弹射与受击回能','未模拟分裂、极乐、协攻和战技点变化。'],
 '5033010':['扩散的主次倍率、群攻与轮转','未模拟兽毒和麻痹。'],
 '5034010':['双阶段 70% 开盾、30% 锁血、65% 盾量、锁韧、稳态失衡、破盾扣血、胚芽、贪饕之眼、堕神衰腐、源质吞噬与幻身','替身与召唤物同帧进出、吞噬选人和破盾溢出仍需实战校准。'],
 '5023020':['吞噬计数、六次受击或击破解除','未模拟降防、生命上限降低与攻击力转移。'],
 '3003010':['受击计数、行动提前、蓄力和取消','未模拟厨房事故伤害、降防、减速和独立持续伤害计数。'],
 '5014030':['双阶段轮转、单攻与群攻','未模拟召唤、怨火、忍耐和特殊选人。'],
 '4053020':['蓄力、单攻与群攻分支','未模拟孵化时钟、稚子实体与受击提前。'],
 '4063010':['旋绕五层、反打次数限制与行动切换','未模拟涡旋层数增伤与侵蚀。'],
 '801503006':['三阶段双动、逐层引爆、噬命、粉墨登场、悲剧内核、好戏开场、交替骰池与污染','自动选最高权重。协同选人、事件调速、主动引爆时机与护盾顺序仍需实战校准。'],
 theater:['三傀儡共享血条，弱点、韧性与速度独立','仅模拟通用攻击，未计入合奏、全击破延后与易伤。'],
 banana:['五个目标共享血条、独立弱点与韧性','攻击由谐乐蕉师代算，未单独模拟成员技能和课程表。']
}
function scopeReview(s){
 const units=stageWaves(s).flatMap(w=>[...w,...w[0].reserve||[]])
 const all=[...new Map(units.map(e=>[JSON.stringify([e.name,e.script,e.group]),e])).values()]
 const special=all.filter(e=>e.script||e.group),generic=all.filter(e=>!e.script&&!e.group)
 const keyCount=all.filter(priorityScript).length
 if(!all.some(e=>foeLabel(e,s)))return ''
 return '<details class="stageScope"><summary>'+icon('ChevronRight',14)+'机制覆盖 <small>'+[keyCount?'专属机制 '+keyCount:'',all.length>keyCount?'WIP '+(all.length-keyCount):''].filter(Boolean).join('　')+'</small></summary>'+
 special.map(e=>{const [yes,no]=scriptScope[e.script||e.group]||['独立脚本','未核对全部分支。'];return '<div><b>'+esc(e.name)+'</b> '+(priorityScript(e)?'':wipTag)+'<p>'+yes+'。</p><small>'+no+'</small></div>'}).join('')+
 (generic.length?'<div><b>通用攻击</b> '+wipTag+'<p>'+esc(generic.map(e=>e.name).join('、'))+'</p><small>按关卡配置结算基础攻防、韧性、回能与血条。没有专属技能、召唤和锁血脚本。</small></div>':'')+'</details>'
}
function waveCards(s){
 return stageWaves(s).map((wave,w)=>{
   const count=wave[0].group==='theater'?3:wave.some(e=>e.group)?5:wave.length
   return '<section class="waveCard"><div class="waveHead"><b>第 '+(w+1)+' 波</b><small>'+count+' 个目标'+(wave[0].reserve?' · 后备 '+wave[0].reserve.length:'')+'</small><div class="end">'+
    (count<5&&!wave[0].group?btn('stageAdd:'+w,'增加敌人',icon('Plus',14)+'添加敌人','link'):'')+
    (stageWaves(s).length>1?btn('stageDropWave:'+w,'删除第 '+(w+1)+' 波',icon('X',16)):'')+'</div></div>'+
    wave.map((e,i)=>'<div class="foeLine"><button type="button" data-do="stageEdit:'+w+':'+i+'" class="foeCard" aria-label="编辑'+esc(e.name)+'"><span class="foeIndex">'+(foeArt(e.name)||String(i+1).padStart(2,0))+'</span><span><strong>'+esc(e.name)+'</strong><small>Lv. '+e.level+'　速度 '+(e.group==='theater'?'分体':n(e.speed,2))+'　韧性 '+(e.group?'分体':e.tough)+'</small><span class="weakChips">'+(e.group==='theater'?weakChips({weak:[...new Set(e.members.flatMap(m=>m.weak))]}):weakChips(e))+(e.anchor?'<i class="effectTag">主怪</i>':'')+foeLabel(e,s)+(e.pollution?'<i class="effectTag">污染 4</i>':'')+(e.group?'<i class="effectTag">共享生命</i>':'')+'</span></span><span class="foeHp"><b>'+shortHp(phaseLife(e).reduce((x,y)=>x+y,0))+'</b><small>'+phaseLife(e).length+' 阶段</small></span>'+icon('Pencil',15)+'</button>'+
      (wave.length>1?btn('stageDrop:'+w+':'+i,'移除'+e.name,icon('X',15)):'')+'</div>').join('')+'</section>'
 }).join('')+(stageWaves(s).length<12?btn('stageAdd:next','添加波次',icon('Plus')+'添加波次','newWave'):'')
}
function stagePage(keep=false){
 const y=keep?$('.stageBody')?.scrollTop:0,z=$('.stageIndex')?.scrollTop||0
 if(!stageDraft)stageDraft=stageCopy(cfg.stageId==='training-3'||aaPeriod(cfg)?aaList(latestAA)[0]:stageBy(cfg.stageId)||cfg)
 const s=stageDraft,own=isCustom(s),built=templates.includes(stageBy(s.stageId))
 const header=built&&s.mode==='od'?'我见奇旅　'+esc(odysseyGuides.get(s.stageId)?.title)+' · 逆旅模式':built&&s.mode==='aa'?'异相仲裁　'+editionLabel(aaPeriod(s)):own?'我的关卡':built&&s.mode!=='free'?roundModes[s.mode]:built?'训练场':'新建关卡'
 const modes=selectBox('mode','轮次规则',roundModes,s.mode)+selectBox('finish','结束条件',s.mode==='as'?{av:finishModes.av}:finishModes,s.finish)
 const timing=s.finish==='av'?num('limit','行动值上限',s.limit,1,100000,1):s.mode==='free'&&s.finish==='clear'?'':num('rounds',s.finish==='clear'?'目标轮数':'轮次上限',s.rounds,1,100,1)
 const meta=built&&s.mode==='aa'?'异相仲裁 '+editionLabel(aaPeriod(s))+'。':built?({moc1037:'12/14 – 01/25',pf2028:'11/30 – 01/11',as3022:'11/16 – 12/28'}[s.rule]||'')+'　':''
 $('#main').innerHTML='<aside class="stageIndex panel scroll"><div class="sectionTitle">'+icon('Layers3',19)+'关卡仓库'+btn('stageNew','新建关卡',icon('Plus')+'新建','link end')+'</div>'+stageList()+
 '<div class="libTools">'+btn('stageImport','导入关卡文件',icon('Upload',14)+'导入','link')+btn('stageExport','导出关卡文件',icon('Download',14)+'导出','link')+'<input type="file" id="stageFile" accept=".json" hidden></div></aside>'+
 '<section class="stageBody panel scroll"><div class="stHero" data-mode="'+esc(s.mode)+'" style="--em:'+(modeColor[s.mode]||'#b7a0ff')+'">'+modeLogo(s.mode)+'<div><small>'+header+'</small><h2>'+esc(s.preset)+'</h2><span>'+stageMeta(s)+'</span></div><div class="stageTotal"><small>各波首发总生命</small><strong>'+shortHp(baseHealth(s))+'</strong><small>不含污染回复</small></div></div>'+
 journeyAtlas(s)+'<div class="stPadded"><div class="sectionTitle">'+icon('Swords')+'敌方配置<small>点击敌人编辑</small></div>'+journeyNotice(s)+scopeReview(s)+waveCards(s)+
 '<div class="stNotes"><p>'+meta+''+(stageWaves(s).flat().some(e=>e.script==='5034010')?'亚婆离每阶段生命降至 70% 触发血脑屏障，开盾前锁血 30%。盾量为本阶段生命的 65%，非欢愉伤害降低 75%。堕神衰腐达到 3 层后进入幻身，全员幻身判负。点击亚婆离可选择幻身策略。':'')+(stageWaves(s).flat().some(e=>e.script==='801503006')?'点击归寂可设置主动引爆与选骰策略。两组骰面交替出现，我方选一项，敌方获得其余两项。':'')+'</p>'+
 (stageWaves(s).flat().some(e=>e.pollution)?'<p>污染 4 · 最后一段血耗尽后，单阶段回复 120%，多阶段按末段回复 180%。欢愉压制 ×3，其他伤害 ×1。压制满 77% 后打空血条才算击败。负债占用上限，污染流失不计伤害。</p>':'')+
 (aaPeriod(s)?'<p><a href="https://www.hsrarchive.cc/endgame/aa/'+aaPeriod(s)+'/" target="_blank" rel="noreferrer">第 '+periodNumber(aaPeriod(s))+' 期档案 ↗</a>　<a href="https://wiki.biligame.com/sr/仲裁一览" target="_blank" rel="noreferrer">关卡规则 ↗</a></p>':'')+'</div></div></section>'+
 '<section class="stageSettings panel"><form class="scroll" id="stageSettings"><div class="sectionTitle">'+icon('SlidersHorizontal')+'初始设置'+(own?btn('stageDelete','删除关卡',icon('Eraser',14)+'删除','link end'):'')+'</div>'+
 '<label class="field">关卡名称<input name="preset" maxlength="64" required value="'+esc(s.preset)+'"></label><div class="stFields">'+modes+timing+num('sp','初始战技点',s.sp,0,33,1)+num('spMax','基础点数上限',s.spMax,1,30,1)+num('joy','初始笑点',s.shared.joy,0,999,1)+'</div>'+
 '<p class="stClock">'+icon('Clock3',15)+'<span>'+stageClock(s)+'</span></p>'+
 '<div class="stFields">'+selectBox('rule','关卡特性',ruleLabels,s.rule)+selectBox('quadrant','裁决象限',quadrantLabels,s.quadrant)+'</div>'+
 [ruleInfo[s.rule],quadrantInfo[s.quadrant],s.mode==='aa'&&!isExtreme(s)?'中盘 · 第 3 轮起每轮增加 50% 最终伤害，满 4 层后保持。':''].filter(Boolean).map(v=>'<p class="stText">'+esc(v)+'</p>').join('')+
 '<details class="stEnergy"><summary>'+icon('ChevronRight',14)+'能量恢复 <small id="energyHint">击杀 '+s.killEnergy+'　受击 '+s.hitEnergy+'</small></summary><div class="stFields">'+num('killEnergy','击杀回能',s.killEnergy,0,1000)+num('hitEnergy','受击回能',s.hitEnergy,0,1000)+'</div>'+
 '<div class="energyRule">'+checkbox('useSkillEnergy','优先用敌方技能的受击回能',s.useSkillEnergy)+'</div><p class="stText">切换模式时，虚构击杀默认 5 点，其他模式 10 点。以上均为基础值，受能量恢复效率影响。单个敌人的手动设置优先。</p></details>'+
 '<p class="stText">导入时战技点受队伍上限约束。个人能量、生命和秘技随出战实例设置。</p></form>'+
 '<div class="stActions"><small id="stageHint">'+(stageDirty?'未保存':built?'内置关卡 · 编辑后可另存为副本':'已保存 · 导入后才会改变出战配置')+'</small><div>'+
 (own?btn('stageClone','另存副本',icon('Copy',15),'secondary'):'')+btn('stageSave','保存关卡',icon('Save',15)+(built?'保存副本':'保存'),'secondary')+btn('stageRun','导入并试算',icon('Play',15)+'导入并试算','primary')+'</div></div></section>'
 $('.stageIndex').scrollTop=z
 const map=$('.odMap'),stop=map?.querySelector('[aria-pressed=true]')
 if(stop)map.scrollLeft=stop.offsetLeft+stop.offsetWidth/2-map.clientWidth/2
 if(y)$('.stageBody').scrollTop=y
 $('#stageSettings').onsubmit=e=>{e.preventDefault();if(checkDraft())commitStage()}
 $('#stageFile').onchange=readStageFile
}
function foeEdit(w,i,e=stageWaves(stageDraft)[w][i]){
 const group=e.group,theater=group==='theater'
 const baseStatus=enemyStatusRes({...e,statusRes:undefined})
 const unknownResist=[8034020,5024020].includes(Number(e.monsterId||e.script))
 const namedStatus={control:'控制',dot:'持续伤害'}
 const statusFields=specialStatusKinds.map(k=>{
   const label=namedStatus[k]||k
   return '<label class="field">'+label+'抵抗 %<input type="number" name="status-'+k+'" min="0" max="100" step="any" placeholder="默认 '+esc(baseStatus[k]??0)+'" value="'+esc(e.statusRes?.[k]??'')+'"></label>'
 }).join('')
 const statusNote=specialStatusKinds.filter(k=>enemyStatusRes(e)[k]).map(k=>(namedStatus[k]||k)+' '+enemyStatusRes(e)[k]+'%').join(' · ')
 const override=(key,label,tip)=>'<label class="field">'+label+'<input type="number" name="'+key+'" min="0" max="1000" step="any" placeholder="'+esc(tip)+'" value="'+esc(e[key]??'')+'"></label>'
 const attributes=unitKeys.map(k=>'<div>'+checkbox('w'+k,k,e.weak.includes(k))+num('r'+k,k+'抗性 %',e.res[k]??e.res.all??0,-100,100)+'</div>').join('')
 modal('编辑敌人','<div class="formGrid"><label class="field">名称<input maxlength="64" name="name" value="'+esc(e.name)+'" required></label>'+num('level','等级',e.level,1,200,1)+
 (theater?'':num('speed','速度',e.speed,.01,5000)+num('tough','韧性',e.tough,0,1e6))+num('effectRes','效果抵抗 %',e.effectRes||0,0,100)+num('atk','攻击力 · 减防前',e.atk,0,1e8)+num('effectHit','效果命中 %',e.effectHit||0,0,1000)+
 (!group?selectBox('script','行动脚本',{'':'通用攻击',...Object.fromEntries(Object.entries(enemyScripts).map(([k,s])=>[k,s.name]))},e.script||''):'')+'</div>'+
 '<label class="field">各阶段生命值 · 多段用逗号分隔<input name="bars" value="'+phaseLife(e).join(', ')+'" required></label>'+
 checkbox('aoe','通用攻击改为群攻，攻击力设为 0 时待机',e.aoe)+(!group?checkbox('pollution','4 级贪饕污染',e.pollution):e.group==='theater'?'<p>三傀儡共享生命，独立计算速度、弱点与韧性。</p>':'<p>蕉研组按五目标共享血条结算。成员使用各自的弱点、速度、韧性与抗性，攻击按谐乐蕉师一次简化计算。</p>')+
 (e.script==='5034010'?checkbox('fallenSupport','幻身优先使用战技支援队友，关闭时使用普攻',e.fallenSupport):'')+
 (e.script==='801503006'?'<div class="bossOptions">'+checkbox('disarm','自动逐层主动引爆，受控时保留爆梗',e.disarm)+selectBox('dicePolicy','收束命运的博弈 · 选骰策略',{auto:'自动 · 按王棋权重',first:'第一项 · 阿哈时刻 / 虚弱',second:'第二项 · 屏障 / 护盾',third:'第三项 · 火属性伤害与强烈震荡'},e.dicePolicy||'auto')+'<p>前后两套骰面交替出现。选中一项给我方，未选两项给敌方。</p></div>':'')+
 '<details class="bossOptions"><summary>特殊抵抗'+(statusNote?' · '+esc(statusNote):unknownResist?' · 暂无资料':'')+'</summary><p>'+(unknownResist?'这个敌人的特殊抵抗尚未查到，未填项暂按 0% 计算。':'留空沿用敌人配置。')+'效果抵抗、类别抵抗、具体状态抵抗各算一次，填 100 可免疫对应状态。</p><div class="formGrid">'+statusFields+'</div></details>'+
 '<h4>单独设置回能 <small>留空则继承，填 0 则不回能</small></h4><div class="formGrid">'+override('killEnergy','击杀回能','关卡 · '+stageDraft.killEnergy)+override('hitEnergy','受击回能',stageDraft.useSkillEnergy&&e.script?'跟随脚本':stageDraft.useSkillEnergy&&e.skillEnergy!=null?'技能 · '+e.skillEnergy:'关卡 · '+stageDraft.hitEnergy)+'</div>'+
 (theater?e.members.map((m,j)=>'<h4>'+esc(m.name)+'</h4><div class="formGrid">'+num('spd'+j,'速度',m.speed,.01,5000)+num('tough'+j,'韧性',m.tough,0,1e6)+'</div><div class="stElemGrid">'+unitKeys.map(k=>'<div>'+checkbox('w'+j+k,k,m.weak.includes(k))+num('r'+j+k,k+'抗性 %',m.res[k]??m.res.all??0,-100,100)+'</div>').join('')+'</div>').join(''):
 '<h4>勾选弱点 · 各属性抗性独立设置</h4><div class="stElemGrid">'+attributes+'</div>'),f=>{
   const bars=f.get('bars').trim().split(/[,，\s]+/).map(Number)
   const v={...e,name:f.get('name').trim(),hp:bars.shift(),bars,aoe:f.has('aoe'),weak:unitKeys.filter(k=>f.has('w'+k)),res:Object.fromEntries(unitKeys.map(k=>[k,+f.get('r'+k)]))}
   for(const k of ['level','speed','tough','atk','effectRes','effectHit'])v[k]=+f.get(k)
   if(theater){
     v.members=e.members.map((m,j)=>({...m,speed:+f.get('spd'+j),tough:+f.get('tough'+j),
       weak:unitKeys.filter(k=>f.has('w'+j+k)),res:Object.fromEntries(unitKeys.map(k=>[k,+f.get('r'+j+k)]))}))
     for(const k of ['speed','tough','weak','res'])v[k]=v.members[1][k]
   }
   v.statusRes=Object.fromEntries(specialStatusKinds.filter(k=>f.get('status-'+k)!=='').map(k=>[k,+f.get('status-'+k)]))
   if(!Object.keys(v.statusRes).length)delete v.statusRes
   if(f.get('script'))v.script=f.get('script');else delete v.script
   if(v.script==='801503006'){v.disarm=f.has('disarm');v.dicePolicy=f.get('dicePolicy')||'auto'}
   else{delete v.disarm;delete v.dicePolicy}
   if(v.script==='5034010')v.fallenSupport=f.has('fallenSupport');else delete v.fallenSupport
   if(v.script&&bars.length>=enemyScripts[v.script].phases)throw Error('当前脚本最多支持 '+enemyScripts[v.script].phases+' 个阶段')
   for(const k of ['hitEnergy','killEnergy'])if(f.get(k)==='')delete v[k];else v[k]=+f.get(k)
   if(f.has('pollution'))v.pollution=4;else delete v.pollution
   if(!v.name||![v.hp,...bars].every(x=>x>0&&x<=1e15)||bars.length>9)throw Error('请输入敌人名称与 1 至 10 个有效生命值')
   stageWaves(stageDraft)[w][i]=v;dirtyStage();stagePage(true)
 },'应用修改',false)
}
function addFoe(w){
 const blank=w==='next',available=[dummy(0),...aaFoes,...importedFoes]
 modal(blank?'选择新波次的敌人':'添加敌人','<p>选择后可以继续修改各阶段生命值与属性。</p><div class="foePick">'+available.map((e,i)=>e.group&&!blank?'':btn('stageFoe:'+w+':'+i,e.name,'<span>'+esc(i?e.name:'自定义敌人')+(i&&!priorityScript(e)?' '+wipTag:'')+'<small>Lv. '+e.level+' · '+phaseLife(e).length+' 阶段</small></span>'+icon('Plus',16),'stageItem')).join('')+'</div>')
}
async function readStageFile(e){
 try{
   const file=e.target.files[0];if(!file)return
   if(file.size>1e6)throw Error('文件过大')
   const obj=JSON.parse(await file.text(),(k,v)=>{if(['prototype','__proto__','constructor'].includes(k))throw Error('无效字段');return v})
   const item=validateStage(stageCopy(obj));item.stageId=freshStageId()
   writeStages([item,...customStages]);chooseStage(item);toast('关卡已导入')
 }catch(e){toast(e.message||'无效文件')}
}
document.addEventListener('input',e=>{
 const t=e.target
 if(!t.closest('#stageSettings'))return
 const s=stageDraft,k=t.name
 if(k==='joy')s.shared.joy=+t.value
 else s[k]=t.type==='number'?+t.value:t.type==='checkbox'?t.checked:t.value
 dirtyStage()
 if(k==='preset')$('.stHero h2').textContent=s.preset
})
document.addEventListener('change',e=>{
 const t=e.target
 if(!t.closest('#stageSettings'))return
 const s=stageDraft
 if(t.name==='mode'){
   s.killEnergy=modeKillEnergy(s.mode)
   s.rounds=({aa:6,moc:30,od:2,pf:4,as:4,free:2})[s.mode]
   if(s.mode==='od')s.finish='clear'
   if(s.mode==='as'){s.finish='av';s.limit=2000}
   if(s.mode!=='aa'){s.rule='none';s.quadrant='none'}
 }
 if(t.name==='rounds'||t.name==='limit'){
   $('.stClock span').textContent=stageClock(s)
   $('.stHero>div>span').textContent=stageMeta(s)
 }
 if(t.tagName==='SELECT'){
   const y=$('#stageSettings').scrollTop
   stagePage(true);$('#stageSettings').scrollTop=y
 }
})
function stageAction(op,arg,v){
 const s=stageDraft,w=+arg,i=+v
 try{
 switch(op){
 case 'stageRescale':rescaleStage(s);break
 case 'stageManage':dlog.close();chooseStage(stageBy(cfg.stageId)||cfg);break
 case 'stageRoute':
 case 'stageSelect':discardStage(()=>chooseStage(stageBy(arg)));break
 case 'stagePick':stagePicker();break
 case 'stageApply':applyStage(stageBy(arg));break
 case 'stageNew':discardStage(()=>chooseStage({...stageCopy(stageBy('training-1')),stageId:'',preset:'新建关卡'},true));break
 case 'stageDrop':{const wave=stageWaves(s)[w],removed=wave.splice(i,1)[0];if(removed.reserve)wave[0].reserve=removed.reserve;dirtyStage();stagePage(true);break}
 case 'stageDropWave':if(!w)s.enemies=s.nextWaves.shift();else s.nextWaves.splice(w-1,1);dirtyStage();stagePage(true);break
 case 'stageAdd':addFoe(arg);break
 case 'stageFoe':{
   const e=structuredClone(i?[...aaFoes,...importedFoes][i-1]:dummy(0))
   if(arg==='next')s.nextWaves.push([e]);else stageWaves(s)[w].push(e)
   dlog.close();dirtyStage();stagePage(true)
   if(arg==='next')$('.waveCard:last-of-type')?.scrollIntoView({block:'nearest'})
   if(!i)foeEdit(arg==='next'?s.nextWaves.length:w,arg==='next'?0:stageWaves(s)[w].length-1)
   break}
 case 'stageEdit':foeEdit(w,i);break
 case 'stageClone':case 'stageSave':if(checkDraft())commitStage(op==='stageClone');break
 case 'stageRun':
   if(checkDraft()){
     if(stageDirty)commitStage()
     applyStage(stageDraft)
   }break
 case 'stageDelete':
   modal('删除关卡','<p>删除「'+esc(s.preset)+'」的仓库记录。已导入的战斗副本会保留。</p>',()=>{
     writeStages(customStages.filter(t=>t.stageId!==s.stageId));chooseStage(templates[0])
   },'删除',false);break
 case 'stageImport':discardStage(()=>$('#stageFile').click());break
 case 'stageExport':if(checkDraft())download(s.preset+'.json',JSON.stringify(s,null,2));break
 }
 }catch(e){toast(e.message)}
}
function cyclesVisible(){return runCfg.mode!=='as'&&runCfg.mode!=='free'||runCfg.finish!=='av'}
function resultCaption(){
 const end=sim.cleared&&sim.overtime?'超时击败':sim.reason
 return (cyclesVisible()?'第 '+sim.round+' 轮 · ':'')+end
}
function stageProgress(r){
 if(!cyclesVisible()&&sim.waveCount===1)return ''
 return '<div class="stProgress">'+icon('Clock3',16)+'<b>第 '+r.wave+' / '+sim.waveCount+' 波</b>'+
  (cyclesVisible()?'<span>第 '+r.round+' 轮 · 剩 '+n(r.remaining,2)+' AV</span>':'')+
  (r.mid?'<em>中盘 +'+r.mid+'%</em>':'')+(r.after.shared.bladeCharge?'<em>破空斩 '+r.after.shared.bladeCharge+'%</em>':'')+'</div>'
}
function barrierInfo(e){
 const s=e.state
 if(!s?.shieldStage)return ''
 const active=s.shieldStage==='active',locked=s.shieldStage==='pending',spent=s.shieldStage==='spent'
 const detail=active?'锁韧 · 失衡充能 '+s.charges+' · 非欢愉减伤 75%':spent?'已破除 · 本阶段不再开盾':locked?'已触发 · 锁血下限 30%':'70% 触发 · 最低保留 30% 生命'
 return '<div class="bloodCard '+(spent?'spent':'')+'"><div>'+icon('ShieldHalf',15)+' 血脑屏障 <b>'+ (active?n(s.barrier)+' / '+n(s.barrierMax):'第 '+e.phase+' 阶段')+'</b></div>'+
 (active?'<div class="hp"><div style="width:'+s.barrier/s.barrierMax*100+'%"></div></div>':'')+'<small>'+detail+'</small></div>'
}
function foeStatus(e){
 const c=e.corrosion,debt=e.debt/e.maxHp*100
 const title=e.name+(e.pool?' · 共享':'')+(c?' · 污染':e.phases>1?' · '+e.phase+'/'+e.phases:'')
 return '<div class="enemyhp">'+text(title,n(e.hp)+' HP')+'</div><div class="hp stHp"><div style="width:'+100*e.hp/e.maxHp+'%"></div><i style="width:'+debt+'%"></i>'+(['ready','pending'].includes(e.state?.shieldStage)?'<b class="lockLine"></b>':'')+(c?'<em style="width:'+100*c.suppressed/c.max+'%"></em>':'')+'</div>'+
 barrierInfo(e)+(e.shield>0?'<small class="suppression">护盾 '+n(e.shield)+' · 锁韧</small>':'')+(c?'<small class="suppression">污染第 '+c.count+' 条 · 合计压制 '+n(c.ratio*100,2)+'% / 77%</small>':'')+
 (e.debt?'<small class="debt">欢愉负债 '+n(e.debt)+' · '+n(debt,2)+'%</small>':'')+
 '<small class="muted">韧性 '+n(e.tough,1)+(e.exo?' · 云火昭 '+n(e.exo,1):'')+(e.buffs.length?' · '+esc(e.buffs.join(' / ')):'')+'</small>'
}
// The king, inset border and facets scale together. Text stays selectable and high-contrast.
const medalInks={
 prism:['#7663be','#c4acff','#ffe4f7','#a5c5ff','#f0faff','#88e3ff','#9a84ee','#ffd2fb'],
 gold:['#8a541d','#db9832','#fff4a3','#db972a','#fff5af','#ffda5a','#c68527','#ffe69b'],
 silver:['#5c688d','#9caed1','#edf7ff','#9aaccb','#f1fbff','#c6def8','#778bae','#e6f7ff'],
 bronze:['#713f3c','#ba7552','#ffe0b2','#c37f55','#ffdbb9','#f4b780','#ae6142','#f3bc94'],
 plain:['#57596c','#8f94aa','#e0e0ee','#8d8fa7','#c1c3d0','#a1a2b4','#858499','#b1b2c4']
}
let medalSequence=0
function medalIcon(t){
 const id='award'+(++medalSequence),ink=medalInks[t.medal],prism=t.medal==='prism'
 const metal='url(#'+id+')',shine='url(#'+id+'s)'
 const stops=ink.map((v,i)=>'<stop offset="'+i/7+'" stop-color="'+v+'"/>').join('')
 const half='<path d="M14 36 7 43l5 5 12-9-4-5zm7 4L7 51l5 6 15-14zm6 4L9 60l6 6 16-17z" fill="'+metal+'" stroke="'+ink[0]+'" stroke-width=".7"/>'+
   '<path d="m9 44 9-7-6 10zm0 8 13-11-10 15zm2 8 15-14-11 18z" fill="#fff" opacity=".37"/>'+
   '<path d="m8 29 8 12 13 13V39z" fill="#28233f" stroke="'+ink[1]+'" stroke-width="1.6"/>'+
   '<path d="M19 27H1.5L15 42h13l-2-5H16L8 30h12z" fill="'+shine+'" stroke="'+ink[6]+'" stroke-width="1"/>'+
   '<path d="m3 28 9 1 3 11z" fill="#fff" opacity=".38"/>'
 const halo=prism?'<path d="m32 1 6 7 9-4 1 10 10 2-5 9 7 7-10 5 1 10-11-3-8 6-8-6-11 3 1-10-10-5 7-7-5-9 10-2 1-10 9 4z" fill="'+shine+'" stroke="#c0affb" stroke-width=".8"/><path d="m17 5 7 12-7-3zM6 16l11 1-5 8zM47 5l-7 12 7-3zm11 11-11 1 5 8z" fill="#7364b1" opacity=".8"/>':''
 const heart=prism?'#383561':'#201e30'
 return '<svg class="awardIcon" viewBox="0 0 64 70" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2=".95" y2="1">'+stops+'</linearGradient><linearGradient id="'+id+'s" x1="0" y1=".85" x2="1" y2=".25">'+stops+'</linearGradient></defs>'+
   half+'<g transform="translate(64) scale(-1 1)">'+half+'</g>'+halo+
   '<circle cx="32" cy="25" r="19.8" fill="'+metal+'" stroke="'+ink[1]+'" stroke-width="1.1"/>'+
   '<path d="M13 22 32 1l19 21-19 23z" fill="'+shine+'"/>'+
   '<path d="M19 16 32 5l13 11-13 23z" fill="'+ink[0]+'"/>'+
   '<path d="M32 2v13l-6-6z" fill="#fff" opacity=".68"/>'+
   '<circle cx="32" cy="26" r="15.7" fill="'+heart+'" stroke="'+shine+'" stroke-width="2.7"/>'+
   '<circle cx="32" cy="26" r="13.4" fill="none" stroke="'+ink[5]+'" opacity=".51" stroke-width=".85"/>'+
   '<path d="m32 14 4.2 7.8L44 26l-7.8 4.2L32 38l-4.2-7.8L20 26l7.8-4.2z" fill="'+shine+'"/>'+
   '<path d="m32 19 1.8 5.2 5.2 1.8-5.2 1.8L32 33l-1.8-5.2L25 26l5.2-1.8Z" fill="'+heart+'"/>'+
   '<path d="M32 43v15" stroke="'+ink[5]+'" stroke-width="2.4"/><path d="m32 53 8 7.8-8 8-8-8z" fill="'+metal+'" stroke="'+ink[6]+'" stroke-width=".7"/>'+
   '<path d="m32 57 4 4-4 4-4-4z" fill="'+ink[0]+'" stroke="'+ink[4]+'" stroke-width=".7"/>'+
   (prism?'<path d="M12 12l1.5 5.5L19 19l-5.5 1.5L12 26l-1.5-5.5L5 19l5.5-1.5zm36 20 1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="white"/>':'')+'</svg>'
}
function medalText(t,legend=false){
 const score=legend&&t.cycles>=2?t.cycles+'–'+(t.cycles+1):t.cycles
 const label=({prism:'彩色',gold:'金',silver:'银',bronze:'铜',plain:'无奖牌'})[t.medal]
 return '<strong title="'+label+' · 第 '+(t.cycles+1)+' 轮结束'+(t.low?' · 50 AV 内':'')+'" aria-label="'+label+' '+t.cycles+'T" class="medalMark medal-'+t.medal+'">'+medalIcon(t)+'<span>'+score+'T'+(t.low?icon('Zap',14):'')+'</span></strong>'
}
function medalLegend(){
 return '<div class="medalLegend">'+[[0,'首轮内'],[1,'第 2 轮'],[2,'第 3–4 轮'],[4,'第 5–6 轮']].map(([cycles,label])=>
   '<div>'+medalText({cycles,medal:clearMedal(cycles),low:!cycles},true)+'<small>'+label+'</small></div>').join('')+'</div>'
}
function clearBanner(){
 const t=sim.resultTime
 if(!t)return ''
 const style='medal-'+t.medal+(t.low?' quick':'')
 return btn('jumpLast','定位最后一击',medalText(t)+
 '<span>用时 <b>'+n(t.spent,2)+'</b> 行动值</span><i></i><span>本轮剩余 <b>'+n(t.left,2)+'</b> AV</span>'+
 '<em class="end">最后一击</em>'+icon('ChevronRight',15),'clearBanner '+style)
}
