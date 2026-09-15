# 常规命途：近期全套设计研究与衡简样例

读取本项目保存的 `4.5.54` 中英双语角色数据；共研究 14 个较新常规命途角色的完整基础套件（技能、额外能力、属性提升、星魂）。此为固定数据版本的设计研究，包含来源当时的预览内容，不把版本号等同于当前正式服实装情况。引用页面供追溯；分析以本地该版本文本为准。

## 十四个整套案例

### 1510 · 姬子•启行 / Himeko • Nova

共享助战次数 → 队友调用同一执行者 → 按队友身份切换协议 → 终结技小循环消耗光束次数和源能。额外助战每战有次数限制，终结技重置；额外助战不能自己为协议充能，额外回合不能递归触发行迹。

Shared support-ability uses let allies call the same executor, choose identity-dependent protocols, and feed a bounded Ultimate sub-loop. Bonus calls have a per-battle quota reset by the Ultimate; they cannot charge their own protocol or recursively grant extra turns.

[角色页面](https://hsr.nanoka.cc/character/1510/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1510.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1510.json)

### 1509 · 吉尔伽美什 / Gilgamesh

队友行动生成兴致并提高速度 → 达到10点后永久切换自动普攻/仅战技阶段 → 战技清空兴致。另有8次攻击计数兑换连携追加攻击；终结技和高能量队友提供供能与双暴支援。分清首次阶段门槛、永久状态与反复清空的短期资源。

Ally actions build Interest and SPD, with the first 10 points permanently switching the action mode. Skill uses clear the short-term resource. A separate eight-attack count funds a joint follow-up, while Ultimate-heavy teams provide Energy and offensive scaling. Distinguish permanent phase unlocks from repeatedly spent resources.

[角色页面](https://hsr.nanoka.cc/character/1509/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1509.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1509.json)

### 1508 · 远坂凛 / Rin Tohsaka

消耗/恢复战技点 → 宝石能量 → 15点宝石或7战技点解锁强化战技 → 将多余战技点转化并按3点宝石逐轮弹射。循环明确33轮上限及无存活敌人终止条件；连携回复战技点另有每回合一次限额。

Spending or recovering Skill Points builds Gem Energy. Thresholds unlock an Enhanced Skill that converts surplus Skill Points and spends three gems per bounce round. It has a 33-round ceiling and stops when no living targets remain; the joint Skill Point refund has its own once-per-turn limit.

[角色页面](https://hsr.nanoka.cc/character/1508/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1508.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1508.json)

### 1507 · 千冶•刃 / Mortenax Blade

终结技开启倒计时结界与新技能形态 → 我方攻击或自身受击充能 → 9点充能兑换额外战技、能量与耗血 → 结界到时或致命伤退出。生命值大于1才可施放，不消耗战技点；行迹同时处理能量溢出、控制净化和组队命途分支。

Ultimate opens a timed field and alternate skill forms. Allied attacks or incoming hits build charge; nine charge pays for an extra Skill, Energy, and HP cost. The field expires by countdown or a fatal hit. Skills require HP above 1 and cost no Skill Points. Traces handle Energy overflow, cleansing, and a Path-based team branch.

[角色页面](https://hsr.nanoka.cc/character/1507/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1507.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1507.json)

### 1504 · 不死途 / Ashveil

唯一饲饵 → 队友命中后花1次有限追加攻击充能 → 获得婪酣 → 终结技消耗每4层婪酣持续打击并补充充能。目标死亡时续打新饲饵；全体已受致命伤时立即结束。这里需要分别写“每次追加攻击的次数”和“爆发中额外打击的资源”。

A unique Bait target turns allied hits into follow-ups paid from a limited charge pool. Follow-ups generate Gluttony, which the Ultimate spends in groups of four while replenishing charges. A defeated target can transfer the sequence to new Bait, but it stops once all enemies take fatal damage. The follow-up quota and burst-hit resource are separate.

[角色页面](https://hsr.nanoka.cc/character/1504/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1504.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1504.json)

### 1414 · 丹恒•腾荒 / Dan Heng • Permansor Terrae

战技选择唯一同袍并建立可叠加护盾 → 同袍攻击给角色能量、推进龙灵 → 龙灵行动净化与补盾 → 终结技赋予龙灵有限2次强化行动。角色攻击力与同袍攻击力分别作为不同伤害段的属性来源；护盾叠加不得超过战技护盾的300%。

The Skill selects one Bondmate and creates stacking shields. Bondmate attacks feed Energy and advance the Dragon Spirit, whose turns cleanse and shield. Ultimate grants two enhanced spirit actions. Damage segments scale separately from the character and Bondmate; shield stacking is capped at 300% of the Skill shield.

[角色页面](https://hsr.nanoka.cc/character/1414/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1414.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1414.json)

### 1412 · 刻律德菈 / Cerydra

唯一军功持有者施放普攻/战技充能 → 6点将军功升爵 → 下一战技发动奇袭 → 消耗6点回到军功。8点上限允许少量溢出，换人清零，奇袭期间不再充能；附加伤害还有独立20次额度并由终结技刷新。

One Military Merit holder charges with Basic ATKs and Skills. Six charge upgrades the mark, enabling a Skill-triggered Coup de Main that spends six charge and demotes it. The cap of eight tolerates overflow; switching the recipient clears charge, and the special sequence cannot recharge itself. Additional DMG has a separate 20-use quota reset by Ultimate.

[角色页面](https://hsr.nanoka.cc/character/1412/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1412.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1412.json)

### 1410 · 海瑟音 / Hysilens

全队攻击布置不同类型持续伤害 → 终结技结界按持续伤害结算追加物理持续伤害 → 行迹再为开战结界、战技点和终结技提前结算提供支撑。每次回合开始/单次攻击后最多8次，并明确自身追加持续伤害不重复触发。

Team attacks apply different DoT types. The Ultimate field adds Physical DoT as those effects resolve, while Traces support an opening field, Skill Points, and Ultimate-triggered detonation. Each turn-start or single attack allows at most eight triggers, and the added DoT cannot trigger itself.

[角色页面](https://hsr.nanoka.cc/character/1410/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1410.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1410.json)

### 1408 · 白厄 / Phainon

被其他目标选为技能目标 → 火种达到12点 → 变身并把队友移出场、进入8个额外回合的封闭循环 → 普攻产毁伤、两种战技选择诱发敌方行动或消耗毁伤 → 末回合/致命伤触发最后一击并回到原形。新形态不等于新命途；必须有技能池、禁用技能、退出与溢出返还定义。

Being targeted by other units builds Coreflame. At 12, transformation removes allies and opens a closed loop of eight extra turns. Basic ATKs generate Scourge; Skills either provoke enemy actions or spend it. The final extra turn or fatal damage triggers the finisher and reversion. A new form needs explicit skill availability, exit conditions, and overflow recovery.

[角色页面](https://hsr.nanoka.cc/character/1408/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1408.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1408.json)

### 1406 · 赛飞儿 / Cipher

唯一老主顾 → 队友命中触发每回合一次追加攻击 → 非真实、非溢出伤害按比例记录 → 终结技将记录值拆成主目标与均分段并清空。行迹补足非主顾记录和速度门槛。存储的是已发生伤害，不能把未来预约/延迟计时伪装成此既有规则。

A unique Patron enables one allied-hit follow-up per turn. A fraction of non-True, non-overkill DMG is recorded and spent by Ultimate across a primary-target and shared portion, then cleared. Traces expand recording to other enemies and add SPD breakpoints. This stores past damage; it is not a precedent for reserving future damage or deferring durations.

[角色页面](https://hsr.nanoka.cc/character/1406/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1406.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1406.json)

### 1405 · 那刻夏 / Anaxa

每次命中优先添加缺失弱点 → 5种弱点解锁质性揭露 → 普攻或战技后再施放一次免战技点战技 → 额外战技不能触发自身。终结技瞬时补齐全属性弱点；行迹根据智识人数改变自身/全队收益，再以弱点数换防御无视。

Each hit preferentially implants a missing Weakness. Five types unlock Qualitative Disclosure, allowing a Basic ATK or Skill to trigger one free extra Skill that cannot trigger itself. Ultimate briefly supplies every Weakness. Traces branch on Erudition team count and convert Weakness diversity into DEF ignore.

[角色页面](https://hsr.nanoka.cc/character/1405/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1405.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1405.json)

### 1404 · 万敌 / Mydei

生命损失百分比充能 → 100点进入血仇并行动提前 → 自动战技继续耗血 → 150点进入额外回合施放高倍率技能并消耗资源。终结技回血、充能并指定下一爆发主目标；核心爆发期间禁止充能，致命伤/行迹保护另有退出和次数规则。

HP loss builds charge; 100 enters Vendetta and advances action. Automatic HP-spending Skills continue the loop until 150 charge enables a burst extra turn. Ultimate heals, charges, and selects the next burst target. The burst cannot generate charge; fatal-hit handling and Trace protections have explicit exits and quotas.

[角色页面](https://hsr.nanoka.cc/character/1404/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1404.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1404.json)

### 1403 · 缇宝 / Tribbie

战技给全队抗性穿透 → 队友终结技按每人一次触发追加攻击 → 自身终结技重置各队友额度并开启结界 → 结界按命中目标数量集中附加伤害。行迹把群体命中转成能量、把队伍生命总和转为自身生命。限额是“每个角色”而不是笼统“每回合”。

Skill grants team RES PEN. Ally Ultimates trigger one follow-up per ally until Tribbie's Ultimate refreshes each quota and opens a field. The field concentrates Additional DMG according to how many enemies were hit. Traces turn multi-target hits into Energy and team HP into personal Max HP. The quota belongs to each ally, not a generic turn.

[角色页面](https://hsr.nanoka.cc/character/1403/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1403.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1403.json)

### 1401 · 大黑塔 / The Herta

我方多目标攻击给敌人解读并按击中数量充能 → 终结技重排敌方层数、给灵感并立即行动 → 强化战技读取解读提高倍率并重置主目标层数。解读42层、灵感4层、谜底99层是三个不同资源，离场转移避免换波损失，双智识行迹改变计数下限。

Team multi-target attacks apply Interpretation and generate Energy by target count. Ultimate redistributes stacks, grants Inspiration, and immediately acts. Enhanced Skill reads Interpretation for DMG then resets the primary target. Interpretation, Inspiration, and Answer have separate caps of 42, 4, and 99; transfer on departure preserves investment, and dual-Erudition Traces alter counting floors.

[角色页面](https://hsr.nanoka.cc/character/1401/) · [固定版本中文 JSON](https://static.nanoka.cc/hsr/4.5.54/zh/character/1401.json) · [固定版本英文 JSON](https://static.nanoka.cc/hsr/4.5.54/en/character/1401.json)

## 从近期套件提炼的写作规则

1. 先定义主循环，再分配技能。明确资源入口、状态阈值、可用技能变化、爆发消耗、退出回收；不能把彼此无关的十种增益堆成复杂。
2. 把计数单位写完整：一次攻击、每个被命中目标、每名队友、每次施加、角色回合区间，均不等价。连击不自动视作多次攻击。
3. 大倍率由特殊状态、有限次数、行动窗口或资源消耗承载。免费战技也必须说明行动消耗与战技点恢复，不能偷渡成免费无限追加攻击。
4. 额外行动、追加攻击、附加伤害、持续伤害各自独立归类。“视为战技伤害”和“视为追加攻击”可能同时存在，需要明示优先级。
5. 行迹负责开局启动、资源平滑、队伍结构、属性转化与短板补偿。星魂可以改变资源余量、保留率、适用对象、触发上限；不要每条都只提高伤害。
6. 离场、换目标、提前击杀、资源溢出、刷新与重复施加、无法战斗、同一结算的自触发都要有去向。明确“本效果不能触发自身”比写一串华丽名字更关键。
7. 翻译绑定确定的游戏术语与事件顺序。Additional DMG 不译成 Follow-Up ATK；固定恢复用 fixed Energy；最多次数用 up to / at most；持续刷新不冒充一次新施加。

## 衡简 / Tally：原创机制链

量子·虚无的进阶虚构角色。三枚有序签名解锁两种强化战技：保留尾签，为有限负面效果暂缓一次倒计时；或清空签名与余墨集中结算。

1. 契标绑定一个敌人，队友以不同攻击类别写入签序。
2. 重复类别转为余墨；三枚签名锁定记录并触发一次附加伤害。
3. 缓期分支保留尾签，选择三个合规负面效果，跳过各自下一次持续回合递减。
4. 催收分支清空资源，换取更高倍率与固定能量；终结技以空白签名开启下一轮。

### 原创部分与继承部分分开

- 继承写法：唯一标记（赛飞儿、不死途）、多类别/多单位输入（那刻夏、大黑塔、缇宝）、资源阈值与强化技能（远坂凛、刻律德菈）、独立消费分支（白厄）、严格禁止自触发（海瑟音）。这些是结构启发，不直接搬用上述角色的倍率或技能。
- 原创规则：“缓期”在一个具体负面效果的下一次持续回合递减事件上消耗。现有参考没有被当成这一规则的游戏先例。它不冻结行动条、不跳过正常持续伤害、不把伤害推迟到账。
- 一次施加只允许一次缓期；单纯刷新剩余回合不重新获得资格。同一效果被移除后再施加才是新的一次施加。角色无法战斗、效果被解除或目标离场均清除未结算缓期。
- 选择范围是有限持续回合、在目标回合边界递减的持续伤害或五类常规属性减益；控制、唯一标记、结界、独立倒计时、特殊解除条件均排除。终结技自身防御降低也明确排除，避免自行无限续期。

### 可核算的完整循环（无星魂）

1. 进入战斗：天赋自动选取契标目标；行迹放入一枚空白签名；若使用秘技，另得 2 余墨。此时还未满签。
2. 两名队友分别以战技、终结技攻击契标目标：队列为空白→战技→终结技。满额只触发一次 130% 攻击力的量子附加伤害；此后停止攻击记录。
3. 衡简选择缓期：消耗空白与战技签，保留终结技签，造成 160%/80% 扩散伤害，不消耗/恢复战技点，固有恢复 30 能量。选择最多三个合规减益并标记下一次递减；行迹的全队 5 能量回报单个自身回合区间一次。
4. 保留终结技签时，队友再用终结技攻击只得余墨；普攻与战技分别补上两枚新签。再次达到三枚后又锁定并触发一次附加伤害。
5. 衡简选择催收且持有 3 余墨：消耗全部，主目标倍率为 240% + 3 × 50% = 390%，相邻 120%，固有能量 30，另固定恢复 15；行动结束回到空队列。不会自己写入签序。
6. 终结技需 140 能量，补足到三枚空白并给 2 余墨；如果施放前已经满额，不凭空多触发一次满签伤害。它不直接赠送额外回合。

### 星魂改变机制的位置

- E1：契标附加抗性降低；缓期分支多保留一枚原有签名，因此消耗后仍小于三枚，不能无输入连续满签。
- E2：缓期延长 DoT 窗口时增加一次 50% 的额外结算；同一目标回合区间最多三次，不再修改持续时间。
- E3 / E5：明确的技能等级提升，仍由草稿技能独立等级处理；两种强化战技共同归属战技。
- E4：余墨上限从三变五，并让消耗至少三点余墨的催收回复一点战技点；没有假定所有普通攻击/战技都同样产耗战技点。
- E6：施放前对签序与余墨快照，攻击后结算一次附加伤害；无攻击事件、能量、削韧或自记录，避免闭环。

### 属性与等级

- 五星量子虚无；基础速度 105，能量上限 140。属性行迹一大条三行：速度 14、攻击力 18%、效果命中 10%，采用来源海瑟音同类的 5 / 3 / 2 节点预算。终结技防御降低为 100% 基础概率，效果命中确实有用途。
- 普攻默认 6 级；三个战技形态、终结技、天赋默认 10 级；秘技与专属效果 1 级。原创倍率提供 1 至正常上限的示例成长表，不宣称是官方数值表。
- 附加伤害触发次数和所有行迹/星魂固定数字不误标为成长：只有技能定义中明确标记为成长的倍率/属性强度随技能级别变化。
- 本样例是规则完整的文案设计，尚未运行战斗模拟或数值平衡验证。尤其需要测试刷新应用身份、不同目标回合计时与敌方状态免疫的交互。

## 产物与静态校验

- `regular_advanced.zh.json` / `regular_advanced.en.json`：可直接由 `engine.restoreProject` 导入；8 个技能区域条目、4 个行迹条目、6 个星魂、28 个可编辑积木、4 个自创词条。
- `manifest.json`：双语名称、摘要、4 步链条、原创规则声明与 14 条案例索引。
- 校验 `restoreProject`、`inspect`、所有参数与占位符、全部条目文本、成长颜色边界、普攻等级 6→1→6。每项通过。英文可见文本完整翻译，path/element/kind 等内部枚举保留中文规范值。
