// Static catalog for the editor, F1 and CLI consumers. No browser dependencies.
// [key, args, result, help]. Null args denote a field, '' a zero-argument
// method, and a trailing ? an optional parameter. Mirrors sre/battle.js.
export const srBattleHooks={
 setup:'战斗开始',on:'事件响应',modifiers:'属性修正',share:'属性转化',modifyHit:'伤害修正',
 actions:'可选行动',choose:'默认选招',onDefeat:'倒下时',afterTurn:'回合后',ultCost:'终结技耗能',energyCap:'实际能量上限',bank:'好活入账'
}
// [display parameters, description, inferred parameter types]. Field names are
// stable across SRZ and SRE. Callbacks can freely rename the parameters.
export const srBattleSystems={
 order:[null,'整数，按从小到大执行。同序时保留注册顺序。'],
 paths:[null,'队内至少有一名角色属于所列命途时启用。填写不重复的命途名。'],
 equipped:[null,'任意队员装备所列光锥或套装时启用。编号用字符串。属性回调的第 5 个参数按站位列出装备者。'],
 wearer:[null,'只对装备所列光锥或套装的单位计算属性、伤害转换与命中。与全队事件、初始化、削韧或插队回调互斥。'],
 events:[null,'只订阅列出的事件名。需同时提供 on，省略时监听全部事件。'],
 init:['b','首波敌人入场后、角色初始化前调用。适合创建资源和登记伤害公式。',['battle']],
 ready:['b','双方初始化后、boot 事件前调用。',['battle']],
 on:['b, event, x','响应订阅的事件。同一事件先执行敌方脚本，再执行系统、仓库技和角色回调。',['battle','text','?']],
 stats:['b, u, p, mark, holders','修改单位的属性。可用 mark 记录来源，holders 为匹配 equipped 的装备者。',['battle','actor','panel','?','actors']],
 sharedStats:['b, u, p, mark, holders','全队共享和转化加成。计算排除二次转化的面板时不执行。',['battle','actor','panel','?','actors']],
 finishStats:['b, u, p, mark, holders','面板末尾的属性修正。此处可检查已经结算的阈值。',['battle','actor','panel','?','actors']],
 convert:['b, hit','返回新的伤害类型，留空则保持当前类型。按 order 依次执行，hit.originalType 保留最初类型。',['battle','hit']],
 hit:['b, hit','完成类型转换和角色命中修正之后、代入伤害公式之前调用。',['battle','hit']],
 toughness:['b, phase, x','按条件进入 cut、spill、break、after 或 recover。spill 可分配溢出，after 读取剩余削韧，recover 只提供敌人和恢复量。',['battle','text','cut']],
 window:['b, menu','在可插入行动时检查。本次要插入时调用 b.enqueue，排入后后续系统让位。menu 可为空。',['battle','actor']]
}
export const srBattleCatalog={
 b:[
   ['stat','unit local? log?','panel','读取动态面板。local 为真时排除不可二次转化的加成。'],
   ['spritePanel','unit local?','panel','以忆师入场面板为起点，计算忆灵可享受的光环。不复制忆师身上的单体效果。'],
   ['main','','foe','按行动轴选择敌方主目标。'],['first','except?','actor','按策略或行动轴选择友方目标。'],
   ['chooseAlly','list preferred','actor','指定友方候选列表和默认选择。'],['chooseEnemy','list preferred','foe','指定敌方候选列表和默认选择。'],
   ['segmentTarget','title preferred?','foe','本次攻击中重新选择存活敌人。每次调用在行动轴上独立选敌，沿用原攻击和施放次数。'],
   ['living','','actors','我方存活单位。'],['available','','actors','排除已被抓走和处于幻身的单位。'],
   ['targets','','foes','当前可选的敌人。'],['targetable','enemy','bool','检查能否选为攻击目标。'],
   ['strike','unit tag run flags?',null,'执行一次攻击。run 中可结算多段伤害，tag 代表攻击类别。'],
   ['registerDamage','type run family?',null,'为本场增加伤害公式，返回非负 base、可选的 bonus 和 extra。family 为伤害分类，不会改写攻击类别。'],
   ['channel','name',null,'按名称取得仅在本场共享的对象。适合跨文件保存单位引用或函数，不会写入战斗快照。'],
   ['option','key fallback spec?',null,'在 init、setup 或 ready 声明本场规则选项，返回单个值。布尔值为开关，数字可指定上下限，字符串需要 choices。只有改过的值写入行动轴。'],
   ['trackResource','name options?',null,'把共享资源加入逐段快照。可选 label 指定显示名称，start 和 cap 同时提供时可在角色资源中调节初始值，timeline 为真时在行动轴显示。不要与角色状态或 sp、joy、energy 重名。'],
   ['hitFrame','index run',null,'同一攻击的分段序号从 0 开始。后续段单独抽取暴击，通常直接使用标准库 splitHits。'],
   ['memoTurn','unit run',null,'让已登记的忆灵执行一次行动，派发回合事件、判定控制并结算独立状态。行动条中的忆灵自动执行。'],
   ['extraGoodTurns','battle unit','num','读取该角色延长好活当赏的回合数。'],
   ['deal','unit enemy multiplier options?','num','在行动内结算一段伤害，返回本段伤害值。可另设 type、damageTag、label、breakPower。'],
   ['shave','unit enemy amount options?',null,'单独结算削韧。'],['implant','unit enemy element turns name?',null,'植入弱点。'],
   ['isFollow','tag','bool','判断本次攻击类别是否按追加攻击处理。'],
   ['energy','unit amount fixed? source?','num','恢复能量并返回实际恢复量。fixed 为真时忽略能量恢复效率。'],
   ['energyCap','unit','num','读取实际能量上限。'],['sp','amount source?',null,'改变队伍战技点。恢复来源可指定，spRestore 包含溢出，spGain 只计实际获得。'],
   ['pay','unit alternative?',null,'消耗一点战技点，或优先消耗指定状态。触发 spent。'],
   ['heal','unit amount from','num','治疗指定单位，返回实际恢复的生命值。'],['loseLife','unit amount',null,'造成生命流失。'],
   ['drain','unit amount from','num','消耗生命，最低剩余 1 点。'],['defeat','unit',null,'处理倒下。'],
   ['buff','unit name turns mods? owner? converted?','buff','按名称与来源覆盖同一效果。converted 标记不能二次转化的属性。'],
   ['advance','unit percent source?',null,'改变行动进度。正值提前，负值延后，100 表示 100%。'],
   ['advanceGroup','units percent source?',null,'批量改变行动进度。'],['actNow','unit',null,'立即行动。'],
   ['enqueue','unit kind label run priority?',null,'加入待执行行动，默认优先级为 20。'],
   ['extraTurn','unit cause? options?',null,'插入额外回合。'],['addClock','unit act',null,'注册独立的行动条。提供唯一的 unit.remainingKey 时，将剩余行动值写入共享快照。'],
   ['emit','event payload?',null,'同步发出战斗事件。'],['note','text',null,'向本次行动添加记录。'],
   ['random','label','num','按战斗 Seed 抽取随机数。'],['pick','list label?',null,'按战斗 Seed 从列表中抽取一项。'],
   ['summon','definition index?','foe','召唤敌方单位。'],['dismiss','enemy cancelHits?',null,'处理目标离场。'],
   ['transform','unit form','bool','进入幻身。'],['restore','unit reason?','bool','解除幻身。'],
   ['command','type title options defaultId hint? allowPlan?',null,'添加行动轴决策。'],
   ['decide','kind label why options?',null,'记录自动战斗的选择和理由。'],
   ['environment','request',null,'查询环境交互决策。'],['environmentDamage','enemy amount label element? breakPower?','num','结算环境伤害。'],
   ['enemyAttack','enemy options?',null,'执行敌方攻击。'],['enemyTarget','enemy','actor','选择敌方攻击的目标。'],
   ['enemyLoseHP','enemy amount unit','num','扣除敌方生命，返回实际流失量。'],['summonEnemy','owner data side','foe','召唤敌方单位。'],
   ['grantShield','unit from name turns amount limit? mode?','buff','给我方单位添加按名称和施加者区分的护盾。返回该护盾状态。'],
   ['shieldOf','unit from? name?','num','读取匹配的护盾剩余量，多个来源同时匹配时返回最大值。'],
   ['debuff','from unit options','buff','向我方单位尝试施加负面效果。被免疫或抵抗时返回空值。'],
   ['statusChance','unit enemy chance kind? specificRes?','num','读取施加给敌人的最终命中概率，范围为 0 到 1。本方法不消耗随机数。'],
   ['control','from unit options','bool','进行控制判定。'],['capture','unit enemy','bool','抓走我方单位。'],['release','unit',null,'解救被抓走的单位。'],
   ['joy','amount',null,'欢愉系统启用时增加笑点。'],['charge','battle unit amount ttl?',null,'欢愉系统启用时添加好活。'],
   ['world',null,'world','队伍共享资源和机制状态。'],['party',null,'actors','我方队伍，包含已倒下的成员。'],
   ['foes',null,'foes','当前敌人列表。'],['cfg',null,'cfg','本场战斗配置，只读。'],['total',null,'num','累计伤害。'],
   ['time',null,'num','已用行动值。'],['wave',null,'num','当前波次。'],['round',null,'num','当前轮次。'],
   ['action',null,'action','当前结算的行动，行动外可能为空。'],['turnIndex',null,'num','已进行的回合计数。'],
   ['choosing',null,'actor','正在等待选招的我方单位，可能为空。'],['pendingExtra',null,'actor','等待插入终结技的额外回合单位，可能为空。'],
   ['formulas',null,null,'本场伤害公式表，只读。使用 b.registerDamage 登记新类型。'],['omitSource',null,'bool','精简演算时省略来源记录。'],
   ['ppBench',null,'bool','是否启用关卡练习规则。'],['auto',null,null,'本次战斗的自动策略对象。'],
   ['aha',null,null,'已创建的阿哈行动条，可能为空。']
 ],
 u:[
   ['param','slot code index? fallback?','num','按行迹等级取对应技能编号的参数。列号从 0 开始。'],
   ['state',null,'state','角色在本场的可变状态。'],['role',null,'role','当前角色的定义和战斗回调。'],
   ['base',null,'panel','配置面板，只读。动态面板使用 b.stat(u)。'],['white',null,'white','基础生命、攻击、防御与速度白值，只读。'],
   ['tech',null,'bool','本场是否开启秘技。'],['rank',null,'num','当前星魂等级。'],['traces',null,'traces','实例的行迹等级。读取技能参数请用 u.param。'],
   ['energy',null,'num','现有能量。'],['maxEnergy',null,'num','基础能量上限。'],['hp',null,'num','当前生命。'],
   ['shield',null,'num','现有护盾。'],['turn',null,'num','自身回合计数。'],['gauge',null,'num','剩余行动距离。'],
   ['id',null,'text','角色编号。'],['uid',null,'text','战斗中单位的唯一标识。'],['name',null,'text','单位名称。'],
   ['element',null,'text','伤害属性。'],['slot',null,'num','队伍位置，从 0 开始。'],['buffs',null,'buffs','当前状态效果。'],
   ['memosprite',null,'sprite','忆灵的登记信息。'],['owner',null,'actor','忆灵对应的忆师。'],['isMemo',null,'bool','是否为忆灵。'],
   ['gear',null,'gear','本场配装。'],['disabledTraces',null,null,'未开启的额外能力。'],
   ['pieces',null,null,'本次出战的遗器实例列表。'],['instance',null,'text','本次出战所用的角色实例名。'],
   ['lc',null,null,'按当前叠影等级取得的光锥参数列表。'],['whiteSpeed',null,'num','角色与光锥的基础速度。'],
   ['energyPaid',null,'num','最近一次终结技实际消耗的能量，尚未施放时没有该字段。'],
   ['shieldSource',null,'text','施加护盾的单位标识，可能为空。'],['capturedBy',null,'text','抓走本角色的敌方单位标识，未被抓走时为空。'],
   ['form',null,null,'当前幻身，普通形态时为空。'],['goodParts',null,null,'好活各笔记录及其剩余回合。']
 ],
 global:[
   ['cap','value min max','num','将数值限制在指定范围内。'],['bag','list?',null,'创建集合。'],['dict','',null,'创建映射。'],
   ['fail','message',null,'报告规则错误并停止本次执行。'],['whiteSpeed','id gear','num','按角色编号与配装读取基础速度。'],
   ['memberCount','battle','num','读取当前欢愉队员数。'],['performance','battle fixed? origin? showMult?',null,'执行阿哈时刻。'],
   ['elHit','battle unit target multiplier label options?','num','结算欢愉伤害。'],['charge','battle unit amount ttl?',null,'添加好活。'],
   ['basicAttack','name label?',null,'创建按普攻参数表 01 结算的普攻定义。'],
   ['Number','value','num','将标量转换为数值。'],['String','value','text','将标量转换为文本。'],['Boolean','value','bool','将值转换为布尔值。']
 ]
}

