// Versioned wire format. No callbacks, generated JS, localized action labels or internal guard keys.
const axisKinds={'命途行动':'pathAction','回合开始':'turnStart','普攻':'basic','强化普攻':'enhancedBasic','战技':'skill','强化战技':'enhancedSkill','终结技':'ultimate','秘技':'technique','追击':'followUp','追加攻击':'followUp','反击':'counter','额外回合':'extraTurn','召唤物':'summon','忆灵技':'memo','敌方行动':'enemy','转阶段':'phase','轮次':'round','换波':'wave','受控':'control','退场':'defeat','环境终结技':'environmentUlt','贪欢时刻':'feast','贪饕污染':'refill','插入行动':'interrupt','阿哈时刻':'aha','欢愉技':'elation','时刻结束':'showEnd','倒计时':'countdown','连携':'link','指令':'command','助战技':'support','敌方增援':'spawn','撤离':'exit',
 '关卡机制':'stageMechanic','敌方机制':'enemyMechanic','敌方追加行动':'enemyExtraTurn','天赋':'talent','奇缘':'affinity','忆灵天赋':'memoTalent','资源':'resource','特殊行动':'special','特殊攻击':'specialAttack','通常回合':'turn'}
const axisTime=x=>Number(x.toFixed(5))
function axisStep(r,i){
 return {step:i+1,av:axisTime(r.av),wave:r.wave,round:r.round,actor:r.uid,kind:axisKinds[r.kind]||'event',
   move:r.moveKind?(axisKinds[r.moveKind]||'event'):null,
   rng:r.rolls.map(t=>Math.floor(t.n*4294967296)),
   targets:[...new Set([...(r.incoming||[]),...r.hits.map(h=>h.targetId)].filter(Boolean))],
   commands:(r.choices||[]).map(c=>({index:c.pos,op:c.type,value:c.value,source:c.source})),
   damage:Math.round(r.damage),sp:r.after.shared.sp,joy:r.after.shared.joy??0}
}
// Wire data is independent of the local warehouse. Resolve stage names, gear
// and role definitions locally. Store per-battle choices separately from templates.
function axisStageName(s){
 const period=/^aa(\d+)-[123]$/.exec(s.stageId)
 return period?'第 '+period[1].padStart(3,'0')+' 期 · '+s.preset:s.preset
}
const axisOptions=['finish','limit','rounds','quadrant','sp','spMax','shared','ruleOptions','auto','globalSkills','ahaReserve','rates','meanCrit','augments']
const axisBuildKeys=['id','instance','rank','traces','disabledTraces','pieces','gear','bonus','tech','hp','energy','state','weights']
const axisPick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj[k]!==undefined).map(k=>[k,structuredClone(obj[k])]))
function axisBuild(u){
 const v=axisPick(u,axisBuildKeys)
 if(kits[u.id])v.gear=axisPick(u.gear,['cone','super'])
 return v
}
function exportAxis(cfg,result){
 const config={stage:axisStageName(cfg),team:cfg.team.map(axisBuild),...axisPick(cfg,axisOptions)}
 return {format:'ahalab.axis',version:3,seed:cfg.seed,config,steps:result.rows.map(axisStep),
   result:{cleared:result.cleared,av:axisTime(result.av),damage:Math.round(result.total)}}
}
function axisError(i,detail){throw Error('行动轴第 '+(i+1)+' 步 · '+detail)}
function axisFields(item,names){
 return item&&typeof item==='object'&&Object.keys(item).length===names.length&&names.every(k=>Object.hasOwn(item,k))
}
function validateAxis(a){
 if(a?.format!=='ahalab.axis'||a.version!==3)throw Error('无法识别行动轴格式或版本')
 const cfg=a.config
 if(!cfg||typeof a.seed!=='string'||!a.seed.trim()||Object.hasOwn(cfg,'seed'))
   throw Error('行动轴 Seed 缺失或重复')
 if(typeof cfg.stage!=='string'||!cfg.stage.trim()||Object.keys(cfg).some(k=>!['team','stage',...axisOptions].includes(k))||
    !Array.isArray(cfg.team)||!cfg.team.length||cfg.team.length>4||
    !Array.isArray(a.steps)||a.steps.length>16000||!axisFields(a.result,['cleared','av','damage'])||
    typeof a.result.cleared!=='boolean'||!Number.isFinite(a.result.av)||!Number.isInteger(a.result.damage)||
    Object.keys(a).some(k=>!['format','version','seed','config','steps','result'].includes(k)))throw Error('行动轴结构无效')
 let seq=0
 for(const [i,r] of a.steps.entries()){
   if(!Array.isArray(r?.rng)||r.rng.some(n=>!Number.isInteger(n)||n<0||n>4294967295))axisError(i,'随机记录格式错误')
   if(!axisFields(r,['rng','step','av','wave','round','actor','kind','move','targets','commands','damage','sp','joy'])||
      !(r.move===null||typeof r.move==='string')||!Array.isArray(r.targets)||r.targets.some(t=>typeof t!=='string')||
      !Number.isInteger(r.wave)||r.wave<1||!Number.isInteger(r.round)||r.round<1||
      !Number.isInteger(r.damage)||!Number.isFinite(r.sp)||!Number.isFinite(r.joy)||
      r.step!==i+1||!Array.isArray(r.commands)||!Number.isFinite(r.av)||r.av<0||
      typeof r.actor!=='string'||typeof r.kind!=='string')axisError(i,'步骤格式错误')
   for(const c of r.commands){
     if(!axisFields(c,['index','op','value','source'])||c.index!==seq++||typeof c.op!=='string'||typeof c.value!=='string'||!['manual','auto','plan'].includes(c.source))
       axisError(i,'指令格式或序号错误')
   }
 }
 return a
}
function axisRoster(){
 return Object.fromEntries(catalogList(roles,defaults).map(r=>[r.id,r]))
}
// Fields can describe transient counters as well as editable starting values.
// Only the role's initial state declares a field's input type.
function checkRoleResources(role,state){
 for(const [key,[label]] of Object.entries(role.fields||{})){
   const init=role.state?.[key],value=state?.[key]
   if(typeof init==='boolean'){
     if(typeof value==='boolean'||value===0||value===1)continue
   }else if(Number.isFinite(init)){
     if(Number.isFinite(value))continue
   }else if(init===undefined){
     if(value===undefined||Number.isFinite(value))continue
   }else if(value===null||typeof value===typeof init)continue
   throw Error('角色资源格式错误 · '+role.name+' · '+label)
 }
}
function axisMember(input,roster,lookup){
 const spec=typeof input==='string'||typeof input==='number'?{id:String(input)}:input
 if(!spec||typeof spec!=='object'||Object.keys(spec).some(k=>!axisBuildKeys.includes(k)&&k!=='name'))
   throw Error('行动轴角色字段无效，请提供实例数据')
 const id=String(spec.id??spec.name??'')
 const matches=Object.hasOwn(roster,id)?[roster[id]]:Object.values(roster).filter(r=>r.name===id)
 if(matches.length!==1)throw Error('行动轴找不到唯一角色「'+id+'」，请核对编号或加载角色脚本')
 const r=matches[0]
 let base=defaultBuild(r)
 if(spec.instance&&spec.pieces===undefined){
   const options=lookup?lookup(r.id):[base,...(r.featured?[e2build(r)]:[]),...(r.gear&&r.maxRank===6?[fullBuild(r)]:[])]
   const local=options.find(u=>u.instance===spec.instance)
   if(!local)throw Error('角色仓库中找不到「'+r.name+' · '+spec.instance+'」')
   base=structuredClone(local)
 }else if(!spec.instance&&Object.keys(spec).some(k=>!['id','name'].includes(k)))base.instance='行动轴配装'
 if(spec.gear&&Object.keys(spec.gear).some(k=>!['cone','super'].includes(k))&&kits[r.id])throw Error('请用 pieces 填写遗器，用 gear 填写光锥和叠影')
 const v={...base,...axisPick(spec,axisBuildKeys),id:r.id}
 for(const key of ['state','traces','gear'])v[key]={...base[key],...v[key]}
 if(v.disabledTraces!==undefined&&(!Array.isArray(v.disabledTraces)||new Set(v.disabledTraces).size!==v.disabledTraces.length||!v.disabledTraces.every(k=>r.traceNodes?.includes(k))))throw Error('行迹开关无效 · '+r.name)
 if(!Number.isInteger(v.rank)||v.rank<0||v.rank>(r.maxRank??r.rank)||typeof v.tech!=='boolean'||
    typeof v.instance!=='string'||!v.instance.trim()||!Number.isFinite(v.hp)||v.hp<=0||v.hp>100||
    !Number.isFinite(v.energy)||!v.bonus||Array.isArray(v.bonus)||typeof v.bonus!=='object'||
    !Object.values(v.state).every(x=>Number.isFinite(x)||typeof x==="boolean"||typeof x==="string"||x===null)||![v.bonus,v.traces].every(o=>Object.values(o).every(Number.isFinite))||
    !Object.entries(r.traces||{}).every(([k,max])=>Number.isInteger(v.traces[k])&&v.traces[k]>=1&&v.traces[k]<=max))
   throw Error('行动轴角色实例有误 · '+r.name)
 checkRoleResources(r,v.state)
 if(kits[r.id]){
   v.gear.cone=String(v.gear.cone)
   if(!validCone(r,v.gear))
     throw Error('行动轴光锥或叠影有误 · '+r.name)
   recompute(v)
 }
 return v
}
function axisConfig(a,stages=builtStages(),roster=axisRoster(),lookup){
 // The short form has no recorded outcomes. It is always a new simulation.
 const recorded=a?.format!==undefined||a?.steps!==undefined||a?.result!==undefined
 const input=recorded?validateAxis(a).config:a
 if(!input||!Array.isArray(input.team)||!input.team.length||input.team.length>4||
    Object.keys(input).some(k=>!['seed','stage','team',...axisOptions].includes(k)))throw Error('行动轴需要关卡名和 1 至 4 名角色')
 const matches=stages.filter(s=>axisStageName(s)===input.stage)
 if(!matches.length)throw Error('关卡仓库中找不到「'+(input.stage||'')+'」，请先添加同名关卡')
 if(matches.length>1)throw Error('关卡「'+input.stage+'」重名，请先在仓库中改名')
 const team=input.team.map(v=>axisMember(v,roster,recorded?undefined:lookup))
 if(new Set(team.map(v=>v.id)).size!==team.length)throw Error('行动轴中角色重复')
 const base=scenario(roster),seed=String(a.seed??base.seed)
 if(!seed.trim())throw Error('行动轴 Seed 不能为空')
 const cfg={...base,...stageCopy(matches[0]),...axisPick(input,axisOptions),seed,team}
 if(typeof cfg.meanCrit!=='boolean'||input.globalSkills&&Object.values(input.globalSkills).some(t=>typeof t!=='boolean'))throw Error('行动轴设置无效')
 cfg.rates={...base.rates,...cfg.rates}
 cfg.shared={...matches[0].shared,...cfg.shared}
 cfg.sp=Math.min(cfg.sp,openingCap(cfg,roster))
 validateStage(stageCopy(cfg))
 return cfg
}
function replayAxis(a,stages){
 return runRecordedAxis(a,stages,false)
}
// An explicit comparison is for an edited script. Never fall back here
// silently when strict import fails. A different action is a different test.
function recalculateAxis(a,stages){
 if(!a?.format)throw Error('重算需要包含原操作的完整行动轴')
 return runRecordedAxis(a,stages,true)
}
function runRecordedAxis(a,stages,compare){
 const cfg=axisConfig(a,stages)
 if(!a.format)return {cfg,result:simulate(cfg)}
 // An autonomous special attack may be split out of its parent's row.
 // Only permit that in comparison mode, without a decision or time advance.
 const automatic=(step,prev)=>!!(compare&&step&&prev&&step.kind==='specialAttack'&&!step.commands.length&&step.move===null&&step.av===prev.av&&step.wave===prev.wave&&step.round===prev.round)
 let skipped=0,scanned=0,insertions=0
 const queue=a.steps.flatMap((s,i)=>{
   if(automatic(s,a.steps[i-1]))skipped++
   return s.commands.map(c=>({...c,row:i-skipped}))
 })
 // Manual inputs are binding. Auto and planned inputs must remain reproducible.
 const result=simulate(cfg,false,null,({pos,type,live,rows})=>{
   const c=queue[pos]
   while(compare&&scanned<rows.length){
     const i=scanned++,row=rows[i]
     if(row.kind==='特殊攻击'&&i&&automatic(axisStep(row,i),axisStep(rows[i-1],i-1)))insertions++
   }
   const position=rows.length-insertions
   // At a time limit an automatic hold may have no following action to attach to.
   if(!c&&type==='ult'&&position===a.steps.length-skipped)return
   if(!c||type!==c.op||position!==c.row)axisError(rows.length,'指令 '+pos+' 的时机或类型不匹配')
   if(!live.some(o=>String(o.id)===c.value))axisError(c.row,'指令 '+pos+' 的选项不可用')
   if(c.source==='manual')return c.value
 })
 const changes=[]
 function check(actual,expected,i,step=false){
   if(!expected||!actual){
     // With unchanged commands the killing blow can move between a skill and
     // its immediate follow-up. Never accept a new decision, wave or AV.
     const tail=actual||expected,last=(actual?reproduced:a).steps[tail.step-2]
     if(compare&&step&&last&&tail&&!tail.commands.length&&tail.move===null&&tail.wave===last.wave&&tail.round===last.round&&tail.av===last.av&&
        ['followUp','counter','memoTalent','link','talent','summon','event','showEnd','support'].includes(tail.kind)){
       changes.push({step:i+1,field:'tail',before:expected??null,after:actual??null})
       return
     }
     axisError(i,'记录长度不匹配')
   }
   for(const k of Object.keys(actual)){
     if(compare&&step&&k==='step')continue
     if(compare&&step&&['av','round','rng','targets','damage','sp','joy'].includes(k)){
       const after=actual[k],before=expected[k]
       const same=Array.isArray(after)?after.length===before.length&&after.every((v,j)=>v===before[j]):after===before
       if(!same)changes.push({step:i+1,field:k,before,after})
       continue
     }
     if(k==='commands'){
       if(actual.commands.length!==expected.commands.length)axisError(i,'选择数量不匹配')
       actual.commands.forEach((c,j)=>check(c,expected.commands[j],i))
     }else if(k==='rng'){
       if(actual.rng.length!==expected.rng.length||actual.rng.some((v,j)=>v!==expected.rng[j]))axisError(i,'Seed 或随机抽样顺序不匹配')
     }else if(k==='targets'){
       if(actual.targets.length!==expected.targets.length||actual.targets.some((v,j)=>v!==expected.targets[j]))axisError(i,'命中目标与重算结果不匹配')
     }else if(actual[k]!==expected[k])axisError(i,k+' 与重算结果不匹配')
   }
 }
 const reproduced=exportAxis(cfg,result)
 const next=reproduced.steps,prior=a.steps
 for(let i=0,j=0;i<next.length||j<prior.length;){
   const added=automatic(next[i],next[i-1]),removed=automatic(prior[j],prior[j-1])
   if(added!==removed){
     changes.push({step:i+1,field:'specialAttack',before:removed?prior[j++]:null,after:added?next[i++]:null})
     continue
   }
   check(next[i],prior[j],i,true)
   i++;j++
 }
 if(!compare)check(reproduced.result,a.result,Math.max(0,a.steps.length-1))
 if(result.orders.applied.length)cfg.orders=result.orders.applied
 if(compare)return {cfg,result,comparison:{before:a.result,after:reproduced.result,changes}}
 return {cfg,result}
}
