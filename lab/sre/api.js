// One registry supplies both the type checker and the machine-readable API.
function srAPI(){
 const methods=new Map(),refs=new Map(),fields=new Map(),events=new Map()
 function resourceTicks(n,scale){
   if(scale===1)return Number.isSafeInteger(n)&&n>=0?n:NaN
   if(!Number.isFinite(n)||n<0)return NaN
   const x=n*scale
   // Round the resulting balance half up. Correct binary tails like
   // 1.005 * 100 = 100.49999999999999 without rounding down a whole tick.
   const half=Math.floor(x)+.5
   const ticks=Math.round(x<half&&half-x<=Math.min(1e-6,2*Number.EPSILON*x)?half:x)
   return Number.isSafeInteger(ticks)&&Math.round(ticks/scale*scale)===ticks?ticks:NaN
 }
 const aliases=(map,names,value)=>{for(const key of names.split('|'))map.set(key,value)}
 const ref=(names,type,get,mode='read')=>aliases(refs,names,{type,get,mode})
 const prop=(type,names,result,get)=>{if(!fields.has(type))fields.set(type,new Map());aliases(fields.get(type),names,{type:result,get})}
 const event=(names,key,type)=>aliases(events,names,{key,types:type?[type]:[]})
 const fn=(names,signature,type,run,mode='read')=>{
   const params=signature?signature.split(' ').map(part=>{
     const [names,t]=part.split(':')
     return {names:names.split('|'),type:t.replace('?',''),optional:t.endsWith('?')}
   }):[]
   aliases(methods,names,{names:names.split('|'),params,type,run,mode})
 }
 const act=(names,sig,run)=>fn(names,sig,'void',run,'write')
 // Event handles cannot be authored as values or declared as user parameters.
 // A live handle is required to alter the matching synchronous decision.
 const intercept=(names,type,params,run)=>{
   act(names,'事件|event:'+type+(params?' '+params:''),run)
   methods.get(names.split('|')[0]).immediate=true
 }
 const stats={攻击百分比:'atkPct',生命百分比:'hpPct',防御百分比:'defPct',治疗量:'healing',效果命中:'ehr',效果抵抗:'effectRes',击破效率:'efficiency',易伤:'vul',减防:'defDown',欢愉度:'el',生命:'hp',攻击力:'atk',防御力:'def',速度:'spd',暴击率:'cr',暴击伤害:'cd',增伤:'dmg',抗性穿透:'pen',能量恢复效率:'err',击破特攻:'be',无视防御:'ignore'}
 Object.assign(stats,{速度百分比:'spdPct',减速:'slow',疲软:'fatigue',护盾量:'shieldBonus',受击权重:'aggro',
   directVul:'直伤易伤',breakVul:'击破易伤',superBreakVul:'超击破易伤',elationVul:'欢愉易伤'})
 for(const [element,en] of Object.entries({物理:'physical',风:'wind',火:'fire',冰:'ice',雷:'lightning',量子:'quantum',虚数:'imaginary'})){
   stats[element+'伤害']=element;stats[element+'穿透']=element+'穿透';stats[element+'减抗']=element+'ResDown'
   stats[en+'Damage']=element;stats[en+'Pen']=element+'穿透';stats[en+'ResDown']=element+'ResDown'
 }
 const statKey=name=>Object.hasOwn(stats,name)?stats[name]:Object.values(stats).includes(name)?name:null
 const stat=name=>statKey(name)??(()=>{throw Error('未知面板属性 '+name)})()
 const needUnit=u=>{if(!u)throw Error('空目标，请先用 存在 / exists 判断');return u}
 const isSprite=u=>!!u?.isMemo&&u.owner?.memosprite?.unit===u
 const isAlly=u=>!!u?.role||isSprite(u)
 const ally=u=>{if(!isAlly(needUnit(u)))throw Error('此处需要我方角色或忆灵');return u}
 const foe=u=>{if(isAlly(needUnit(u)))throw Error('此处需要敌方单位');return u}
 const master=u=>isSprite(u)?u.owner:u
 const sprite=u=>u.memosprite?.active?u.memosprite.unit:undefined
 const maxHP=(u,c)=>{
   if(!isAlly(u))return u.base.hp
   if(c.p)throw Error('面板计算中不可读取我方实时生命上限，请使用白值生命或入场生命上限')
   return c.b.stat(u).hp
 }
 const action=c=>{if(!c.b.action)throw Error('当前不在行动内，请先排队');return c.b.action}
 const from=(target,name,owner)=>{
   const uid=needUnit(owner).uid
   if(!Array.isArray(needUnit(target).buffs))throw Error('此目标不能持有状态')
   return target.buffs.find(f=>f.name===name&&f.by===uid)
 }
 const mark=(c,e,name)=>from(e,name,c.u)
 const stacks=(c,e,name)=>mark(c,e,name)?.layers??0
 // A typed status and a free-form mark must never silently overwrite one another.
 const stateOf=(target,effect,owner)=>{
   const old=from(target,effect.name,owner)
   if(old&&!old.srStatus)throw Error('已有同来源的普通效果 '+effect.name)
   return old
 }
 const requireFreeMark=(c,target,name)=>{
   const old=mark(c,target,name)
   if(old?.srStatus)throw Error('请使用状态操作修改 '+name)
   return old
 }
 const statusSide=k=>['vul','fatigue'].includes(k)?'both':
   k==='defDown'||k==='slow'||k.endsWith('ResDown')||k.endsWith('易伤')?'enemy':'ally'
 function statusMods(target,effect,layers){
   const mods={}
   for(const [stat,n] of Object.entries(effect.mods)){
     if(statusSide(stat)==='enemy'&&isAlly(target))throw Error(effect.name+' 的 '+stat+' 只对敌方生效')
     if(statusSide(stat)==='ally'&&!isAlly(target))throw Error(effect.name+' 的 '+stat+' 只对我方生效')
     const pct=stat.endsWith('Pct'),key=pct?stat.slice(0,-3):stat
     const per=pct?target.white[key]*n/100:n
     mods[key]=(mods[key]??0)+per*layers
     if(!Number.isFinite(mods[key]))throw Error('状态属性超出范围 '+effect.name)
   }
   return mods
 }
 function changeStatus(c,target,effect,op,layers=1){
   const old=stateOf(target,effect,c.u),before=old?.layers??0,name=effect.name
   if(!Number.isSafeInteger(layers)||layers<1)throw Error('层数必须是正整数 '+name)
   if(op==='consume'&&layers>before)throw Error('状态层数不足 '+name)
   if(op==='remove'&&!old)return
   const apply=op==='apply',reason=apply&&old?'refresh':op
   const after=apply?Math.min(effect.cap,before+layers):op==='consume'?before-layers:0
   if(after){
     const mods=statusMods(target,effect,after)
     // Build the complete status before any listener reads it. Consuming
     // layers keeps its remaining time, even during the target's own turn.
     const f=apply?c.b.buff(target,name,effect.turns,{},c.u):old
     Object.assign(f,{srStatus:true,layers:after,mods,info:name+' '+after+' / '+effect.cap+' 层'})
   }else target.buffs.splice(target.buffs.indexOf(old),1)
   if(!apply)c.b.note(target.name+' · '+name+' '+before+' → '+after+' 层')
   c.b.emit('srStatusChange',{unit:c.u,target,name,before,after,reason,turns:apply?effect.turns:after?old.turns:0})
   if(apply&&effect.mods.defDown>0)c.b.emit('defDown',{unit:c.u,enemy:target})
 }
 ref('宇宙场景|inUniverse','bool',c=>['模拟宇宙','差分宇宙'].includes(c.b.world.scene))
 ref('开战者|engager','bool',c=>c.b.world.engager===c.u.id)
 ref('普通战利品数|chests','num',c=>c.b.world.chests??0)
 ref('可选友方|available','group',c=>c.b.available())
 ref('场上友方|fieldAllies','group',c=>c.b.available().flatMap(u=>u.memosprite?.targetable&&sprite(u)?[u,sprite(u)]:[u]))
 ref('在场全体|teamAllies','group',c=>c.b.available().flatMap(u=>sprite(u)&&(u.memosprite.targetable||u.memosprite.inField)?[u,sprite(u)]:[u]))
 ref('自身|self','unit',c=>c.u)
 ref('星魂|rank','num',c=>c.u.rank)
 ref('已开秘技|tech','bool',c=>!!c.u.tech)
 ref('战技点|sp','num',c=>c.b.world.sp)
 ref('已支付能量|energyPaid','num',c=>c.u.energyPaid??0)
 ref('敌方全体|enemies','group',c=>c.b.targets())
 ref('我方全体|party','group',c=>c.b.party.slice())
 ref('当前行动值|av','num',c=>c.b.time)
 ref('当前轮次|round','num',c=>c.b.round)
 ref('当前波次|wave','num',c=>c.b.wave)
 for(const [names,type,get] of [
   ['名称|name','text',u=>u.name],['编号|id','text',u=>u.id??''],['命途|path','text',u=>master(u).role?.path??''],
   ['是忆灵|isMemo','bool',isSprite],['忆师|owner','unit',u=>isSprite(u)?u.owner:undefined],
   ['忆灵|sprite','unit',sprite],['入场生命上限|entryHp','num',u=>u.base.hp],
   ['护盾|shield','num',u=>u.shield||0],['韧性|toughness','num',u=>foe(u).tough],
   ['属性|element','text',u=>u.element||''],['剩余路程|gauge','num',u=>u.gauge??0],
   ['生命|hp','num',u=>u.hp],['生命上限|maxHp','num',maxHP],['能量|energy','num',u=>u.energy??0],
   ['能量上限|maxEnergy','num',u=>u.maxEnergy??0],['位置|slot','num',u=>u.slot],
   ['白值攻击|baseAtk','num',u=>ally(u).white.atk],['白值速度|baseSpd','num',u=>ally(u).white.spd],
   ['白值防御|baseDef','num',u=>ally(u).white.def],['白值生命|baseHp','num',u=>ally(u).white.hp],
   ['原型编号|prototypeId','text',u=>u.role?.prototypeId??u.id??''],
   ['联动身份|identity','text',u=>u.role?.identity??u.role?.prototypeId??u.id??''],['我方|isAlly','bool',isAlly],
   ['星魂|rank','num',u=>master(ally(u)).rank],['生命比例|hpRatio','num',(u,c)=>u.hp/maxHP(u,c)],
   ['韧性上限|maxToughness','num',u=>foe(u).maxTough],['已击破|broken','bool',u=>foe(u).maxTough>0&&u.tough<=0],
   ['精英|elite','bool',u=>!!u.elite],['冻结|frozen','bool',u=>!!u.frozen]
 ])prop('unit',names,type,(u,c)=>get(needUnit(u),c))
 for(const [names,key,t] of [
   ['战斗开始|boot','boot'],['攻击开始|attackStart','attackStart','attack'],['攻击结束|attackEnd','attackEnd','attack'],
   ['攻击结算完毕|attackResolved','attackResolved','attack'],['实际削韧|stanceDamage','stanceDamage','stanceEvent'],
   ['造成伤害|damage','damage','hit'],['换波|waveStart','waveStart','entry'],['敌人入场|enemyEnter','enemyEnter','entry'],
   ['敌人离场|enemyLeave','enemyLeave','leave'],['转阶段|phaseStart','phaseStart','entry'],
   ['生命流失|hpLoss','hpLoss','loss'],['受到治疗|healed','healed','heal'],['倒下|death','death','actor'],
   ['击杀|kill','kill','kill'],['回合开始|turnStart','turnStart','turn'],['回合结束|turnEnd','turnEnd','turn'],
   ['施放终结技|ultimateStart','ultimate','actor'],['终结技后|ultimateEnd','ultimateEnd','actor'],
   ['选择招式后|moveStart','moveStart','move'],['招式结束|moveEnd','moveEnd','move'],
   ['轮次开始|roundStart','roundStart','round'],['获得护盾|shielded','shield','actor'],
   ['韧性恢复前|beforeToughnessRecovery','beforeToughnessRecovery','recoveryEvent'],
   ['韧性恢复后|toughnessRecovered','toughnessRecovered','actor'],
   ['治疗前|beforeHeal','beforeHeal','incomingHeal'],
   ['战技点恢复结算|spRestore','spRestore','spRestoreEvent'],
   ['忆灵回合开始|memoTurnStart','memoTurnStart','memoEvent'],['忆灵回合结束|memoTurnEnd','memoTurnEnd','memoEvent'],
   ['忆灵受击前|beforeMemoHurt','beforeMemoHurt','incomingEvent'],['忆灵受击|memoHurt','memoHurt','memoHurtEvent'],
   ['忆灵生命流失|memoLoss','memoLoss','memoLossEvent'],['忆灵受到治疗|memoHeal','memoHeal','memoHealEvent'],
   ['忆灵倒下|memoDefeat','memoDefeat','memoHurtEvent'],
   ['自身负面免疫判定|beforeSelfDebuff','beforeSelfDebuff','debuffEvent'],['负面附加前|beforeDebuff','beforeDebuff','debuffEvent'],
   ['受控前|beforeControl','beforeControl','controlEvent'],['受击前|beforeHurt','beforeHurt','incomingEvent'],
   ['致命伤害|lethal','lethal','lethalEvent'],
   ['受击分段损血|hurtPart','hurtPart','hurt'],['受击|hurt','hurt','hurt'],['战技点消耗|spent','spent','spent'],['回能后|energized','energized','gain'],
   ['行动结算|actionResolved','actionResolved','resolved'],['击破|break','break','kill'],
   ['状态变化|statusChange','srStatusChange','statusEvent'],['指定友方后|allyTargeted','targetAlly','targetEvent'],
   ['资源变化|resourceChange','srResourceChange','resourceEvent'],
   ['战技点恢复|spGain','spGain','spEvent'],['弱点击破|weaknessBroken','weaknessBroken','kill'],
   ['敌方回合开始|enemyTurnStart','enemyTurnStart','actor'],['敌方单次攻击开始|enemyAttackStepStart','enemyAttackStepStart','enemyAttackStart'],
   ['敌方单次攻击结束|enemyAttackStepEnd','enemyAttackStepEnd','enemyAttackStep'],['敌方攻击结束|enemyAttackEnd','enemyAttackEnd','enemyAttack'],
   ['攻击本体结束|attackPayloadEnd','attackPayloadEnd','attack'],['超击破结算前|beforeSuperBreak','beforeSuperBreak','attack'],
   ['超击破结算后|afterSuperBreak','afterSuperBreak','attack']
 ])event(names,key,t)
 for(const type of ['actor','attack','hit','kill','turn','spent','gain','resolved','loss','heal','move','hurt','statusEvent','targetEvent','enemyAttack','enemyAttackStart','enemyAttackStep','spEvent','stanceEvent'])prop(type,'单位|unit','unit',x=>x.unit)
 for(const type of ['hit','kill','leave','stanceEvent'])prop(type,'目标|enemy','unit',x=>x.enemy)
 for(const type of ['attack','entry'])prop(type,'目标集|enemies','group',x=>Array.from(x.enemies))
 for(const type of ['statusEvent','targetEvent'])prop(type,'目标|target','unit',x=>x.target)
 for(const type of ['status','statusEvent'])prop(type,'名称|name','text',x=>x.name)
 prop('recoveryEvent','单位|unit','unit',x=>x.unit)
 prop('recoveryEvent','已延后|delayed','bool',x=>x.prevent)
 for(const event of ['memoEvent','memoHurtEvent','memoLossEvent','memoHealEvent']){
   prop(event,'单位|unit|忆师|owner','unit',x=>x.unit)
   prop(event,'忆灵|memo','unit',x=>x.memo)
   if(event!=='memoEvent')prop(event,'来源|from','unit',x=>x.from)
 }
 for(const event of ['memoLossEvent','memoHurtEvent'])prop(event,'损失|loss','num',x=>x.loss)
 prop('memoHurtEvent','有盾|shielded','bool',x=>x.shielded)
 prop('memoHealEvent','实际|actual','num',x=>x.amount)
 prop('memoHealEvent','原始|raw','num',x=>x.raw)
 prop('incomingHeal','单位|unit','unit',x=>x.unit)
 prop('incomingHeal','来源|from','unit',x=>x.from)
 prop('incomingHeal','原始|raw','num',x=>x.raw)
 prop('spRestoreEvent','单位|unit','unit',x=>x.unit)
 prop('spRestoreEvent','原始|amount','num',x=>x.amount)
 prop('spRestoreEvent','实际|actual','num',x=>x.actual)
 prop('spRestoreEvent','溢出|overflow','num',x=>x.overflow)
 prop('status','上限|cap','num',x=>x.cap)
 prop('status','持续|turns','num',x=>x.turns)
 prop('statusEvent','原层数|before','num',x=>x.before)
 prop('statusEvent','现层数|after','num',x=>x.after)
 prop('statusEvent','剩余回合|turns','num',x=>x.turns)
 prop('statusEvent','原因|reason','text',x=>x.reason)
 prop('statusEvent','到期|expired','bool',x=>x.reason==='expire')
 for(const [names,key,type] of [
   ['名称|name','name','text'],['标签|label','label','text'],['命途|path','path','text'],
   ['单位|unit','unit','unit'],['触发者|actor','actor','unit'],
   ['共享|shared|是否共享','shared','bool'],['同项目|sameProject','sameProject','bool'],
   ['原值|before','before','num'],['现值|after','after','num'],['变化量|delta','delta','num'],
   ['上限|cap','cap','num'],['精度|precision','precision','num'],['溢出|overflow','overflow','num']
 ])prop('resourceEvent',names,type,x=>x[key])
 prop('targetEvent','类别|kind','text',x=>x.kind)
 prop('targetEvent','群体|group','bool',x=>!!x.group)
 prop('spEvent','实际|actual','num',x=>x.amount)
 prop('enemyAttack','目标集|targets','group',x=>x.victims.slice())
 for(const type of ['enemyAttackStart','enemyAttackStep']){
   prop(type,'目标集|targets','group',x=>x.victims.slice())
   prop(type,'索引|step','num',x=>x.step)
   prop(type,'总次数|segments','num',x=>x.segments)
   prop(type,'不可反击|noCounter','bool',x=>!!x.noCounter)
 }
 prop('enemyAttackStep','带盾目标|shielded','group',x=>x.shielded.slice())
 prop('stanceEvent','削韧量|amount','num',x=>x.amount)
 prop('stanceEvent','虚韧性|exo','bool',x=>!!x.exo)
 prop('stanceEvent','转移|transfer','bool',x=>!!x.transfer)
 prop('round','轮次|number','num',x=>x.round)
 prop('move','名称|name','text',x=>x.move.name)
 prop('move','类别|kind','text',x=>x.move.kind)
 prop('move','额外|extra','bool',x=>!!x.extra)
 prop('move','强化|enhanced','bool',x=>x.move===x.unit.role.enhanced)
 for(const type of ['controlEvent','debuffEvent','incomingEvent','lethalEvent']){
   prop(type,'单位|unit','unit',x=>x.unit)
   prop(type,'来源|from','unit',x=>x.from)
 }
 for(const type of ['controlEvent','debuffEvent','lethalEvent'])prop(type,'已阻止|prevented','bool',x=>!!x.prevent)
 for(const type of ['controlEvent','debuffEvent']){
   prop(type,'名称|name','text',x=>x.name)
   prop(type,'持续回合|turns','num',x=>x.turns)
 }
 prop('debuffEvent','控制|control','bool',x=>!!x.control)
 prop('debuffEvent','持续伤害|dot','bool',x=>!!x.dot)
 prop('incomingEvent','当前伤害|amount','num',x=>x.amount)
 prop('incomingEvent','有盾|shielded','bool',x=>!!x.shielded)
 prop('lethalEvent','施救者|rescuer','unit',x=>x.source)
 prop('lethalEvent','恢复值|restore','num',x=>x.restore??0)
 prop('hurt','损失|loss','num',x=>x.loss)
 prop('hurt','有盾|shielded','bool',x=>!!x.shielded)
 prop('hurt','攻击者|from','unit',x=>x.from)
 prop('loss','损失|loss','num',x=>x.loss)
 prop('heal','实际|actual','num',x=>x.amount)
 for(const type of ['loss','heal'])prop(type,'来源|from','unit',x=>x.from)
 prop('heal','原始|raw','num',x=>x.raw)
 prop('turn','额外|extra','bool',x=>!!x.extra)
 prop('attack','类别|tag','text',x=>x.tag)
 prop('attack','强化|enhanced','bool',x=>!!x.enhanced)
 prop('attack','编号|id','num',x=>x.id)
 prop('hit','首次命中|firstHit','bool',x=>!!x.hit.firstHit)
 prop('hit','分段序号|frame','num',x=>x.hit.frame??0)
 prop('hit','原生命|oldHp','num',x=>x.old)
 prop('hit','属于攻击|inAttack','bool',x=>!!x.hit.attack)
 prop('hit','伤害类型|tag','text',x=>x.hit.tag)
 prop('hit','形式|type','text',x=>x.hit.type)
 prop('hit','自定义|custom','bool',x=>!!x.hit.srCustom)
 prop('hit','标签|label','text',x=>x.hit.name)
 prop('hit','基数|base','num',x=>x.hit.base)
 prop('hit','倍率|ratio','num',x=>x.hit.n)
 prop('hit','增益因子|bonusFactor','num',x=>x.hit.bonus)
 prop('hit','压制值|suppression','num',x=>x.hit.suppression??0)
 prop('hit','伤害值|value','num',x=>x.hit.value)
 prop('hit','实际扣血|taken','num',x=>x.hit.taken)
 prop('hit','暴击|crit','bool',x=>!!x.hit.crit)
 prop('hit','属性|element','text',x=>x.hit.element)
 prop('hit','攻击编号|attackId','num',x=>x.hit.attack??0)
 prop('hit','攻击类别|attackTag','text',x=>x.hit.attack?x.attack?.tag??'':'')
 prop('spent','支付资源|used','text',x=>x.used)
 prop('gain','固定|fixed','bool',x=>x.fixed)
 prop('gain','实际|actual','num',x=>x.actual)
 prop('gain','来源|source','text',x=>x.source??'')
 prop('resolved','类别|kind','text',x=>x.kind)
 fn('最小|min','a:num b:num','num',(_,a,b)=>Math.min(a,b))
 fn('最大|max','a:num b:num','num',(_,a,b)=>Math.max(a,b))
 fn('向下取整|floor','n:num','num',(_,n)=>Math.floor(n))
 fn('存在|exists','目标|target:unit','bool',(_,u)=>!!u)
 fn('数量|count','列表|list:group','num',(_,xs)=>xs.length)
 fn('包含|contains','列表|list:group 目标|target:unit','bool',(_,xs,u)=>xs.includes(u))
 fn('存活|living','列表|list:group','group',(_,xs)=>xs.filter(e=>e.hp>0))
 fn('精英|elites','列表|list:group','group',(_,xs)=>xs.filter(e=>e.elite===true))
 fn('同命途|ofPath','列表|list:group 命途|path:text','group',(_,xs,path)=>xs.filter(u=>master(u).role?.path===path))
 fn('按编号|ofId','列表|list:group 编号|id:text 含派生|includeVariants:bool?','group',(_,xs,id,includeVariants)=>xs.filter(u=>u.id===id||includeVariants&&u.role?.prototypeId===id))
 fn('同属性|ofElement','列表|list:group 属性|element:text','group',(_,xs,element)=>xs.filter(u=>u.element===element))
 fn('排除|without','列表|list:group 目标|target:unit','group',(_,xs,u)=>xs.filter(v=>v!==u))
 fn('按生命比例|byHpRatio','列表|list:group','group',(c,xs)=>xs.map(u=>({u,k:u.hp/maxHP(u,c)})).sort((a,b)=>a.k-b.k||a.u.slot-b.u.slot).map(t=>t.u))
 fn('相邻|near','列表|list:group 中心|center:unit 范围|radius:num','group',(_,xs,u,r)=>{
   const center=needUnit(u)
   if(!isAlly(center))return xs.filter(e=>Math.abs(e.slot-center.slot)<=r)
   const i=xs.indexOf(center)
   return i<0?[]:xs.filter((_,k)=>Math.abs(k-i)<=r)
 })
 fn('取第|at','列表|list:group 下标|index:num','unit',(_,xs,i)=>xs[i])
 fn('按层排序|byStacks','列表|list:group 效果|effect:text 精英优先|eliteFirst:bool?','group',(c,xs,name,eliteFirst=false)=>{
   const elite=(a,b)=>Number(!!b.elite)-Number(!!a.elite),layers=(a,b)=>stacks(c,b,name)-stacks(c,a,name)
   return xs.slice().sort((a,b)=>eliteFirst?elite(a,b)||layers(a,b):layers(a,b)||elite(a,b)||a.slot-b.slot)
 })
 fn('层数快照|stackValues','列表|list:group 效果|effect:text','numbers',(c,xs,name)=>xs.map(e=>stacks(c,e,name)))
 fn('取值|valueAt','序列|values:numbers 下标|index:num','num',(_,xs,i)=>xs[i])
 fn('层数|stacks','目标|target:unit 名称|name:text','num',stacks)
 fn('来源层数|stacksFrom','目标|target:unit 名称|name:text 来源|source:unit','num',(_,u,n,owner)=>from(u,n,owner)?.layers??0)
 fn('状态层数|statusStacks','目标|target:unit 效果|effect:status 来源|source:unit?','num',(c,u,f,owner=c.u)=>stateOf(u,f,owner)?.layers??0)
 fn('状态回合|statusTurns','目标|target:unit 效果|effect:status 来源|source:unit?','num',(c,u,f,owner=c.u)=>stateOf(u,f,owner)?.turns??0)
 const hasResource=(u,name)=>Object.hasOwn(ally(u).role?.fields||{},name)&&Object.hasOwn(u.state,name)&&Number.isFinite(u.state[name])
 fn('有资源|hasResource','目标|target:unit 名称|name:text','bool',(_,u,name)=>hasResource(u,name))
 fn('资源值|resourceOf','目标|target:unit 名称|name:text','num',(_,u,name)=>{
   if(!hasResource(u,name))throw Error('未找到公开数值资源 '+name)
   return u.state[name]
 })
 fn('行迹|param','技能|slot:text 编号|code:text 下标|index:num?','num',(c,key,code,i=0)=>c.u.param(key,code,i))
 fn('等级|level','技能|slot:text','num',(c,key)=>Object.hasOwn(c.u.traces,key)?traceLevel(c.u.role.kit||{},c.u.rank,c.u.traces,key):undefined)
 fn('已解锁|unlocked','名称|name:text','bool',(c,name)=>{
   if(!c.u.role.traceNodes?.includes(name))throw Error('未知额外能力 '+name)
   return !c.u.disabledTraces?.includes(name)
 })
 fn('持有|hasEffect','目标|target:unit 名称|name:text','bool',(_,u,name)=>needUnit(u).buffs.some(x=>x.name===name))
 fn('弱点|weakTo','目标|target:unit 属性|element:text','bool',(_,e,el)=>foe(e).weak.includes(el))
 fn('自身来源|owned','目标|target:unit 名称|name:text','bool',(c,u,name)=>!!mark(c,u,name))
 fn('剩余回合|duration','目标|target:unit 名称|name:text','num',(c,u,name)=>mark(c,u,name)?.turns??0)
 fn('可转化属性|convertible','目标|target:unit 属性|stat:text','num',(c,u,k)=>c.b.stat(ally(u),true)[stat(k)]??0,'panel')
 fn('主目标|main','', 'unit',c=>c.b.main(),'choose')
 fn('指定敌方|chooseEnemy','列表|list:group 默认|preferred:unit','unit',(c,list,t)=>c.b.chooseEnemy(list,t),'choose')
 fn('分段选敌|segmentTarget','标题|title:text 默认|preferred:unit?','unit',(c,title,t)=>c.b.segmentTarget(title,t),'choose')
 fn('指定友方|chooseAlly','列表|list:group 默认|preferred:unit','unit',(c,list,t)=>c.b.chooseAlly(list,t),'choose')
 fn('随机目标|pick','列表|list:group 记录|label:text','unit',(c,xs,label)=>c.b.pick(xs,label),'choose')
 fn('随机数|random','记录|label:text','num',(c,label)=>c.b.random(label),'choose')
 fn('属性值|stat','目标|target:unit 属性|stat:text','num',(c,u,name)=>c.b.stat(ally(u))[stat(name)]??0,'panel')
 intercept('延后韧性恢复|delayRecovery','recoveryEvent','说明|label:text?',(_,event,label)=>{
   if(!event.prevent){event.prevent=true;event.label=label||'韧性恢复延后'}
 })
 intercept('调整治疗|setHeal','incomingHeal','治疗量|amount:num',(_,event,n)=>{
   if(!Number.isFinite(n)||n<0)throw Error('治疗量应为非负有限数')
   event.raw=n
 })
 intercept('阻止负面|preventDebuff','debuffEvent','',(_,event)=>{event.prevent=true})
 intercept('阻止控制|preventControl','controlEvent','',(_,event)=>{event.prevent=true})
 intercept('降低受伤|reduceHurt','incomingEvent','比例|ratio:num',(_,event,ratio)=>{
   if(!Number.isFinite(ratio)||ratio<0||ratio>1)throw Error('减伤比例须在 0% 至 100% 之间')
   event.amount*=1-ratio
 })
 intercept('抵挡伤害|absorbHurt','incomingEvent','数值|amount:num',(_,event,amount)=>{
   if(!Number.isFinite(amount)||amount<0)throw Error('抵挡伤害量须为非负有限数值')
   event.amount=Math.max(0,event.amount-amount)
 })
 intercept('免于倒下|preventDeath','lethalEvent','恢复值|restore:num',(c,event,restore)=>{
   if(!Number.isFinite(restore)||restore<=0)throw Error('免死恢复值须为正有限数值')
   if(event.prevent)return
   event.prevent=true
   event.source=c.u
   event.restore=restore
 })
 act('恢复能量|gainEnergy','目标|target:unit 数量|amount:num 固定|fixed:bool? 来源|source:text?',(c,u,n,f,s)=>c.b.energy(ally(u),n,f,s))
 act('支付战技点|pay','',c=>c.b.pay(c.u))
 act('恢复战技点|gainSP','数量|amount:num',(c,n)=>{if(n<0)throw Error('消耗请用 支付战技点');c.b.sp(n,c.u)})
 act('行动提前|advance','目标|target:unit 百分点|points:num',(c,u,n)=>c.b.advance(needUnit(u),n))
 act('标记战利品|markChests','数量|count:num',(c,n)=>{if(n>0)c.b.world.markedChests=Math.min(n,c.b.world.chests??0)})
 act('立即行动|actNow','目标|target:unit',(c,u)=>c.b.actNow(ally(u)))
 act('提供护盾|grantShield','目标|target:unit 护盾值|amount:num 持续|turns:num 名称|name:text',(c,u,n,t,name)=>{
   if(!Number.isInteger(t)||t<=0||n<0)throw Error('护盾需要正整数回合和非负护盾值')
   ally(u)
   requireFreeMark(c,u,name)
   c.b.grantShield(u,c.u,name,t,n)
 })
 act('消耗生命|drain','目标|target:unit 数值|amount:num',(c,u,n)=>{if(n<0)throw Error('生命消耗不可为负');c.b.drain(ally(u),n,c.u)})
 act('治疗|heal','目标|target:unit 数值|amount:num',(c,u,n)=>{if(n<0)throw Error('治疗不可为负');c.b.heal(ally(u),n,c.u)})
 act('削韧|shave','目标|target:unit 数值|amount:num 无视弱点|ignore:bool?',(c,e,n,ignore)=>{
   if(n<0)throw Error('削韧不可为负')
   action(c);c.b.shave(c.u,foe(e),n,{ignoreWeakness:ignore})
 })
 act('植入弱点|implant','目标|target:unit 属性|element:text 持续|turns:num',(c,e,el,t)=>c.b.implant(c.u,foe(e),el,t))
 act('真实伤害|trueDamage','目标|target:unit 基数|base:num 倍率|ratio:num 标签|label:text',(c,e,base,n,label)=>{
   action(c);if(base<0||n<0)throw Error('真实伤害参数不可为负')
   c.b.deal(c.u,foe(e),n,{base,type:'真实',label,crit:false,additional:true})
 })
 act('额外回合|extraTurn','目标|target:unit 来源|source:text',(c,u,s)=>{if(isSprite(u))throw Error('忆灵不能使用角色额外回合，请用忆灵行动或立即行动');c.b.extraTurn(ally(u),s)})
 act('记录|note','文本|text:text',(c,t)=>c.b.note(t))
 act('行动名称|label','名称|name:text',(c,t)=>{action(c).label=t})
 act('指向友方|targetAlly','目标|target:unit 类别|kind:text 群体|group:bool?',(c,target,kind,group=false)=>c.b.emit('targetAlly',{unit:c.u,target:ally(target),kind,group}))
 act('施加状态|applyStatus','目标|target:unit 效果|effect:status 层数|layers:num?',(c,u,f,n)=>changeStatus(c,u,f,'apply',n))
 act('消耗层数|consumeStacks','目标|target:unit 效果|effect:status 层数|layers:num?',(c,u,f,n)=>changeStatus(c,u,f,'consume',n))
 act('移除状态|removeStatus','目标|target:unit 效果|effect:status',(c,u,f)=>changeStatus(c,u,f,'remove'))
 act('写入层数|setStacks','目标|target:unit 名称|name:text 层数|n:num 上限|cap:num',(c,u,name,n,cap)=>{
   if(!Number.isSafeInteger(n)||n<0||n>cap)throw Error('层数越界 '+name)
   const f=requireFreeMark(c,u,name)||c.b.buff(u,name,9999,{},c.u)
   f.layers=n;f.info=name+' '+n+' / '+cap+' 层'
 })
 act('增益|buff','目标|target:unit 名称|name:text 持续|turns:num 属性|stat:text 数值|value:num 转化|converted:bool?',(c,u,name,t,key,n,converted)=>{
   const k=stat(key)
   if(!Number.isSafeInteger(t)||t<=0)throw Error('持续回合应为正整数')
   if(k.endsWith('Pct'))throw Error('百分比白值请先换算成平值')
   requireFreeMark(c,u,name)
   c.b.buff(needUnit(u),name,t,{[k]:n},c.u,converted?[k]:[])
 })
 fn('提高|bonus','属性|stat:text 数值|value:num 来源|source:text?','void',(c,key,n,source)=>{
   const k=stat(key);if(k.endsWith('Pct'))throw Error('百分比白值请先换算成平值');c.p[k]=(c.p[k]??0)+n
   if(source)c.mark?.(source,c.u)
 },'passive')
 act('伤害|deal','目标|target:unit 倍率|ratio:num 标签|label:text 削韧|breakPower:num? 增伤|dmg:num? 无视防御|ignore:num? 伤害类型|damageTag:text? 附加|additional:bool? 基数|base:num? 属性|element:text? 允许暴击|crit:bool? 无视弱点|ignoreWeakness:bool?',
   (c,e,n,label,breakPower,dmg,ignore,damageTag,additional,base,element,crit,ignoreWeakness)=>{
     action(c)
     if(n<0)throw Error('倍率必须非负')
     c.b.deal(c.u,foe(e),n,{label,breakPower,dmg,ignore,damageTag,additional,base,element,crit,ignoreWeakness})
   })
 // Supply evaluated numbers for one hit. A form name is a label, never a
 // key to an executable expression, and cannot replace a built-in formula.
 const reservedForms=new Set(['直伤','击破','超击破','真实','欢愉'])
 act('自定义伤害|customDamage','目标|target:unit 形式|type:text 基数|base:num 倍率|ratio:num 标签|label:text 增益因子|bonusFactor:num? 允许暴击|crit:bool? 伤害类型|damageTag:text? 附加|additional:bool? 削韧|breakPower:num? 属性|element:text? 无视防御|ignore:num? 无视弱点|ignoreWeakness:bool?',
   (c,e,type,base,n,label,srBonus=1,crit=true,damageTag,additional=false,breakPower=0,element,ignore=0,ignoreWeakness=false)=>{
     action(c)
     if(!type.trim()||type.trim()!==type)throw Error('自定义伤害形式不能为空或带首尾空白')
     if(reservedForms.has(type)||c.b.formulas.has(type))throw Error('不能覆盖已有伤害形式 '+type)
     if(!label.trim()||damageTag!==undefined&&!damageTag.trim()||element!==undefined&&!element.trim())
       throw Error('自定义伤害的标签、伤害类型与属性不能为空')
     if(![base,n,srBonus,breakPower,ignore].every(x=>Number.isFinite(x)&&x>=0))
       throw Error('自定义伤害的基数、倍率、增益因子、削韧与无视防御须为非负有限数值')
     c.b.deal(c.u,foe(e),n,{type,base,label,srBonus,crit,damageTag,additional,breakPower,element,ignore,ignoreWeakness})
   })
 return {methods,refs,fields,events,statKey,stats,statusSide,resourceTicks}
}