// Runtime fields whose shape is independent of the selected character.
// Role-defined methods and u.state fields are added from the open file.
export const srBattleFields={
 hit:[
   ['u','actor','本段伤害的归属者'],['src','actor','本段使用的属性来源，可能是忆灵'],['e','foe','本段命中的目标'],
   ['type','text','目前采用的伤害类型'],['originalType','text','转换前的伤害类型'],['family','text','转换完成后确定的伤害分类，供命中修正和公式使用'],
   ['direct','bool','未标记为额外伤害，且标签不为持续伤害、附加伤害或秘技'],['tag','text','伤害类别，优先使用 damageTag'],
   ['attack','attack','当前攻击，可为空'],['s','panel','实际伤害来源的动态面板'],['p','panel','归属者面板，独立忆灵命中时沿用忆灵面板'],
   ['element','text','本段属性'],['o',null,'传给 deal 的选项副本'],['n','num','传给 deal 的倍率']
 ],
 attack:[['tag','text','本次攻击类别'],['primary','foe','脚本指定的主目标'],['targets','foes','开打前已确定的选区，可为空'],['finishLethalCut','bool','致死段仍处理削韧'],['settleAfterAttack','bool','推迟行动收尾结算']],
 cut:[
   ['enemy','foe','削韧或恢复目标'],['unit','actor','本次削韧归属者'],['source','actor','实际削韧来源'],['amount','num','削韧效率计算后的韧性量，恢复时为可修改的回复量'],
   ['fixed','bool','本段为固定削韧'],['locked','bool','本段锁韧'],['cut','num','考虑弱点和锁韧后的削韧量'],['options',null,'削韧选项'],
   ['spill','num','溢出量。spill 阶段可减小此值，不能小于 0'],['basisTough','num','break 阶段可指定的击破伤害基准韧性'],['p','panel','击破发生时的来源面板'],
   ['broken','bool','after 阶段，本段开始时白条是否已破'],['exo','bool','当前是否处理第二条韧性'],['remaining','num','after 阶段，白条与第二条处理后剩余的削韧量']
 ],
 world:[['sp','num','当前战技点'],['spMax','num','战技点上限'],['joy','num','当前笑点'],['earned','num','累计获得的笑点']],
 action:[['label','text','行动名称'],['kind','text','行动类型'],['uid','text','行动者标识'],['actor','text','行动者名称'],['damage','num','本次行动累计伤害'],['av','num','行动时刻'],['hits',null,'已结算伤害段']],
 cfg:[['seed',null,'随机种子'],['mode','text','关卡模式'],['rule','text','关卡规则'],['meanCrit','bool','是否用暴击期望值']],
 role:[['id','text','角色编号'],['identity','text','与其他角色联动时采用的身份，可省略。'],['prototypeId','text','由继承链解析出的根原型编号。'],['name','text','角色名'],['element','text','角色属性'],['path','text','命途'],['energy','num','基础能量上限'],['kit',null,'角色参数表']],
 gear:[['cone','text','光锥编号'],['super','num','叠影等级'],['outer','text','隧洞遗器套装编号'],['inner','text','位面饰品套装编号']],
 traces:['basic','skill','ultimate','talent','show','memoSkill','memoTalent'].map(key=>[key,'num','实例行迹等级，未计入星魂加级']),
 white:[['hp','num','生命白值'],['atk','num','攻击白值'],['def','num','防御白值'],['spd','num','速度白值']],
 buff:[['name','text','状态名'],['srShield','bool','是否为独立计时的护盾'],['remaining','num','本层护盾剩余量'],['source','text','来源名称'],['by','text','来源单位标识'],['turns','num','剩余回合'],['born','num','施加时回合'],['mods','panel','属性加成'],['converted',null,'不能二次转化的属性名']],
 foe:[
   ['name','text','敌人名称'],['uid','text','本场标识'],['slot','num','敌方位置，从 0 开始'],
   ['hp','num','当前生命'],['base','foeBase','初始面板'],['tough','num','剩余韧性'],['maxTough','num','韧性上限'],
   ['weak',null,'当前弱点列表'],['natural',null,'原始弱点列表'],['res',null,'抗性表'],['shield','num','护盾值'],
   ['level','num','敌人等级'],['phase','num','当前阶段'],['buffs','buffs','状态列表'],['state',null,'敌方脚本状态']
 ],
 sprite:[['unit','actor','独立的忆灵单位'],['active','bool','是否已召唤且存活'],['targetable','bool','是否可选中'],['inField','bool','不可选中但仍在场']],
 foeBase:[['hp','num','初始生命'],['spd','num','初始速度']]
}

