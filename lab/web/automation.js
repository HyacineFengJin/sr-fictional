const tactics={
 mode:['行动逻辑',{plan:'推演 · 争取更好成绩',smart:'策略 · 按技能机制决策',simple:'基础 · 有大就开'}],
 horizon:['推演范围',{60:'60 AV · 短',100:'100 AV · 标准',150:'150 AV · 长'}],
 ahaAssist:['圣婴 · 额外阿哈',{auto:'自动判断',use:'充满立即使用',hold:'持续保留'}],
 ally:['单体辅助目标',{auto:'自动 · 看行动进度和缺能','1':'优先 1 号位','2':'优先 2 号位','3':'优先 3 号位','4':'优先 4 号位'}],
 dice:['归寂 · 收束命运的博弈',{auto:'自动判断',first:'第一个效果',second:'第二个效果',third:'第三个效果',23:'优先额外阿哈回合',25:'优先屏障',27:'优先护盾',29:'优先火伤与震荡',31:'优先虚弱'}],
 hand:['圣婴 · 攻击与阿哈救援目标',{auto:'自动 · 救出被抓队员',left:'左手',right:'右手',outerLeft:'外侧左手',outerRight:'外侧右手'}],
 gun:['圣婴 · 轮盘追加开枪',{auto:'自动 · 权衡风险与能量',stop:'首枪后放弃',fire:'持续开枪'}]
}
function autoSettings(a={}){
 return Object.fromEntries(Object.entries(tactics).map(([k,[,list]])=>[k,Object.hasOwn(list,a?.[k])?String(a[k]):({mode:'smart',ally:a?.mode==='plan'?'auto':'1',horizon:'100'}[k]||'auto')]))
}
function autoPlan(){
 const values=autoSettings(cfg.auto)
 const scripts=new Set(stageWaves(cfg).flat().flatMap(e=>[e,...(e.reserve||[])]).map(e=>String(e.script)))
 const dice=scripts.has('801503006'),skull=scripts.has('503501202')
 const captureRules=skull?[
   ['114','messengerToCaptured','「骇域漫游的信使」四件套加速'],
   ['133','performerToCaptured','「戏梦点星的伶人」四件套暴伤']
 ].filter(([id])=>cfg.team.some(u=>u.gear?.outer===id)):[]
 const field=k=>selectBox(k,...tactics[k],values[k])
 modal('自动战斗策略','<div class="tacticGrid">'+field('mode')+field('ally')+'</div><div class="planConfig">'+field('horizon')+'<p>只在当前选择分叉，后面沿用快速策略。全灭关优先比较清场用时，限时关比较伤害。固定目标和环境偏好优先，推演可能需要几秒。</p></div><p class="quickConfig">策略模式会等待施放时机、保点或补增益。基础模式有大就开。两种模式都支持在行动详情中改这一步。</p>'+
 (dice||skull?'<h4>环境交互</h4>':'')+(dice?field('dice')+'<p>关卡给归寂指定的固定位置优先。想要的效果没出现时，改用当前骰池的自动选择。</p>':'')+
 (skull?'<div class="tacticGrid">'+field('hand')+field('gun')+'</div>'+field('ahaAssist')+'<p>左右以画面为准。自动救援直接读取藏身位置，相当于已知答案。接枪角色由敌方选定。推演会把当前一枪的成功与炸膛结果按估算概率加权。策略模式会回避高风险，并在危血或能量较高时优先放弃追加开枪。可在行动轴筛选「环境交互」查看每次选择。</p>':'')+
 (captureRules.length?'<h4>被抓期间的套装增益</h4>'+captureRules.map(([,k,label])=>checkbox(k,'被抓角色也能获得'+label,cfg.shared?.[k])).join('')+
   '<p>待实测。默认只影响在场成员。改变后可能影响救援后的速度或伤害。</p>':''),
 f=>{
   for(const [,key] of captureRules){
     if(f.has(key))(cfg.shared??={})[key]=true
     else if(cfg.shared)delete cfg.shared[key]
   }
   cfg.auto=autoSettings({...values,...Object.fromEntries(f)});changed();run()
 },'应用并试算',false)
 const mode=dlog.querySelector('[name=mode]'),ally=dlog.querySelector('[name=ally]')
 const sync=()=>{dlog.querySelector('.planConfig').hidden=mode.value!=='plan';dlog.querySelector('.quickConfig').hidden=mode.value==='plan'}
 mode.onchange=()=>{if(mode.value==='plan')ally.value='auto';sync()}
 sync()
}
const environmentDecision=d=>['选敌','选手','轮盘','收束命运的博弈','额外阿哈'].includes(d.kind)
function decisionView(r){
 return (r.decisions||[]).map(d=>'<details class="gainList tacticReason" '+(environmentDecision(d)?'open':'')+'><summary>'+icon('ChevronRight',14)+esc(d.kind)+' · '+esc(d.label)+'</summary><div class="effectBody"><p>'+esc(d.why)+'</p>'+
 (d.options?.length?'<div class="tacticOptions">'+d.options.map(o=>'<span class="'+(o.label===d.label?'chosen':'')+'">'+esc(o.label)+(o.enabled?'':' · 不可用')+'</span>').join('')+'</div>':'')+'</div></details>').join('')
}
