// A stage owns a battle's global start settings. Slot builds and the random stream stay with the team.
// ChallengePeakGroupConfig.Title → TextMapCHS
const arbitrationNames={11:'隐藏关卡'}
const roundModes={aa:'异相仲裁',moc:'混沌回忆',od:'我见奇旅',pf:'虚构叙事',as:'末日幻影',free:'自由演练'}
const finishModes={clear:'全部敌人阵亡',rounds:'到达轮次上限',av:'到达行动值上限'}
const isExtreme=s=>['hard','balanceHard'].includes(s.rule)
const ruleLabels={balanceHard:'残秽+ · 均衡+ · 鳞甲+',balance:'残秽 · 均衡',steady:'残秽 · 沉毅',aa1202:'忘却 · 先行版',none:'无关卡特性',moc1037:'漆黑残响',pf2028:'虚事成理',as3022:'领航冥茫',blood:'血嗜',armor:'鳞甲',iron:'刚毅 · 破军',king:'残秽 · 滋扰',hard:'残秽+ · 滋扰+'}
const quadrantLabels={cleanup:'清扫时间',laugh:'捧腹大笑',lead:'领航誓言',none:'不选择',joy:'无上喜悦',ult:'终结之吻',anvil:'锤砧战术'}
// MonsterConfig.DebuffResist, in percentage points. A shared control
// roll and the named status resistance are separate multipliers.
const statusResistById=Object.create(null)
for(const id of [1004010,100401012])statusResistById[id]=Object.freeze({"冻结":100,"control":50})
for(const id of [1022010,1023020,8003010])statusResistById[id]=Object.freeze({"冻结":100})
for(const id of [1023010,8003020,800302023])statusResistById[id]=Object.freeze({"灼烧":100})
for(const id of [3014020])statusResistById[id]=Object.freeze({"冻结":50,"纠缠":50})
for(const id of [3024020,3024030,4014020,4044010,5014020,5014030,5024010,5024014,8034010,100402014,401403601,401403602,401403603,401403604,501402401,501402402,501402403,501402404])statusResistById[id]=Object.freeze({"control":50})
for(const id of [4032024,5034010,302401304,503501202,801503006])statusResistById[id]=Object.freeze({"control":100})
for(const id of [4034010,4034014])statusResistById[id]=Object.freeze({"冻结":75,"禁锢":75,"纠缠":75})
const specialStatusKinds=['control','dot','冻结','禁锢','纠缠','灼烧','风化','触电','裂伤']
function enemyStatusRes(e){
 const id=e.monsterId||e.script
 return {...statusResistById[id],...e.statusRes}
}
const stageWaves=s=>[s.enemies,...(s.nextWaves||[])]
// Full cycles elapsed. The first round is 0T in reports.
function clearMedal(cycles){
 return cycles===0?'prism':cycles===1?'gold':cycles<=3?'silver':cycles<=5?'bronze':'plain'
}
const phaseLife=e=>[e.hp,...(e.bars||[])]
const firstRound=mode=>mode==='aa'?300:150
const roundBudget=(mode,count)=>firstRound(mode)+100*(count-1)
const modeKillEnergy=mode=>mode==='pf'?5:10
const stageDefaults={hitEnergy:5,useSkillEnergy:true,mode:'free',finish:'av',limit:250,rounds:2,rule:'none',quadrant:'none',sp:3,spMax:5,shared:{joy:4},nextWaves:[]}
function stageCopy(s){
 const out={killEnergy:s.killEnergy??modeKillEnergy(s.mode),stageId:s.stageId||'',preset:s.preset,enemies:s.enemies}
 for(const [key,fallback] of Object.entries(stageDefaults))out[key]=s[key]??fallback
 return structuredClone(out)
}
function loadStage(cfg,s){
 Object.assign(cfg,stageCopy(s))
 cfg.sp=Math.min(cfg.sp,openingCap(cfg))
 return cfg
}
function validateStage(s){
 const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
 const int=(n,a,b)=>Number.isInteger(n)&&num(n,a,b)
 const key=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k)
 const name=n=>typeof n==='string'&&n.trim()&&n.length<=64
 if(s.mode==='as'&&s.finish!=='av')throw Error('末日幻影仅支持行动值上限')
 if(!name(s.preset)||!key(roundModes,s.mode)||!key(finishModes,s.finish)||!key(ruleLabels,s.rule)||!key(quadrantLabels,s.quadrant)||
   !int(s.limit,1,100000)||!int(s.rounds,1,100)||!int(s.spMax,1,30)||!int(s.sp,0,33)||!int(s.shared?.joy,0,999))throw Error('请检查关卡名称、轮次和初始资源')
 if(!num(s.killEnergy,0,1000)||!num(s.hitEnergy,0,1000)||typeof s.useSkillEnergy!=='boolean')throw Error('请检查关卡回能设置')
 const elements=['火','风','物理','冰','虚数','量子','雷']
 if(!Array.isArray(s.nextWaves)||s.nextWaves.length>=12)throw Error('关卡支持 1 至 12 波')
 for(const wave of stageWaves(s)){
   if(!Array.isArray(wave)||wave.length<1||wave.length>5)throw Error('每波需要 1 至 5 名敌人')
   const reserve=wave[0].reserve??[]
   if(!Array.isArray(reserve)||reserve.length>100||wave.filter(e=>e.anchor).length>1||[...wave.slice(1),...reserve].some(e=>e.reserve!==undefined))throw Error('请检查后备敌人和主怪')
   for(const e of [...wave,...reserve]){
     if(e.group==='theater'){
       if(e.members?.length!==3||!Array.isArray(e.members)||e.members.some(a=>!a||a.group||a.script||a.reserve))throw Error('剧目需要三名独立的傀儡')
       validateStage({...s,enemies:e.members,nextWaves:[]})
     }
     if(e.palmHp!=null&&!num(e.palmHp,1,1e15)||e.palmEffectRes!=null&&!num(e.palmEffectRes,0,100))throw Error('请检查手的属性')
     if(e.fallenSupport!=null&&typeof e.fallenSupport!=='boolean')throw Error('请检查幻身策略')
     if(e.dicePolicy!=null&&!['auto','first','second','third'].includes(e.dicePolicy))throw Error('请检查掷骰策略')
     if(e.disarm!=null&&typeof e.disarm!=='boolean')throw Error('请检查爆梗处理设置')
     if(e.statusRes!=null&&(typeof e.statusRes!=='object'||Array.isArray(e.statusRes)||
       Object.entries(e.statusRes).some(([k,v])=>!specialStatusKinds.includes(k)||!num(v,0,100))))throw Error('请检查敌人控制与特殊抵抗')
     if(e.seasonRate!=null&&!num(e.seasonRate,0,1))throw Error('请检查紊流伤害比例')
     if([e.killEnergy,e.hitEnergy,e.skillEnergy].some(v=>v!=null&&!num(v,0,1000))||!num(e.effectHit??0,0,1000))throw Error('请检查敌人回能或效果命中')
     if(e.script&&(!Object.hasOwn(enemyScripts,e.script)||e.group||(e.bars||[]).length>=enemyScripts[e.script].phases))throw Error('请检查敌人脚本和阶段数')
     if(!name(e.name)||!int(e.level,1,200)||!num(e.speed,.01,5000)||!num(e.tough,0,1e6)||!num(e.atk,0,1e8)||
       !num(e.effectRes??0,0,100)||!Array.isArray(e.bars||[])||(e.bars||[]).length>9||!phaseLife(e).every(v=>num(v,1,1e15))||
       !e.res||typeof e.res!=='object'||!Object.values(e.res).every(x=>num(x,-100,100))||
       !Array.isArray(e.weak)||!e.weak.every(x=>elements.includes(x))||![undefined,4].includes(e.pollution)||!['banana','theater',undefined].includes(e.group)||e.group&&wave.length!==1)throw Error('请检查敌方的生命、属性与阶段')
   }
 }
 return s
}
// Archive 4.7, season 011. Per-phase life is kept at the precision in the encounter records.
// atk is an editable test hit before mitigation, separate from the monster's database stat.
function stageFoe(name,level,hp,speed,tough,weak,effectRes=30,resist=20,more={}){
 return {elite:true,name,level,hp,speed,tough,weak,effectRes,res:{all:resist,...Object.fromEntries(weak.map(k=>[k,0]))},atk:750,aoe:false,...more}
}
const enemyScripts={'801503006':{name:'归寂 · 三面化身',phases:3}}
const aaFoes=[
 stageFoe('乐变化天人',95,1508361.71760,190.08,140,['火','雷','虚数']),
 stageFoe('渊兽原体',95,4525085.15280,178.2,200,['火','量子','虚数'],30,20,{aoe:true}),
 stageFoe('堕神之血•亚婆离',95,6284840.49,237.6,360,['冰','量子','虚数'],40,20,{bars:[12569680.98]}),
 stageFoe('吞神子嗣',95,2625666.69360,158.4,180,['火','雷','虚数'],30,20,{pollution:4}),
 stageFoe('惊梦剧团的十七分熟',95,2953875.03030,132,160,['火','雷','风']),
 stageFoe('始作画者，无量塔绘世',95,4539051.465,158.4,360,['火','雷','量子'],40,40,{bars:[4539051.465],pollution:4}),
 stageFoe('飓风大母',95,4504135.68450,217.8,160,['火','冰','雷']),
 stageFoe('金血忆灵•翼蛇形',95,4804411.39680,158.4,160,['物理','火','冰']),
 stageFoe('奇想林中的蕉研组',95,18156205.86,105.6,0,['火','冰','雷','虚数'],30,20,{bars:[18156205.86],group:'banana',aoe:true}),
 stageFoe('万色返空主，归寂',100,16768364.99256,184.8,400,['火','风','虚数'],10,20,{bars:[20122037.991072,27667802.237724],pollution:4,aoe:true,atk:773.249076,effectHit:40,script:'801503006'}),
 stageFoe('万色返空主，归寂',120,86546398.176,210,400,['火','风','虚数'],20,20,{bars:[103855677.8112,142801556.9904],pollution:4,aoe:true,atk:897.829308,effectHit:50,script:'801503006'})
]
for(const [i,script] of ['5023010','5033010','5034010','5023020','3003010','5014030','4053020','4063010'].entries()){
 const e=aaFoes[i]
 Object.assign(e,{script,atk:718.01703,effectHit:36})
 enemyScripts[script]={name:e.name,phases:phaseLife(e).length}
}
// Representative attack SPHitBase. Scripted enemies supply the value at cast time.
for(const [i,e] of aaFoes.entries())if(!e.script)e.skillEnergy=i===1?5:10
function builtStages(){
 const stage=(stageId,preset,enemies,opts={})=>stageCopy({stageId,preset,enemies,...opts})
 const training=n=>Array.from({length:n},(_,i)=>dummy(i,n))
 const list=['骑士（一）','骑士（二）','骑士（三）','将杀王棋','将杀王棋 · 绝境'].map((label,i)=>{
   const knight=i<3,hard=i===4
   return stage('aa11-'+(i+1),label,knight?aaFoes.slice(i*3,i*3+2):[aaFoes[i+6]],{
     mode:'aa',rule:['blood','armor','iron','king','hard'][i],quadrant:'none',rounds:hard?2:6,
     finish:'clear',limit:hard?400:800,nextWaves:knight?[[aaFoes[i*3+2]]]:[]})
 })
 return [...list,stage('training-3','三目标训练',training(3)),stage('training-1','单目标训练',training(1)),stage('training-5','五目标训练',training(5)),
   stage('break','击破训练',training(3).map((e,i)=>({...e,weak:['火'],tough:i===1?180:60}))),
   stage('skull','神颅 · 静态',training(3).map((e,i)=>({...e,name:['冰弱点手','贪欢的神颅','火弱点手'][i],hp:i===1?2732645:600000,tough:i===1?320:60,speed:i===1?192:100,res:{all:20,虚数:0,量子:0,[['冰','物理','火'][i]]:0},weak:['虚数','量子',['冰','物理','火'][i]]}))),...seasonalStages(),...importedStages.map(stageCopy)]
}