// The fourth argument of deal / shave is a record, not named call arguments.
const cuts={
 element:'伤害属性，默认使用攻击者属性',fixed:'为真时削韧不乘弱点击破效率',
 ignoreWeakness:'为真时忽略属性匹配限制',rainbow:'未匹配弱点时的削韧比例，0.5 表示一半',
 efficiency:'额外弱点击破效率，50 表示提高 50%'
}
export const srBattleOptions={
 deal:{
   label:'伤害明细名称',type:'伤害形式，默认“直伤”',damageTag:'本段计作的攻击类别，默认继承当前攻击',
   breakPower:'基础削韧值',...cuts,base:'替换伤害基数，默认取来源攻击力',source:'提供伤害面板的单位',
   additional:'为真时按附加伤害结算',crit:'填 false 禁止暴击',cr:'额外暴击率，单位为百分点',
   dmg:'直伤额外增伤，单位为百分点',ignore:'额外无视防御，单位为百分点',vul:'额外易伤，单位为百分点',mult:'额外倍率，默认 1'
 },
 shave:cuts,
 extraTurn:{allowUltimate:'允许在额外回合前插入该角色终结技'},
 debuff:{name:'负面效果名称',turns:'持续回合，默认 1',chance:'基础命中率，不填表示已经过命中判定',mods:'效果期间的属性改变',control:'是否同时视为控制',skip:'控制时是否跳过行动',dot:'持续伤害信息，含 kind 等'},
 control:{name:'控制效果名称',turns:'持续回合，默认 1',chance:'基础命中率，默认 1',skip:'是否跳过行动，默认开启'}
}

