# 写一个可以进演算的角色

请从 [0.7 创作手册](lab/sre/创作手册.md) 了解派生角色、技能介绍、引用跳转、检查与共享。[项目格式与命令行](lab/sre/项目文件.md) 说明如何把完整作品交给另一位作者或工具。

[进阶战斗规则](lab/sre/战斗规则.md) 介绍如何直接在角色源码中添加追击、按联动身份寻找队友、编写可复用的战斗函数。完整示例可从 [角色目录](lab/sre/roster) 选取。

想让多名角色、光锥和套装共用同一条规则，可按[潮汐示例](lab/sre/模块与装备.md)分成独立项目。用[装备声明](lab/sre/装备声明.md)登记白值、叠影及套装，触发条件放在库中的具名系统里。

## 从一次追击开始

在 [星轨工坊](https://littleica.com/) 打开 IDE，在左侧项目列表选「回响 · 自定义命途」。这个示例可以直接修改和保存。同一编号会更新已有定义，想保留原角色请先改角色编号。

| 想改的内容 | 在哪里写 | 在行动轴检查什么 |
| --- | --- | --- |
| 一名角色自己的资源 | [观测员.srz](lab/sre/examples/观测员.srz) 里的「共鸣」 | 普攻加层，每名角色分别计数 |
| 全队共享的进度 | [回响.srz](lab/sre/examples/回响.srz) 里的「余音」 | 我方一次攻击命中多个目标，计数仍只增加一次 |
| 自己会行动的命途 | 回响文件中的「合奏」 | 速度 125 时每 80 AV 行动一次 |
| 结算后引发追击 | 观测员监听「回响时刻」 | 收到消耗层数，先回能，再排队追加攻击 |
| 原角色增加新机制 | [奇缘.srz](lab/sre/examples/奇缘.srz) | 检查原有技能是否仍能触发，叠层溢出是否符合预期 |

试着把「合奏」速度从 125 调到 100。保存后选择「去演算」，将观测员单人编队，选三目标训练。若没有行动提前或延后，首次合奏从 80 AV 变为 100 AV。只改速度，先看时间再看总伤害。

## 怎样决定把规则写在哪

一个文件定义一个角色、一种命途或一个库。引用写顶层名称，例如 `引用 回响`。同一命途的共享状态放在命途文件。跨角色机制可以由命途发出带参数的信号，角色各自决定如何响应。把共享同一自定义命途的角色和命途放在一个项目里。多个项目不能重复注册同名命途。

下面的片段来自回响示例的计数逻辑。没有该命途角色出战时，命途不会启用。攻击结束事件只处理至少有一个目标的我方攻击。

```text
命途 回响 {
  资源 余音 上限 12
  信号 回响时刻(消耗层数: 数值)
  当 攻击结束(本次) {
    若 包含(我方全体, 本次.单位) 且 数量(本次.目标集) > 0 {
      余音 += 1
    }
  }
  行动条 "合奏" 速度 125 {
    令 本次 = 余音
    若 本次 == 0 { 结束 }
    余音 = 0
    发出 回响时刻(本次)
  }
}
```

| 何时计数 | 选择的写法 | 常见误差 |
| --- | --- | --- |
| 支付战技点、回能 | 放在攻击体和遍历之外，按结算顺序各调用一次 | 写进遍历会随目标数倍增 |
| 一次攻击 | 在一个攻击体中组合多段，监听「攻击结束」 | 同一次施放中可以包含多个独立攻击 |
| 每段伤害 | 监听「造成伤害」，按单位、目标和类型筛选 | 附加伤害也可能进入回调，避免自己的伤害再次触发自己 |
| 追加攻击造成普攻伤害 | 排队和攻击的类别用「追加攻击」，每段指定 `伤害类型: "普攻"` | 这不会凭空施放一次普攻 |
| 普通和固定回能 | 调用「回能」或标准库「固定回能」 | 后者跳过能量恢复效率 |
| 精确复现一次抽样 | 使用演算提供的随机接口和相同 Seed | 增加一次随机调用会改变后续抽样 |

[完整语法和标准库说明](lab/sre/README.md)包含成长、继承、行迹、星魂、信号、目标和事件。Ctrl + Space 在编辑器里查可用接口。右侧介绍由定义生成，以行动轴的实际事件为准。

## 不开网页也能核对

在项目根目录执行以下命令。包内标准库默认可用。示例在本版得到 22 步、250 AV、132880 总伤害。最后一条命令重放并校验结果。

```sh
node lab/sre/cli.mjs check lab/sre/examples/回响.srz lab/sre/examples/观测员.srz
node lab/sre/cli.mjs run lab/sre/examples/回响.srz lab/sre/examples/观测员.srz --out echo.axis.json
node lab/sre/cli.mjs replay lab/sre/examples/回响.srz lab/sre/examples/观测员.srz --input echo.axis.json
```

开发时建议逐个改变目标数、星魂、行迹、触发上限、战技点和 Seed。比较第一次分歧处的资源、触发者、伤害归属和下一位行动者。行动轴只描述一次战斗，复现前需要加载相同角色和规则。

## 用 PNG 带走项目

IDE 点「导出」，选择 PNG 角色卡。自动检查通过后，当前项目的全部文件以 UTF-8 保存。别的浏览器可以从「导入项目」选择原图，先查看草稿，确认后保存。自定义封面可以选 PNG、JPEG 或 WebP。请通过文件传输原图，图片平台重编码会丢失元数据。

格式沿用 [Character Card V2](https://github.com/malfoyslastname/character-card-spec-v2/blob/main/spec_v2.md) 的扩展字段和 [SillyTavern 的 PNG 封装方式](https://github.com/SillyTavern/SillyTavern/blob/release/src/character-card-parser.js)。PNG 的 tEXt 块关键字为 chara，内容为 UTF-8 JSON 的 Base64。读取时也识别 ccv3。只读取 `data.extensions.littleica`，忽略聊天提示和其他应用字段。实际读写见 [card.js](webui/dist/studio/card.js)。

项目扩展对象采用 `{"format":"littleica.project/1","files":{"角色.srz":"源码","命途.srz":"源码"}}`。依赖外部共享模块时另有可选的 `shared` 文件分组，详见[项目文件](lab/sre/项目文件.md)。每个文件最多 20 万字符，每张项目卡 1 至 78 个文件，PNG 不超过 16 MB。项目卡只带相关源码，不包含本机仓库、队伍、遗器实例或历史行动轴。继承外部实现时接收方仍需相同依赖。需要一起分享多个已安装原生包，可在「脚本包」选择「导出全部为一张 PNG」。

## 开发新的伤害公式

SRZ / SRE 的「伤害类型」控制标签。作者可直接用「自定义伤害」提供新的形式、基础值、倍率和增益因子。完整中英文对照及结算边界见[星蚀示例](lab/sre/formulas/README.md)。

[共享规则](lab/sre/共享规则.md) 讲解如何在 `library` 中创建新命途、共享资源和独立时钟。需要按生命值设计一种伤害时，可以在角色或库的 `battle` 块里登记公式。

~~~text
system "sample/life" {
  paths: ["试作"],
  init: fn(b) {
    b.registerDamage("示例生命伤害", fn(b, hit) {
      return {base: hit.s.hp, bonus: 1}
    }, "直伤")
  }
}
~~~

让「试作」命途的角色在攻击里调用 `b.deal(u, b.main(), 0.5, {type: "示例生命伤害", label: "演示", breakPower: 10})`。引擎会继续处理技能倍率、防御、抗性、易伤、韧性和暴击。`hit.u` 是出伤归属者，`hit.src` 是面板来源。

在 IDE 选「折光 · 溢出削韧与伤害转换」可以从完整项目开始。以下命令也能在 `lab` 目录独立执行。

~~~sh
node sre/cli.mjs run sre/resonance --input sre/resonance/单次折光.json --out lens.axis.json
node sre/cli.mjs replay sre/resonance --input lens.axis.json
node sre/cli.mjs api sre/resonance --json
~~~

## 维护原生脚本包

这层可以执行 JavaScript。普通创作者直接使用项目卡即可。原生包由站点维护者审核，默认不接收任意 JS 文件。可以在自己的仓库副本中开发和发布。一个 .srpack.json 可以是单个包或包数组，原生 PNG 的扩展字段使用同一结构。

| 字段 | 内容 |
| --- | --- |
| format、id、title、info | 固定格式 littleica.pack/1、唯一包编号、名称、说明 |
| requires | 依赖包编号到显示名称的对象，无依赖写空对象。按依赖顺序装载，拒绝缺项和循环 |
| files | 文件名到源码的对象。Effects 和 Enemies 目录下的 JS 会加入演算，其余只替换客户端已登记的文件。同名文件后载入者覆盖前者 |
| libraries | 可选的 SRE / SRZ 共享规则库。文件名映射到源码，安装在角色之前，按名称校验冲突 |
| gear | 可选的套装编号到名称和说明的映射，每项含 name 和 text，供工坊查询 |
| scripts | 文件名到角色源码的对象。原生角色使用编号加 .sre 或 .srz。旧版可信 .js 扩展仍在独立作用域内执行 |
| content | 与 [Content](lab/Content) 相同的配置数组。先注册光锥等基础数据，再注册角色和关卡 |
| cards | 每项含 role、book、layer 和可选的 art。分别对应 [角色参数](lab/sre/host.mjs)、介绍、可编辑源码及 data URL 头像。与演算共用编号 |

先在仓库根目录运行 `node scripts/pack_review.mjs 包.srpack.json` 查依赖和摘要。逐个审阅源码、资源和依赖，确认后仅在自己的版本执行 `node scripts/pack_review.mjs --trust-reviewed 包.srpack.json`。运行 `npm run build`、`npm test` 并在本机站点测试导入、刷新、缺依赖、卸载和相同 Seed 重放。摘要只校验文件与审核版本是否一致。代码变更后需要重新审核。不要把实际包放进静态目录。

[客户端组装](scripts/build_studio.mjs)决定可替换的模块，[加载器](webui/dist/studio/runtime.js)合并数据，[脚本库](webui/dist/studio/packs.js)校验后存入 IndexedDB。工坊和演算共用同一来源下的存储。普通项目、角色实例和原生包各自保存。
