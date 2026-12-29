// The same registry powers checking, completion, and the searchable dictionary.
// Examples are executable fragments. The author decides where to insert them.
const srHints={
 beforeSelfDebuff:'敌方负面效果通过初步命中和专项免疫后触发。用于目标自己的免疫，先于队友提供的免疫。',
 beforeDebuff:'敌方负面效果通过自身免疫后、附加前触发。一次性抵挡请先检查已阻止标记。',
 preventDebuff:'在自身负面免疫判定或负面附加前同步使用，阻止本次效果，保留原有状态与剩余回合。',
 beforeControl:'控制初步命中后、结算效果抵抗前触发。读取来源、名称、持续回合和是否已阻止。',
 beforeHurt:'每段受击在共享盾和个人盾吸收前触发。伤害字段是前序干预后的当前值。',
 lethal:'友方受到致命伤或生命被清空时，在倒下前触发。来源可能为空，先检查是否已免死。',
 preventControl:'仅在受控前同步使用。传入本次事件，阻止这次控制。',
 reduceHurt:'仅在受击前同步使用。按比例降低本段当前伤害，20% 等于 0.2，多个减伤依次相乘。',
 absorbHurt:'仅在受击前同步使用。扣除指定伤害量，最低减到零。',
 preventDeath:'仅在致命伤害事件中同步使用。第二项是从零恢复的生命值，已免死的事件不会重复恢复。',
 min:'取两个数中较小的一个。可以给层数或倍率设置上限。',
 max:'取两个数中较大的一个。可以给计算结果设置下限。',
 floor:'向负无穷取整。例如 1.9 得到 1，-1.1 得到 -2。',
 count:'读取列表的单位数，空列表返回 0。若只关心存活的单位，先筛选存活者。',
 contains:'判断目标是否在给定列表中。比较实际单位，允许同名的敌人分别判断。',
 elites:'筛出列表中标记为精英的目标，可能返回空列表。',
 ofPath:'按命途名称筛选列表。不指定站位，也不会自动排除自身。',
 ofElement:'按单位属性筛选列表。判断敌人有没有某个弱点请使用「弱点」。',
 without:'从列表中去掉指定的单位，保留其他单位的顺序。',
 byHpRatio:'按当前生命占上限的比例从低到高排序。只选择存活单位时先用「存活」筛选。',
 near:'按站位差筛选，差值等于范围时也计入。中心在列表中时会保留中心。',
 byStacks:'按自身施加的同名标记层数降序排列。开启精英优先后，先分精英和普通目标，再按层数排序。',
 stackValues:'按列表当前顺序读取自身施加的标记层数。后续改动不会修改已取得的快照。',
 valueAt:'从数列中取值。第一个数的下标是 0。',
 stacks:'按名称读取自身施加的标记层数。没有对应标记时返回 0。',
 stacksFrom:'按名称和指定来源读取标记层数，适合区分不同角色的同名效果。',
 hasResource:'判断友方单位是否声明了该数值资源并且当前值有效。跨角色读取前可先判断。',
 resourceOf:'读取友方单位当前的公开数值资源。资源不存在时会报错，可先用「有资源」检查。',
 param:'按技能、参数编号和下标读取自身行迹参数。省略下标时取第 0 项。',
 level:'读取自身指定技能的实际行迹等级，包含适用的星魂加级。',
 unlocked:'判断自身指定的额外能力是否启用。名称必须来自该角色已有的额外能力。',
 hasEffect:'按名称判断目标是否持有效果，可匹配任意来源。',
 weakTo:'判断指定属性是否在该敌人的弱点列表里。锁韧等状态另行结算。',
 owned:'判断目标是否持有由自身施加的同名效果。',
 duration:'读取自身施加的同名效果还剩多少回合。没有对应效果时返回 0。',
 chooseEnemy:'在候选敌人中选择目标，同时提供默认目标。手动调轴时可以改选。',
 segmentTarget:'在同一次攻击中重新选敌。每次调用都能单独调整，只剩一个敌人时直接选中。',
 gainSP:'恢复非负数量的战技点。消耗战技点请用「支付战技点」。',
 markChests:'标记一批场景中的普通战利品，最多标记场景已有的数量。',
 actNow:'让存活且未被抓走的友方单位的剩余路程归零，按立即行动的优先级排队。',
 grantShield:'按来源和护盾名称设置非负护盾值与正整数持续回合。多层护盾同时扣除伤害，面板显示剩余最高值。',
 drain:'消耗友方生命，至少保留 1 点生命。实际扣血时触发生命流失。',
 heal:'为友方结算一次治疗，传入非负的基础治疗量。实际恢复量可以从治疗事件读取。',
 implant:'为指定敌人植入给定属性的弱点，持续时间按回合填写。',
 label:'改写当前行动在行动轴上的名称，须在行动内调用。',
 targetAlly:'发出指定友方的事件。第三个参数表示是否群体指定，选择目标本身可用「指定友方」。',
 setStacks:'写入自身来源的自由标记，层数必须为 0 到上限间的整数。有明确定义的状态请使用状态操作。',
 waveStart:'切换到下一波时触发，可读取新波次和敌方列表。首批敌人可监听「敌人入场」。',
 enemyLeave:'敌方单位通过离场流程退出战场时触发。统计击杀请监听「击杀」。',
 phaseStart:'进入下一阶段时触发，通过事件的目标集读取本次转阶段的敌人。',
 hpLoss:'友方实际流失生命时触发，包含主动消耗生命。只关心敌人攻击时可查看「受击」。',
 healed:'治疗结算后触发，可区分治疗量与实际恢复量。',
 death:'我方单位倒下时触发。此时已完成对应的倒下判定。',
 kill:'记录击杀者和被击杀的敌方单位。适合结算按击杀次数触发的效果。',
 ultimateEnd:'终结技施放完毕时触发，和施放终结技的开始事件配对。',
 moveStart:'行动选定招式后、招式执行前触发，可读取所选招式。',
 moveEnd:'已选招式执行完毕时触发。按整个回合处理的效果可以使用「回合结束」。',
 roundStart:'轮次切换时触发。角色自己的回合开始应使用「回合开始」。',
 shielded:'单位获得护盾时触发，可读取获得护盾的单位。',
 hurtPart:'角色每段受击实际扣除生命时触发。完全由护盾吸收的段不会触发，整次受击可查 hurt。',
 hurt:'我方受击结算时触发，可读取攻击者、有盾标记和实际扣除的生命。',
 break:'击破结算时触发，包含特殊韧性击破。只统计常规弱点击破可监听「弱点击破」。',
 allyTargeted:'指定友方后触发，可按施放者、目标、招式类别和是否群体筛选。',
 weaknessBroken:'常规弱点被击破时触发。可读取击破者和被击破的敌人。',
 enemyTurnStart:'敌人回合开始时触发。敌方攻击次数可以另外监听「敌方攻击结束」。',
 enemyAttackStepStart:'敌方每次独立攻击开始时触发，按目标集查看受击者。可检查是否不可反击，段内多次伤害不会重复触发。',
 enemyAttackStepEnd:'同一次独立攻击的所有受击目标与伤害段结算完毕时触发。目标集记录受击者，带盾目标记录受击前持盾者。索引从 0 开始，总次数记录独立攻击数量。',
 enemyAttackEnd:'敌方的整组攻击结束时触发。可读取攻击者和本组目标列表。',
 inUniverse:'当前场景为模拟宇宙或差分宇宙时为真。',
 engager:'当前角色是本场配置的开战者时为真。',
 chests:'场景配置的普通战利品数。未指定时为 0。',
 available:'当前允许指定的我方角色，按站位排列。',
 fieldAllies:'可被指定的我方角色和忆灵。每只忆灵紧随自己的忆师。',
 teamAllies:'在场群体效果的作用对象。含不可选中的在场忆灵，不含界外忆灵。',
 beforeToughnessRecovery:'敌人本次即将恢复韧性时触发。读取已延后标志可避免重复消耗同类效果。',
 delayRecovery:'只在韧性恢复前同步使用。取消该次恢复并结束该次敌方行动，可传记录名称。',
 toughnessRecovered:'正常恢复常规韧性及额外韧性后触发。恢复被延后时不会触发。',
 beforeHeal:'应用受治疗加成前的治疗事件。单位为即将受治疗的角色或忆灵。',
 setHeal:'只在治疗前同步使用。提供非负治疗量，随后再结算受治疗加成和生命上限。',
 spRestore:'包括满点时的恢复尝试。可读取原始、实际和溢出三种数量。',
 memoTurnStart:'忆灵本次行动开始，控制判定之前。单位为忆师，忆灵为本次行动者。',
 memoTurnEnd:'忆灵结束行动且尚未扣减独立状态回合时触发。',
 beforeMemoHurt:'每段攻击命中忆灵时触发。单位为受击忆灵，可使用受击前的减伤或抵挡操作。',
 memoHurt:'按独立攻击汇总忆灵受击。护盾完全吸收时也会触发，损失为零。',
 memoLoss:'忆灵实际损失生命时触发，包含主动消耗生命。单位为忆师。',
 memoHeal:'忆灵接受治疗时触发。原始量包含受治疗加成，实际量受缺失生命限制。',
 memoDefeat:'忆灵被攻击击倒时触发，主动退场不计为被击倒。',
 rank:'自身的星魂阶数。无星魂时为 0。',
 tech:'读取自身本场是否开启秘技。',
 sp:'当前队伍持有的战技点。监听实际消耗可用「战技点消耗」。',
 enemies:'战斗当前提供的敌人列表。主目标可能需要单独选择。',
 party:'我方队伍的单位列表，保留队伍顺序。需要排除已倒下成员时再筛选存活者。',
 av:'战斗当前累计经过的行动值。插入的多次行动可以处在同一行动值。',
 round:'当前关卡的轮次。它和单个单位自己的回合数分别计数。',
 wave:'当前波次。阶段变化和敌人召唤不一定改变波次。',
 attackStart:'每次攻击开始时触发。可读攻击的类别和发起者。',
 attackResolved:'所有攻击结束监听执行完毕后触发。每次攻击触发一次，排队的追加攻击尚未执行。',
 stanceDamage:'每次实际扣除韧性后、击破结算前触发。按目标和韧性条分别记录扣除量，不含溢出或未削动的部分。',
 attackEnd:'整次攻击结束后触发一次。多段或同时命中多个敌人时，仍按本次攻击计数。',
 damage:'按伤害段触发。首次命中按同一次攻击的每个目标分别判断，附加伤害不占次数。分段序号从 0 开始。攻击类别由外层攻击决定，伤害类型可以逐段指定。',
 ultimateStart:'角色实际施放终结技时触发。仅造成终结技类型的伤害不会触发此事件。',
 spent:'在结算战技点消耗时触发。需要按实际用点量计数时，读取事件提供的数值。',
 spGain:'战技点实际增加后触发。已满且未增加时跳过。',
 energized:'能量结算后触发。查看事件中记录的数值和回能方式。',
 boot:'战斗开始时触发一次。没有参数，声明时省略括号。',
 statusChange:'施加、刷新、消耗、移除和到期会产生不同的原因。单位是施加者，目标是持有者。',
 resourceChange:'资源实际值改变后同步触发。用单位和名称筛选来源，区分角色资源和命途共享资源。',
 enemyEnter:'敌人进入战场时触发。可用于新波次或召唤物入场。',
 attackPayloadEnd:'攻击本体结束时触发。需要等待整次攻击结算时可查 attackEnd。',
 beforeSuperBreak:'超击破结算前的攻击事件。',afterSuperBreak:'超击破结算后的攻击事件。',
 turnStart:'单位回合开始时触发。请先判断是否为需要的角色。',turnEnd:'单位回合结束时触发。',
 actionResolved:'按行动结算。一个行动可能包含多个攻击或多段伤害。',
 ofId:'按出战编号匹配。含派生为真时，会同时匹配原型编号。',
 at:'下标从 0 开始。取到的目标可能为空，读取其字段前先用「存在」判断。',
 pick:'使用本场 Seed 抽取一个目标，记录名称会出现在随机记录里。',
 random:'使用本场 Seed 抽样。建议给每个抽样点使用容易辨认的记录名称。',
 main:'读取当前手动指令或战斗策略确定的主目标。',
 chooseAlly:'从候选友方中选择目标。传入默认值，供战斗策略或手动指令选择。',
 living:'筛出生命值大于零的目标。',exists:'用来判断可空的目标是否存在。',
 gainEnergy:'默认参与能量恢复效率计算。固定为真时按给定数值恢复。',
 pay:'支付战技点并触发对应事件。招式内部显式写出支付时机。',
 advance:'以百分点为单位，行动提前 25% 时填写 25。',
 deal:'结算一个伤害段。倍率 120% 等于 1.2。可以单独指定伤害类型、削韧和基础值。',
 customDamage:'为自定义形式提供基数、倍率和额外的增益因子。防御、抗性等公共部分仍由演算结算。',
 trueDamage:'以指定基数和倍率结算真实伤害。',shave:'对敌人执行一次削韧。可选择是否无视弱点。',
 buff:'数值按面板单位填写。由其他属性转化而来的数值请明确标记「转化」。',
 bonus:'在被动计算中提高目标的面板属性。暴击率提高 10 个百分点写作 10。',
 convertible:'读取允许参与转化的部分。避免把已有的转化结果再用一遍。',
 stat:'读取战中面板，属性名使用文本。可以在「属性」中查中英文名称。',
 applyStatus:'效果参数传状态定义名，无需引号。层数省略时施加一层。',
 statusStacks:'读取指定状态的层数。可以显式指定来源，区分不同角色施加的同名状态。',
 statusTurns:'读取状态剩余回合。指定来源可区分同名状态。',
 consumeStacks:'消耗当前来源施加的状态。需要在消耗成功后追击时，可以监听状态变化并检查原因。',
 removeStatus:'移除当前来源施加的状态。移除、消耗和自然到期使用不同的原因。',
 extraTurn:'授予一次额外回合，来源文字会显示在行动详情里。',
 self:'当前规则的执行者。监听队友行动时，事件的出手者仍需从事件参数中读取。',
 energyPaid:'读取本次实际支付的能量，适合区分多档终结技。',
 note:'向本次行动的结算记录写入文本。可以用来核对中间值。'
}
const srWritingExamples={
 beforeDebuff:'当 负面附加前(本次) {\n  若 本次.单位 == 自身 且 非 本次.已阻止 { 阻止负面(本次) }\n}',
 beforeControl:'当 受控前(本次) {\n  若 本次.单位 == 自身 且 非 本次.已阻止 { 阻止控制(本次) }\n}',
 beforeHurt:'当 受击前(本次) {\n  若 本次.单位 == 自身 {\n    降低受伤(本次, 20%)\n    抵挡伤害(本次, 100)\n  }\n}',
 lethal:'资源 庇护 上限 1 初始 1\n当 致命伤害(本次) {\n  若 本次.单位 == 自身 且 非 本次.已阻止 且 庇护 > 0 {\n    免于倒下(本次, 1)\n    庇护 -= 1\n  }\n}',
 attackEnd:'当 攻击结束(本次) {\n  若 本次.单位 == 自身 且 数量(本次.目标集) > 0 {\n    记录("命中的目标数 " + 数量(本次.目标集))\n  }\n}',
 damage:'当 造成伤害(本段) {\n  若 本段.单位 == 自身 {\n    记录(本段.攻击类别 + " → " + 本段.伤害类型)\n  }\n}',
 gainEnergy:'当 战斗开始 { 恢复能量(自身, 20, 固定: 真) }',
 boot:'当 战斗开始 { 记录("开战") }',
 ofId:'当 战斗开始 {\n  令 同伴 = 按编号(我方全体, "1401", 含派生: 真)\n  记录("同伴数 " + 数量(同伴))\n}',
 bonus:'被动(目标) {\n  若 目标 == 自身 { 提高("暴击率", 10, "专注") }\n}',
 applyStatus:'状态 星光 上限 3 持续 2 { 增伤: 10 }\n当 战斗开始 { 施加状态(自身, 星光, 2) }',
 statusChange:'当 状态变化(变化) {\n  若 变化.目标 == 自身 且 变化.到期 {\n    记录(变化.名称 + " 已到期")\n  }\n}',
 resourceChange:'资源 星尘 上限 10 精度 2 初始 0.25\n当 资源变化(变化) {\n  若 变化.单位 == 自身 且 变化.名称 == "星尘" {\n    记录("星尘 " + 变化.原值 + " → " + 变化.现值)\n  }\n}\n当 战斗开始 { 星尘 += 0.75 }',
 deal:'当 战斗开始 {\n  排队 "追加攻击" "落星" {\n    攻击 "追加攻击" {\n      伤害(主目标(), 120%, "落星", 伤害类型: "终结技", 削韧: 10)\n    }\n  }\n}',
 customDamage:'当 战斗开始 {\n  排队 "追加攻击" "星蚀" {\n    攻击 "追加攻击" {\n      自定义伤害(主目标(), "星蚀", 自身.白值攻击, 120%, "星光", 增益因子: 1.15)\n    }\n  }\n}',
 buff:'当 战斗开始 { 增益(自身, "起跑", 2, "速度", 15) }',
 note:'当 攻击结束(本次) {\n  若 本次.单位 == 自身 { 记录("攻击结束") }\n}'
}
function srWriteExample(key,en){
 const s=srWritingExamples[key]
 if(!s||!en)return s
 return srDialect('Example.sre','角色 例子 "example" {\n'+s+'\n}','sre').split('\n').slice(1,-1).join('\n')
}
// The two names are linked explicitly. Parameter names, types, signatures and
// source locations are read from each shipped library, never from this table.
// A module in a project can override the shipped one. We never overwrite it.
const srLibraryRecipes=[
 ['回能','recharge','恢复自身能量，受能量恢复效率影响。','当 战斗开始 { @(15) }'],
 ['固定回能','fixedEnergy','按给定数值恢复自身能量，不受能量恢复效率影响。来源会保留在结算记录中。','当 战斗开始 { @(20, "星火") }'],
 ['全队回能','partyEnergy','为所有存活的我方单位逐个恢复能量。第二个参数决定是否按固定值恢复。','当 战斗开始 { @(10, 真, "协奏") }'],
 ['提高攻击力','attackUp','为自身施加有回合限制的攻击力提升。比例乘以自身白值攻击力，20% 等于 0.2。','当 战斗开始 { @("星辉", 20%, 2) }'],
 ['攻击力转增益','shareAttack','读取自身可转化的攻击力，按比例提高目标的攻击力。结果标记为已转化，避免二次转化。','当 战斗开始 {\n  遍历 ally 属于 排除(存活(我方全体), 自身) {\n    @(ally, "星辉", 15%, 2)\n  }\n}'],
 ['按生命上限治疗','healFromHp','以施术者的战中生命上限乘以比例，再加固定值，作为给目标的治疗基础值。','当 战斗开始 { @(自身, 12%, 150) }'],
 ['半血及以下','belowHalf','判断当前生命是否小于或等于生命上限的 50%。恰好半血也满足条件。','当 战斗开始 {\n  若 @(自身) { 记录("生命不超过一半") }\n}'],
 ['生命比例最低者','lowestHpRatio','只在给定列表的存活单位中选择。候选为空时，读取目标前先判断是否存在。','当 战斗开始 {\n  令 patient = @(我方全体)\n  若 存在(patient) { 治疗(patient, 100) }\n}'],
 ['其他可选队友','otherAllies','从当前可选友方中排除自身。结果可能为空。','当 战斗开始 { 记录("其他可选队友 " + 数量(@())) }'],
 ['群体直伤','areaDamage','对当前每个敌人各结算一段伤害，削韧为每个目标各自的基础值。在攻击块内调用。','当 战斗开始 {\n  排队 "追加攻击" "星雨" {\n    攻击 "追加攻击" { @(80%, "星雨", 10) }\n  }\n}'],
 ['命中数','hitCount','读取列表长度并限制到指定上下限。下限会抬高结果，不能用它来判断列表是否为空。','当 战斗开始 { 记录("命中数 " + @(敌方全体, 1, 3)) }'],
 ['敌方优先组','preferElite','存在精英时只保留精英，否则返回原列表。此函数筛选候选，不替代主目标决策。','当 战斗开始 {\n  令 candidates = @(敌方全体)\n  记录("候选数 " + 数量(candidates))\n}'],
 ['层数最高者','highestStacks','按文本标记的层数从高到低排序，平层时优先精英，再看站位。空列表没有目标。','当 战斗开始 {\n  令 marked = @(敌方全体, "余辉")\n  若 存在(marked) { 记录("层数 " + 层数(marked, "余辉")) }\n}'],
 ['精英优先重排','redistribute','先保存从高到低的层数，再按精英优先的顺序分配。只适用于自由标记，上限需能容纳已有层数。','当 战斗开始 {\n  写入层数(主目标(), "余辉", 3, 5)\n  @(敌方全体, "余辉", 5)\n}'],
 ['全体施加','applyToAll','给列表中的存活单位逐个施加状态。传入状态定义，不能传带引号的字符串。','状态 StarMark 上限 3 持续 2 { 增伤: 10 }\n当 战斗开始 { @(我方全体, StarMark, 2) }'],
 ['已满层','atStackCap','判断当前来源施加在目标上的状态层数是否达到定义中的上限。','状态 StarMark 上限 3 持续 2 { 增伤: 10 }\n当 战斗开始 {\n  施加状态(自身, StarMark, 3)\n  若 @(自身, StarMark) { 记录("星印已满") }\n}'],
 ['消耗全部','consumeAll','读取当前来源的状态层数并全部消耗。层数为零时跳过消耗，不会移除其他来源的同名状态。','状态 StarMark 上限 3 持续 2 { 增伤: 10 }\n当 战斗开始 {\n  施加状态(自身, StarMark, 2)\n  @(自身, StarMark)\n}']
]
// Extract the body by token offsets so a nested block or a quoted brace
// cannot truncate the read-only implementation shown in the dictionary.
function srLibraryImplementation({text,tokens},def){
 const start=tokens.findIndex(t=>t.at.line===def.at.line&&t.at.col===def.at.col)
 if(start<0)return ''
 let depth=0
 for(let j=start;j<tokens.length;j++){
   const t=tokens[j]
   if(t.kind!=='symbol')continue
   if(t.v==='{')depth++
   if(t.v==='}'&&--depth===0){
     const indent=def.at.col-1
     return text.slice(tokens[start].offset,t.offset+1).split('\n').map((s,k)=>k?s.slice(indent):s).join('\n')
   }
 }
 return ''
}
function srSnippetHTML(src){
 let tokens
 try{tokens=srLex('示例',src)}catch{return esc(src)}
 const keywords=new Set('当 on 若 if 遍历 for 属于 in 重复 repeat 记为 as 令 let 函数 fn 攻击 attack 排队 queue 状态 status 上限 cap 持续 turns 返回 return 真 true 假 false'.split(' '))
 let html='',end=0
 for(const [i,t] of tokens.entries()){
   if(t.kind==='end')break
   const kind=t.kind==='number'?'num':t.kind==='text'?'str':keywords.has(t.raw)?'key':t.kind==='id'&&tokens[i+1]?.v==='('?'fn':''
   if(!kind)continue
   html+=esc(src.slice(end,t.offset))+'<span class="lit-'+kind+'">'+esc(t.raw)+'</span>'
   end=t.offset+t.raw.length
 }
 return html+esc(src.slice(end))
}
function srLibraryEntries(libs,en){
 const modules=['战斗.srz','Combat.sre'].map(file=>{
   const text=libs[file]
   if(typeof text!=='string')return null
   const root=srParse(file,text)
   return {root,text,tokens:srLex(file,text),lines:text.split('\n'),file}
 })
 const i=Number(en),m=modules[i]
 if(!m)return []
 const entries=[]
 for(const def of m.root.members.filter(x=>x.k==='fn')){
   const recipe=srLibraryRecipes.find(r=>r[i]===def.name)
   const alt=recipe?.[1-i]||'',other=modules[1-i]?.root.members.find(x=>x.k==='fn'&&x.name===alt)
   const key=def.name,props=def.params.map((p,j)=>{
     const names=[p.name,p.name]
     names[1-i]=other?.params[j]?.name||p.name
     return {names,type:p.type}
   })
   const signature=m.lines[def.at.line-1].trim().replace(/\s*\{\s*$/,'')
   const module=m.root.name,header=(en?'use ':'引用 ')+module
   const hint='标准库 · '+m.file
   const sample=recipe?.[3].replace('@(',key+'(')
   const fragment=sample&&en?srDialect('Demo.srz','角色 Demo "demo" {\n'+sample+'\n}','sre').split('\n').slice(1,-1).join('\n'):sample
   const rule=recipe?.[2]||''
   const search=[key,alt,module,header,hint,signature,rule,...props.flatMap(x=>x.names)].join(' ').toLowerCase()
   entries.push({group:'标准库',key,alt,props,detail:signature,insert:key+'()',back:props.length?1:0,hint,header,module,
     origin:m.file,line:def.at.line,col:def.at.col,fragment,search,rule,implementation:srLibraryImplementation(m,def)})
 }
 return entries
}

function srLibraryState(libs,files,file,entry,start){
 const {module,header,origin}=entry
 let own,root,body=false,inBattle=false,atEnd=-1,present=false,problem=''
 for(const [name,src] of Object.entries(files)){
   let mod
   try{mod=srParse(name,src)}catch{}
   if(name===file)root=mod
   if(name===origin||mod?.name===module){
     if(src===libs[origin])own=name
     else problem='项目已覆盖 '+module+'。这里展示内置版本，请在「项目」中查看实际定义。'
   }
 }
 try{
   const ts=srLex(file,files[file])
   const open=ts.find(t=>t.kind==='symbol'&&t.v==='{')
   const close=ts.findLast(t=>t.kind==='symbol'&&t.v==='}')
   if(root&&root.kind==='role'&&close)atEnd=close.offset
   body=!!open&&start>open.offset&&(!root||!close||start<=close.offset)
   // A battle declaration has its own expression language. Inserting a
   // standard-library call here looks plausible but never compiles.
   let depth=0
   for(let j=0;j<ts.length&&ts[j].offset<start;j++){
     const t=ts[j]
     if(t.kind!=='symbol')continue
     if(t.v==='{'){
       if(depth===1&&ts[j-1]?.kind==='id'&&['battle','战斗规则'].includes(ts[j-1].v))inBattle=true
       depth++
     }else if(t.v==='}'&&--depth===1)inBattle=false
   }
   if(inBattle)body=false
   for(let j=0;j<ts.length&&['use','引用'].includes(ts[j].v);j+=2)if(ts[j+1]?.v===module)present=true
 }catch{}
 if(root?.name===module)problem='当前文件就是库定义。切换到角色文件后可添加用法。'
 return {own,problem,body,inBattle,atEnd,present,prefix:present?'':header+'\n'}
}


// CodeMirror embeds the same data that the CLI can read from battle.mjs.
const {srBattleCatalog={},srBattleHooks={},srBattleSystems={}}=typeof srCodeEditorBundle!=='undefined'?srCodeEditorBundle:{}

function srGearText(item,rank=1){
 const a=item.params?.[rank-1]||[]
 return (item.text||'').replace(/#(\d+)\[.*?\](%?)/g,(raw,i,pc)=>{
   const value=a[i-1]
   return Number.isFinite(value)?String(Number((value*(pc?100:1)).toFixed(5)))+pc:raw
 })
}
function srAtlasEntries(files,en,libs={},gear={}){
 const refs=new Map()
 const api=srAPI(),i=Number(en),other=1-i,list=[]
 function names(map,item){return [...map].filter(([,v])=>v===item).map(([k])=>k)}
 const pairs=map=>[...new Set(map.values())].map(v=>[v,names(map,v)])
 const fieldList=type=>pairs(api.fields.get(type)||new Map()).map(([f,pair])=>({names:pair,type:f.type}))
 const meaning={read:'可在条件和纯函数中读取',write:'在招式、事件或执行操作的函数中使用',panel:'读取面板，不能用于被动属性计算',choose:'使用战斗决策或随机数，不能用于纯函数',passive:'只在被动计算中生效'}
 const put=(group,pair,detail,plus={})=>{
   const key=pair[i]||pair[0],alt=pair[other]!==key?pair[other]:''
   const example=({preventControl:'beforeControl',preventDebuff:'beforeDebuff',reduceHurt:'beforeHurt',absorbHurt:'beforeHurt',preventDeath:'lethal'})[pair[1]]||pair[1]
   const entry={group,key,alt,insert:key,detail,rule:srHints[pair[1]],example:srWritingExamples[example]?example:null,...plus}
   const props=entry.props?.map(p=>[...p.names,p.type].join(' ')).join(' ')
   entry.search=[...pair,entry.alt,entry.detail,props,entry.rule,entry.hint,entry.file,entry.origin].filter(Boolean).join(' ').toLowerCase()
   list.push(entry)
 }
 for(const m of new Set(api.methods.values())){
   const k=m.names[i]
   const signature=k+'('+m.params.map(p=>(p.names[i]||p.names[0])+(p.optional?'?':'')+': '+p.type).join(', ')+') → '+m.type
   put('函数',m.names,signature,{insert:k+'()',back:m.params.length?1:0,hint:'内置函数 · '+meaning[m.mode],props:m.params})
 }
 for(const [ev,pair] of pairs(api.events)){
   const type=ev.types[0],key=pair[i],head=key+(type?'('+(en?'event':'事件')+')':'')
   put('事件',pair,(en?'on ':'当 ')+head+' { … }',{insert:head,props:fieldList(type),hint:type?'事件参数 · '+type:'无参数事件'})
   const signature=(en?'hook on(b, u, event, x) {\n  if':'响应 on(b, u, event, x) {\n  若')+' event == '+JSON.stringify(ev.key)+' { … }\n}'
   put('战斗',[ev.key],signature,{battle:true,insert:'',alt:pair[0],hint:'标准事件 · '+pair[0],rule:srHints[pair[1]]})
 }
 for(const [ref,pair] of pairs(api.refs))put('变量',pair,pair[i]+' → '+ref.type,{props:fieldList(ref.type),hint:'战斗内置值'})
 const props=new Map()
 for(const [name,key] of Object.entries(api.stats)){
   if(!props.has(key))props.set(key,[])
   props.get(key)[/^[a-z]/i.test(name)?1:0]=name
 }
 for(const [key,names] of props){
   names[/^[a-z]/i.test(key)?1:0]??=key
   const name=names[i]||key
   put('属性',names,(en?'stat(self, ':'属性值(自身, ')+JSON.stringify(name)+')',{hint:'面板属性 · '+key,insert:JSON.stringify(name)})
 }
 list.push(...srLibraryEntries(libs,en))
 // Battle libraries expose lexical helpers only inside a battle body. Their
 // signatures are searchable without offering a role-level insertion.
 for(const [file,text] of Object.entries(libs)){
   if(!/\b(?:battle)\s*\{|战斗规则\s*\{/u.test(text))continue
   const lib=srParse(file,text),tokens=srLex(file,text),lines=text.split('\n')
   for(const block of lib.members)if(block.k==='battle')for(const d of block.members){
     if(d.k==='system'&&d.name){
       const implementation=srLibraryImplementation({text,tokens},d)
       const note=lines[d.at.line-2]?.trim().match(/^\/\/\s*(.+)/)?.[1]||''
       const ids=new Set(srLex(file,implementation).filter(t=>t.kind==='text'&&/^\d{3,5}$/.test(t.v)).map(t=>t.v))
       for(const id of ids){
         if(!refs.has(id))refs.set(id,[])
         refs.get(id).push({file,line:d.at.line,name:d.name,implementation})
       }
       put('战斗',[d.name],'system "'+d.name+'"',{battle:true,insert:'',hint:'共享系统 · '+file,origin:file,rule:note,implementation})
       continue
     }
     if(Object.hasOwn(files,file)||d.k!=='routine'||d.kind!=='fn')continue
     const args=d.params.map(p=>(p.name||'…')+(p.fallback?'?':'')).join(', ')
     const implementation=srLibraryImplementation({text,tokens},d)
     const note=lines[d.at.line-2]?.trim().match(/^\/\/\s*(.+)/)?.[1]
     put('战斗',[d.name],d.name+'('+args+')',{battle:true,insert:'',hint:'战斗函数库 · '+file,origin:file,
       rule:(note?note+' ':'')+'在角色文件顶部写 '+(en?'use ':'引用 ')+lib.name+' 后，可在战斗规则内调用。',implementation})
   }
 }
 for(const [id,item] of Object.entries(gear.cones||{})){
   const hint='光锥 · '+(item.path||'不限命途')+' · 80 级'
   put('装备',[item.name],'生命 '+item.white[0]+'　攻击 '+item.white[1]+'　防御 '+item.white[2],{
     battle:true,insert:'',hint,alt:id,cone:item,rule:srGearText(item),refs:refs.get(id)||[]
   })
 }
 for(const [id,name] of Object.entries(gear.relics||{})){
   const hint=Number(id)<300?'隧洞遗器':'位面饰品'
   put('装备',[name],hint+' · '+id,{battle:true,insert:'',hint:'套装效果',alt:id,rule:gear.help?.[id],refs:refs.get(id)||[]})
 }
 for(const [key,[args,rule]] of Object.entries(srBattleSystems)){
   const signature='system · '+key+(args?'('+args+')':'')
   put('战斗',[key],signature,{battle:true,alt:'system.'+key,rule,insert:'',hint:args?'系统回调':'系统设置'})
 }
 for(const [owner,group] of Object.entries(srBattleCatalog))for(const [key,args,type,rule] of group){
   const label=owner==='global'?key:owner+'.'+key
   const detail=label+(args==null?'':'('+args.split(' ').join(', ')+')')+(type?' → '+type:'')
   put('战斗',[key],detail,{battle:true,alt:owner==='global'?'':label,insert:'',rule,hint:'战斗规则 · '+({b:'战斗对象 b',u:'角色对象 u',global:'内置函数'})[owner]})
 }
 const labels={signal:'信号',resource:'资源',status:'状态',fn:'函数',constant:'参数',scale:'成长',move:'招式',clock:'行动条'}
 for(const [file,source] of Object.entries(files)){
   try{
     const root=srParse(file,source),lines=source.split('\n')
     const include=(d,label,battle=false)=>{
       const signature=lines[d.at.line-1]?.trim()||d.name
       let insert=d.name,back=0
       if(['fn','signal'].includes(d.k)){insert+='()';back=1}
       else if(!['resource','status','constant','scale'].includes(d.k))insert=''
       put('项目',[d.name||d.title||label],signature,{hint:label+' · '+file,insert,back,battle,file,line:d.at.line,col:d.at.col})
     }
     for(const m of root.members){
       if(Object.hasOwn(labels,m.k))include(m,labels[m.k])
       if(m.k==='battle'){
         const specials=typeof srReadback!=='undefined'?srReadback.dataMoves(m.members):new Map()
         for(const d of m.members){
           const special=specials.get(d)
           const hookLabel=Object.hasOwn(srBattleHooks,d.name)?'引擎回调 · '+srBattleHooks[d.name]:'角色方法'
           const label=({data:'战斗数据',move:'战斗招式',system:'战斗系统',routine:d.kind==='hook'?hookLabel:'战斗函数'})[d.k]
           if(special)include(special,special.category+' · '+d.name,true)
           else if(label)include(d,label,true)
           else if(d.k==='let'&&d.dest?.name)include({...d,name:d.dest.name},'战斗变量',true)
         }
       }
     }
     for(const s of root.sections)include(s,'定义')
   }catch{ /* A broken draft must not hide documentation for other files. */ }
 }
 return list
}

function srLookup(projectOnly=false,category='全部',inspect=false){
 const editor=$('#src')
 let start=editor.selectionStart,end=editor.selectionEnd
 if(inspect&&start===end){
   start-=editor.value.slice(0,start).match(/[\p{L}_][\p{L}\p{N}_]*$/u)?.[0].length||0
   end+=editor.value.slice(end).match(/^[\p{L}\p{N}_]+/u)?.[0].length||0
 }
 const term=inspect?editor.value.slice(start,end).trim().slice(0,80):''
 const receiver=inspect?editor.value.slice(0,start).match(/\b([bu])\??\.$/)?.[1]:null
 const en=srFileLang()==='sre',i=+en
 const prefix=projectOnly||category==='标准库'||start!==end?'':editor.value.slice(0,start).match(/[\p{L}_][\p{L}\p{N}_]*$/u)?.[0]||''
 const files=projectFiles(),fileName=srName()
 const entries=srAtlasEntries(files,en,DATA.srLib,DATA.srGear),groups=['全部','标准库','函数','事件','变量','属性','战斗','装备','项目']
 const std=entries.find(e=>e.module),lib=std&&srLibraryState(DATA.srLib,files,fileName,std,start)
 let group=projectOnly?'项目':category,found=[],selected=0
 modal('规则词典','<div class="srAtlas"><div class="atlasTools"><div class="atlasQuery">'+icon('Search',17)+
   '<input id="srFind" type="search" placeholder="搜中英文、字段或当前项目中的定义" autocomplete="off" spellcheck="false" aria-label="查规则"><kbd>↑ ↓</kbd></div>'+
   '<div class="atlasTabs">'+groups.map(g=>'<button type="button" data-cat="'+g+'">'+(g==='标准库'?icon('BookOpen',14):'')+g+'<span>'+(g==='全部'?entries.filter(e=>!(e.group==='项目'&&e.file===lib?.own)).length:entries.filter(e=>e.group===g).length)+'</span></button>').join('')+'<small id="atlasCount"></small></div></div>'+
   '<div class="atlasGrid"><div id="atlasList"></div><section id="atlasDetail"></section></div></div>')
 const box=$('#srFind'),list=$('#atlasList'),detail=$('#atlasDetail')
 function select(index){
   selected=Math.max(0,Math.min(found.length-1,index))
   const item=found[selected]
   for(const b of list.children)b.setAttribute('aria-pressed',Number(b.dataset.index)===selected)
   if(!item){detail.innerHTML='<p>没有找到相关定义。可以换用中文名称、英文别名或参数名。</p>';return}
   const button=list.children[selected]
   if(button.offsetTop<list.scrollTop)list.scrollTop=button.offsetTop
   else if(button.offsetTop+button.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=button.offsetTop+button.offsetHeight-list.clientHeight
   const {group:g,key,alt,props,hint,rule,insert,example,file,line}=item
   const std=!!item.module
   const snippet=std?item.fragment:srWriteExample(example,en)
   const canAdd=std&&!lib.problem
   const go=std?lib.own:file
   const head=g==='函数'||std?'参数':g==='事件'?'事件字段':'可以读取的字段'
   detail.innerHTML='<div class="atlasBody" tabindex="-1"><div class="atlasHeading"><b>'+esc(key)+'</b><span>'+esc(alt||'')+'</span><i>'+esc(g==='函数'?'内置函数':g)+'</i></div>'+
     (hint?'<small>'+esc(hint)+'</small>':'')+
     (lib?.inBattle&&!item.battle?'<small>光标位于战斗规则内。以下写法适用于外层角色定义。</small>':'')+
     (std?'<div class="atlasImport"><code>'+esc(item.header)+'</code><span>'+esc(lib.problem||(lib.present?'当前文件已引用':'添加时自动引用'))+'</span></div>':'')+
     '<pre class="atlasSig">'+esc(item.detail)+'</pre>'+
     (item.cone?'<div class="atlasRanks" aria-label="选择叠影">'+item.cone.params.map((row,i)=>'<button type="button" data-super="'+(i+1)+'" aria-pressed="'+(!i)+'">叠影 '+(i+1)+'</button>').join('')+'</div>':'')+
     (rule?'<p class="atlasExplanation">'+esc(rule)+'</p>':'')+
     (item.refs?'<div class="atlasSub">'+icon('CodeXml',14)+'战斗规则</div>'+
        (item.refs.length?item.refs.map((d,j)=>'<details class="atlasSource"><summary>'+esc(d.file)+' · L'+d.line+' · '+esc(d.name)+'</summary><pre class="atlasCode" data-gear-body="'+j+'"></pre></details>').join(''):
         '<p>共享系统中未找到直接引用此编号的规则。常驻属性在配装时计入。</p>'):'')+
     (snippet?'<div class="atlasSub">'+icon('CodeXml',14)+'角色内写法</div><pre class="atlasCode">'+srSnippetHTML(snippet)+'</pre>':'')+
     (item.implementation&&!go?'<details class="atlasSource"><summary>查看内置实现 · '+esc(item.origin)+'</summary><pre class="atlasCode">'+srSnippetHTML(item.implementation)+'</pre></details>':'')+
     (props?.length?'<div class="atlasSub">'+head+(props.some(p=>p.optional)?'　·　? 可省略':'')+'</div>'+
     props.map(f=>'<div class="atlasProp"><b>'+esc(f.names[i]||f.names[0])+(f.optional?' ?':'')+'</b><span>'+esc(f.names.length>1?f.names[1-i]:'')+'</span><code>'+esc(f.type)+'</code></div>').join(''):'')+'</div>'+
     '<div class="atlasActions">'+(go?btn('atlasGo','跳到定义',icon('CodeXml',14)+(std?'查看源码':'转到第 '+line+' 行'),projectOnly?'primary':'secondary'):'')+
     (std?(canAdd&&snippet&&lib.atEnd>=0?btn('atlasSample','检查后将示例添加到角色末尾',(lib.present?'':'引用并')+'添加示例',lib.body?'secondary':'primary'):'')+
       (canAdd&&lib.body?btn('atlasInsert','在光标处插入函数名和括号',(lib.present?'':'引用并')+'插入调用','primary'):''):
       lib?.inBattle?'':(snippet?btn('atlasSample','把示例插入光标位置','插入示例','secondary'):'')+
       (insert?btn('atlasInsert','插入光标处','插入'+(g==='函数'?'调用':g==='事件'?'事件名':'名称'),projectOnly&&file?'secondary':'primary'):''))
       +'</div>'
   if(item.refs)for(const box of detail.querySelectorAll('[data-gear-body]')){
     const row=item.refs[Number(box.dataset.gearBody)]
     box.parentElement.ontoggle=()=>{
       if(box.parentElement.open&&!box.childNodes.length)box.innerHTML=srSnippetHTML(row.implementation)
     }
   }
   for(const b of detail.querySelectorAll('[data-super]'))b.onclick=()=>{
     for(const t of detail.querySelectorAll('[data-super]'))t.setAttribute('aria-pressed',t===b)
     const desc=detail.querySelector('.atlasExplanation')
     if(desc)desc.textContent=srGearText(item.cone,Number(b.dataset.super))
   }
 }
 function draw(){
   for(const b of dlog.querySelectorAll('[data-cat]'))b.setAttribute('aria-pressed',b.dataset.cat===group)
   const word=box.value.trim().toLowerCase(),parts=word.split(/\s+/)
   const score=e=>[e.key,e.alt].filter(Boolean).reduce((n,k)=>{
     const s=k.toLowerCase()
     return Math.max(n,s===word?5:s.startsWith(word)?4:s.includes(word)?3:0)
   },0)
   found=entries.filter(e=>(group==='全部'||e.group===group)&&parts.every(s=>e.search.includes(s))&&
     !(group==='全部'&&e.group==='项目'&&e.file===lib?.own))
   const priority=e=>score(e)*4+(lib?.inBattle&&e.battle?receiver&&e.alt===receiver+'.'+word?3:e.file===fileName?2:1:0)
   if(word)found.sort((a,b)=>priority(b)-priority(a))
   $('#atlasCount').textContent=word?'匹配 '+found.length+' 项':''
   list.innerHTML=found.map((e,index)=>'<button data-index="'+index+'" data-group="'+e.group+'"><small>'+e.group+'</small><span>'+esc(e.key)+'</span><code>'+esc(e.alt||e.file||'')+'</code></button>').join('')
   list.scrollTop=0;select(0)
 }
 function action(op){
   if(!op)return
   const entry=found[selected]
   if(!entry)return
   const {file,line,col,insert,example}=entry
   let back=entry.back
   const go=entry.module?lib.own:file
   if(op==='atlasGo'&&go){dlog.close();jump(line,col,go);return}
   if(lib?.inBattle&&!entry.module)return
   const demo=op==='atlasSample'
   if(entry.module){
     if(lib.problem)return
     if(demo){
       if(lib.atEnd<0||!entry.fragment||detail.dataset.busy)return
       // Insert a self-contained declaration at role scope. Validate the whole
       // project first. A name collision must leave the draft and undo stack intact.
       const old=files[fileName],at=lib.atEnd
       const left=old.slice(0,at).trimEnd(),right=old.slice(at)
       const add='\n\n  '+entry.fragment.replaceAll('\n','\n  ')+'\n'
       const next=lib.prefix+left+add+right
       const host=dlog.querySelector('.srAtlas')
       const warn=message=>{
         delete detail.dataset.busy
         if(!dlog.open||!host.isConnected||entry!==found[selected])return
         detail.querySelector('.atlasError')?.remove()
         const error=document.createElement('p')
         error.className='atlasError';error.role='alert';error.textContent='未写入。'+message
         detail.querySelector('.atlasActions').before(error)
       }
       detail.dataset.busy='true'
       try{
         checkFiles({...files,[fileName]:next},data=>{
           delete detail.dataset.busy
           if(!dlog.open||!host.isConnected||entry!==found[selected]||srName()!==fileName||srEditor.value!==old)return
           if(data.error)return warn(data.error)
           dlog.close();srEditor.insert(add,left.length,at,1,lib.prefix)
         })
       }catch(e){warn(e.message)}
       return
     }
     if(!lib.body||op!=='atlasInsert')return
   }
   let text=demo?srWriteExample(example,en):insert
   if(!text)return
   const replace=prefix&&[entry.key,entry.alt].some(x=>x?.toLowerCase().startsWith(prefix.toLowerCase()))
   const from=start-(replace?prefix.length:0)
   if(!demo&&text.endsWith('()')&&/^\s*\(/.test(editor.value.slice(end))){
     text=text.slice(0,-2);back=0
   }
   if(demo){
     const lead=editor.value.slice(0,from).split('\n').at(-1).match(/^[ \t]*/)[0]
     text=text.replaceAll('\n','\n'+lead)
   }
   dlog.close();srEditor.insert(text,from,end,demo?0:back||0,entry.module?lib.prefix:'');srEditor.focus()
 }
 box.value=term||(entries.some(e=>e.search.includes(prefix.toLowerCase()))?prefix:'')
 box.oninput=draw
 box.onkeydown=e=>{
   if(e.isComposing)return
   if(e.key==='Escape'){e.preventDefault();dlog.close();return}
   if(e.key==='Enter'){
     e.preventDefault()
     if(inspect&&term&&box.value===term&&!e.shiftKey){
       const source=detail.querySelector('.atlasSource')
       if(source){source.open=true;source.scrollIntoView({block:'nearest'})}
       else detail.querySelector('.atlasBody')?.focus()
       return
     }
     if(found[selected]?.module){
       if(e.shiftKey)action('atlasSample')
       else if(lib.body)action('atlasInsert')
       else if(lib.own)action('atlasGo')
       return
     }
     action(found[selected]?.file&&(projectOnly||!found[selected]?.insert)?'atlasGo':e.shiftKey?'atlasSample':'atlasInsert')
   }
   if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();select(selected+(e.key==='ArrowDown'?1:-1))}
 }
 for(const b of dlog.querySelectorAll('[data-cat]'))b.onclick=()=>{group=b.dataset.cat;draw();box.focus()}
 list.onclick=e=>{const b=e.target.closest('button');if(b)select(Number(b.dataset.index))}
 detail.onclick=e=>action(e.target.closest('[data-do]')?.dataset.do||'')
 draw();box.focus();box.select()
}
