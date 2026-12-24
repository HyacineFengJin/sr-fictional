// One registry supplies both the type checker and the machine-readable API.
function srAPI(){
 const methods=new Map(),refs=new Map(),fields=new Map(),events=new Map()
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
 const stats={攻击百分比:'atkPct',生命百分比:'hpPct',防御百分比:'defPct',治疗量:'healing',效果命中:'ehr',效果抵抗:'effectRes',击破效率:'efficiency',易伤:'vul',减防:'defDown',欢愉度:'el',生命:'hp',攻击力:'atk',防御力:'def',速度:'spd',暴击率:'cr',暴击伤害:'cd',增伤:'dmg',抗性穿透:'pen',能量恢复效率:'err',击破特攻:'be',无视防御:'ignore'}
 for(const element of ['物理','风','火','冰','雷','量子','虚数']){
   stats[element+'伤害']=element;stats[element+'穿透']=element+'穿透';stats[element+'减抗']=element+'ResDown'
 }
 const statKey=name=>Object.hasOwn(stats,name)?stats[name]:Object.values(stats).includes(name)?name:null
 const stat=name=>statKey(name)??(()=>{throw Error('未知面板属性 '+name)})()
 const needUnit=u=>{if(!u)throw Error('空目标，请先用 存在 / exists 判断');return u}
 const ally=u=>{if(!needUnit(u).role)throw Error('此处需要我方角色');return u}
 const foe=u=>{if(needUnit(u).role)throw Error('此处需要敌方单位');return u}
 const action=c=>{if(!c.b.action)throw Error('当前不在行动内，请先排队');return c.b.action}
 const mark=(c,e,name)=>needUnit(e).buffs.find(f=>f.name===name&&f.by===c.u.uid)
 const stacks=(c,e,name)=>mark(c,e,name)?.layers??0
 ref('宇宙场景|inUniverse','bool',c=>['模拟宇宙','差分宇宙'].includes(c.b.world.scene))
 ref('开战者|engager','bool',c=>c.b.world.engager===c.u.id)
 ref('普通战利品数|chests','num',c=>c.b.world.chests??0)
 ref('可选友方|available','group',c=>c.b.available())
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
   ['名称|name','text',u=>u.name],['编号|id','text',u=>u.id??''],['命途|path','text',u=>u.role?.path??''],
   ['护盾|shield','num',u=>u.shield||0],['韧性|toughness','num',u=>foe(u).tough],
   ['属性|element','text',u=>u.element||''],['剩余路程|gauge','num',u=>u.gauge??0],
   ['生命|hp','num',u=>u.hp],['生命上限|maxHp','num',u=>u.base.hp],['能量|energy','num',u=>u.energy??0],
   ['能量上限|maxEnergy','num',u=>u.maxEnergy??0],['位置|slot','num',u=>u.slot],
   ['白值攻击|baseAtk','num',u=>ally(u).white.atk],['白值速度|baseSpd','num',u=>ally(u).white.spd],
   ['精英|elite','bool',u=>!!u.elite],['冻结|frozen','bool',u=>!!u.frozen]
 ])prop('unit',names,type,u=>get(needUnit(u)))
 for(const [names,key,t] of [
   ['战斗开始|boot','boot'],['攻击开始|attackStart','attackStart','attack'],['攻击结束|attackEnd','attackEnd','attack'],
   ['造成伤害|damage','damage','hit'],['换波|waveStart','waveStart','entry'],['敌人入场|enemyEnter','enemyEnter','entry'],
   ['敌人离场|enemyLeave','enemyLeave','leave'],['转阶段|phaseStart','phaseStart','entry'],
   ['生命流失|hpLoss','hpLoss','loss'],['受到治疗|healed','healed','heal'],['倒下|death','death','actor'],
   ['击杀|kill','kill','kill'],['回合开始|turnStart','turnStart','turn'],['回合结束|turnEnd','turnEnd','turn'],
   ['施放终结技|ultimateStart','ultimate','actor'],['终结技后|ultimateEnd','ultimateEnd','actor'],
   ['选择招式后|moveStart','moveStart','move'],['招式结束|moveEnd','moveEnd','move'],
   ['轮次开始|roundStart','roundStart','round'],['获得护盾|shielded','shield','actor'],
   ['受击|hurt','hurt','hurt'],['战技点消耗|spent','spent','spent'],['回能后|energized','energized','gain'],
   ['行动结算|actionResolved','actionResolved','resolved'],['击破|break','break','kill']
 ])event(names,key,t)
 for(const type of ['actor','attack','hit','kill','turn','spent','gain','resolved','loss','heal','move','hurt'])prop(type,'单位|unit','unit',x=>x.unit)
 for(const type of ['hit','kill','leave'])prop(type,'目标|enemy','unit',x=>x.enemy)
 for(const type of ['attack','entry'])prop(type,'目标集|enemies','group',x=>Array.from(x.enemies))
 prop('round','轮次|number','num',x=>x.round)
 prop('move','名称|name','text',x=>x.move.name)
 prop('move','类别|kind','text',x=>x.move.kind)
 prop('move','额外|extra','bool',x=>!!x.extra)
 prop('move','强化|enhanced','bool',x=>x.move===x.unit.role.enhanced)
 prop('hurt','损失|loss','num',x=>x.loss)
 prop('hurt','有盾|shielded','bool',x=>!!x.shielded)
 prop('hurt','攻击者|from','unit',x=>x.from)
 prop('loss','损失|loss','num',x=>x.loss)
 prop('heal','实际|actual','num',x=>x.amount)
 prop('turn','额外|extra','bool',x=>!!x.extra)
 prop('attack','类别|tag','text',x=>x.tag)
 prop('attack','强化|enhanced','bool',x=>!!x.enhanced)
 prop('attack','编号|id','num',x=>x.id)
 prop('hit','原生命|oldHp','num',x=>x.old)
 prop('hit','属于攻击|inAttack','bool',x=>!!x.hit.attack)
 prop('hit','伤害类型|tag','text',x=>x.hit.tag)
 prop('hit','形式|type','text',x=>x.hit.type)
 prop('hit','伤害值|value','num',x=>x.hit.value)
 prop('spent','支付资源|used','text',x=>x.used)
 prop('gain','固定|fixed','bool',x=>x.fixed)
 prop('gain','实际|actual','num',x=>x.actual)
 prop('resolved','类别|kind','text',x=>x.kind)
 fn('最小|min','a:num b:num','num',(_,a,b)=>Math.min(a,b))
 fn('最大|max','a:num b:num','num',(_,a,b)=>Math.max(a,b))
 fn('向下取整|floor','n:num','num',(_,n)=>Math.floor(n))
 fn('存在|exists','目标|target:unit','bool',(_,u)=>!!u)
 fn('数量|count','列表|list:group','num',(_,xs)=>xs.length)
 fn('包含|contains','列表|list:group 目标|target:unit','bool',(_,xs,u)=>xs.includes(u))
 fn('存活|living','列表|list:group','group',(_,xs)=>xs.filter(e=>e.hp>0))
 fn('精英|elites','列表|list:group','group',(_,xs)=>xs.filter(e=>e.elite===true))
 fn('同命途|ofPath','列表|list:group 命途|path:text','group',(_,xs,path)=>xs.filter(u=>u.role?.path===path))
 fn('相邻|near','列表|list:group 中心|center:unit 范围|radius:num','group',(_,xs,u,r)=>xs.filter(e=>Math.abs(e.slot-needUnit(u).slot)<=r))
 fn('取第|at','列表|list:group 下标|index:num','unit',(_,xs,i)=>xs[i])
 fn('按层排序|byStacks','列表|list:group 效果|effect:text 精英优先|eliteFirst:bool?','group',(c,xs,name,eliteFirst=false)=>{
   const elite=(a,b)=>Number(!!b.elite)-Number(!!a.elite),layers=(a,b)=>stacks(c,b,name)-stacks(c,a,name)
   return xs.slice().sort((a,b)=>eliteFirst?elite(a,b)||layers(a,b):layers(a,b)||elite(a,b)||a.slot-b.slot)
 })
 fn('层数快照|stackValues','列表|list:group 效果|effect:text','numbers',(c,xs,name)=>xs.map(e=>stacks(c,e,name)))
 fn('取值|valueAt','序列|values:numbers 下标|index:num','num',(_,xs,i)=>xs[i])
 fn('层数|stacks','目标|target:unit 名称|name:text','num',stacks)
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
 fn('指定友方|chooseAlly','列表|list:group 默认|preferred:unit','unit',(c,list,t)=>c.b.chooseAlly(list,t),'choose')
 fn('随机目标|pick','列表|list:group 记录|label:text','unit',(c,xs,label)=>c.b.pick(xs,label),'choose')
 fn('随机数|random','记录|label:text','num',(c,label)=>c.b.random(label),'choose')
 fn('属性值|stat','目标|target:unit 属性|stat:text','num',(c,u,name)=>c.b.stat(ally(u))[stat(name)]??0,'panel')
 act('恢复能量|gainEnergy','目标|target:unit 数量|amount:num 固定|fixed:bool? 来源|source:text?',(c,u,n,f,s)=>c.b.energy(ally(u),n,f,s))
 act('支付战技点|pay','',c=>c.b.pay(c.u))
 act('恢复战技点|gainSP','数量|amount:num',(c,n)=>{if(n<0)throw Error('消耗请用 支付战技点');c.b.sp(n)})
 act('行动提前|advance','目标|target:unit 百分点|points:num',(c,u,n)=>c.b.advance(needUnit(u),n))
 act('标记战利品|markChests','数量|count:num',(c,n)=>{if(n>0)c.b.world.markedChests=Math.min(n,c.b.world.chests??0)})
 act('立即行动|actNow','目标|target:unit',(c,u)=>c.b.actNow(ally(u)))
 act('提供护盾|grantShield','目标|target:unit 护盾值|amount:num 持续|turns:num 名称|name:text',(c,u,n,t,name)=>{
   if(!Number.isInteger(t)||t<=0||n<0)throw Error('护盾需要正整数回合和非负护盾值')
   ally(u)
   const f=c.b.buff(u,name,t,{},c.u)
   f.srShield=true
   u.shield=n
   c.b.emit('shield',{unit:u,from:c.u,amount:n,effect:f})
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
 act('额外回合|extraTurn','目标|target:unit 来源|source:text',(c,u,s)=>c.b.extraTurn(ally(u),s))
 act('记录|note','文本|text:text',(c,t)=>c.b.note(t))
 act('行动名称|label','名称|name:text',(c,t)=>{action(c).label=t})
 act('写入层数|setStacks','目标|target:unit 名称|name:text 层数|n:num 上限|cap:num',(c,u,name,n,cap)=>{
   if(!Number.isSafeInteger(n)||n<0||n>cap)throw Error('层数越界 '+name)
   const f=mark(c,u,name)||c.b.buff(u,name,9999,{},c.u)
   f.layers=n;f.info=name+' '+n+' / '+cap+' 层'
 })
 act('增益|buff','目标|target:unit 名称|name:text 持续|turns:num 属性|stat:text 数值|value:num 转化|converted:bool?',(c,u,name,t,key,n,converted)=>{
   const k=stat(key)
   if(!Number.isSafeInteger(t)||t<=0)throw Error('持续回合应为正整数')
   if(k.endsWith('Pct'))throw Error('百分比白值请先换算成平值')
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
 return {methods,refs,fields,events,statKey}
}