// Argument-specific notes also appear while typing a call, even after the
// completion menu has closed. Examples are editable defaults, not API defaults.
const notes={
 'b.energy':{amount:'基础能量，默认乘能量恢复效率。',fixed:'填 true 取得固定回能，默认 false。',source:'回能来源名称，默认沿用当前行动名。'},
 'b.deal':{unit:'伤害归属的角色。',enemy:'单个敌方目标，群攻需逐个结算。',multiplier:'倍率可写 120% 或 1.2。',options:'可填 {label: "战技", breakPower: 20}，伤害形式和攻击类别分开设置。'},
 'b.registerDamage':{type:'自定义伤害名称，不可复用已有类型。',run:'fn(b, hit) { return {base: hit.s.atk, bonus: 1} }',family:'可选分类，例如 "击破"。省略时与类型同名。'},
 'b.channel':{name:'给共享对象起一个有区分度的名字，例如 "team/light"。'},
 'b.option':{key:'建议用库名与选项名，如 "潮汐/保留余量"。',fallback:'默认的数字、布尔值或选项名。',spec:'可填 label、group、min、max。下拉框用 choices: {keep: "保留", clear: "清空"}。'},
 'b.trackResource':{name:'按 b.world 中的字段名登记。',options:'例如 {label: "光点", start: 0, cap: 6, timeline: true}。上限限制初始值，战斗中的溢出由脚本处理。'},
 'b.memoTurn':{unit:'传入角色的 memosprite.unit。',run:'忆灵行动的无参函数。'},
 'b.strike':{tag:'本次攻击的类别，如“追加攻击”。',run:'无参函数，在其中用 b.deal 结算各段伤害。'},
 'b.buff':{unit:'效果施加给该单位。',turns:'以目标的回合计。',mods:'属性加成，如 {cr: 10, cd: 20}。',owner:'来源单位，省略时为效果目标。',converted:'不可再次参与属性转化的字段列表，如 ["cd"]。'},
 'b.enqueue':{run:'执行时调用的无参函数。',priority:'队列优先级，默认 20。'},
 'b.shave':{amount:'基础削韧值。',options:'可填 {fixed: true} 跳过弱点击破效率。'},
 'b.stat':{local:'填 true 排除不能二次转化的加成。',log:'可传入空列表收集属性来源。'},
 'b.segmentTarget':{title:'这一段在行动轴中的选敌标题。',preferred:'可选的默认目标。未指定或已退场时按当前策略重新选择。'},
 'b.grantShield':{name:'同一来源与同名的护盾共用一层。',turns:'持续回合，为正整数。',amount:'实际护盾量，按技能需要先计入护盾加成。',limit:'本层上限。',mode:'replace 覆盖，max 保留较大值，add 累加。默认 replace。'},
 'b.shieldOf':{from:'可按施加者过滤。',name:'可按护盾名过滤。'},
 'b.statusChance':{chance:'基础概率，1 表示 100%。',kind:'例如“冻结”或“灼烧”，自动查询对应的具体抵抗和类别抵抗。',specificRes:'额外的独立抵抗百分数，勿重复传入已在关卡声明的数值。'},
 'b.heal':{amount:'受治疗加成前的治疗量。',from:'施加治疗的单位。'},
 'u.param':{slot:'行迹等级来源，如 "skill"。',code:'技能参数表编号，保留前导零，如 "02"。',index:'参数列下标，从 0 开始。',fallback:'缺少参数时的备用值，未提供则报错。'}
}
export function battleParameters(owner,key,args){
 const info=notes[owner+'.'+key]
 return args==null?undefined:args.split(' ').filter(Boolean).map(v=>{
   const name=v.replace(/\?$/,'')
   return {name,optional:v.endsWith('?'),hint:info?.[name]}
 })
}
