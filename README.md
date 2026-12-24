# Littleica · 星轨工坊

[首页](webui/dist/index.html)进入角色创作，点击角色卡片或顶部 IDE 即可编辑。工坊的[角色仓库](webui/dist/index.html#warehouse)管理定义。[星轨演算](webui/dist/battle.html)的实例仓库分别管理出战配装。同一来源下共用已保存的定义，不提供账号同步。请备份重要作品。

[扩展指南](EXTENDING.md) 从一次追击讲到新命途、资源、伤害公式与 PNG 角色卡。[语言手册](lab/sre/README.md) 收录双语写法和标准库。

## 本机脚本与角色卡

点击工坊或演算顶部的「脚本包」，可选择原始 PNG 或 .srpack.json 文件。依赖项可以一起选择，核对列表后点击「保存并刷新」。两个页面共用当前网站的 IndexedDB，移除脚本时请先移除依赖它的角色。浏览器清除网站数据后需要重新导入。

IDE 的「导出」可生成项目角色卡。选择「导入项目」可重新打开 PNG 中的 SRZ / SRE 文件，检查并保存后用于演算。普通项目卡只含当前项目，外部依赖需要单独安装。分享时请发送原文件，转码会丢失脚本。PNG 采用 Character Card V2 的 chara 字段，项目在 data.extensions.littleica 内。

网站不会自动下载原生脚本包。导入和启动时都会验证原生包是否在当前发行版本的校验清单内。SRZ / SRE 项目继续使用工坊的语言检查。浏览器的角色库、遗器和模拟配置不参与打包。

## 构建

使用 Node.js 22 及以上版本和 Python 3.10 及以上版本，在仓库根目录运行 `npm ci`、`npm run build`、`npm test`。开发时可运行 `node scripts/build_studio.mjs` 单独构建工坊与演算，使用 `python3 -m http.server 8765 --directory webui/dist` 后访问 http://localhost:8765 。发布流程见 [DEPLOYMENT.md](DEPLOYMENT.md)。

`lab/` 包含内置脚本、引擎、语言及界面，`webui/dist/studio/` 包含本地包管理和 PNG 读写。generated 目录由构建命令生成。发布只使用仓库内的来源。

## 早期版本开发记录

以下内容记录旧版积木编辑器的数据处理和测试流程。当前首页直接进入星轨工坊。

### 星构工坊 · Starforge

已加入 **星构工坊 WebUI**：可以拖入积木、调参数、即时预览，临时修改／新建句型，查询原文候选和专有名词，保存或导入完整作品。新增完整角色图鉴：按角色、命途、属性浏览 98 个来源角色／形态，拆分技能、行迹与星魂，复制模块或临时编辑。预览仅将随技能等级成长的参数标黄，专有名词带下划线并可打开整页释义浮窗。支持中英界面、四套复杂双语样例（含星神★阿哈），以及使用近期真实案例约束的 AI 翻译／润色。[WebUI 使用说明](webui/README.md)

```bash
python3 scripts/serve_webui.py --port 8765
```

打开 http://127.0.0.1:8765/ 。当前创作规则版本仍为 **0.2**，支持基本属性、行迹、星魂、技能元数据、忆灵、欢愉技及同名／同类型多个技能；尚未实现战斗模拟器。

## 发布与开发

- 正式网站：[littleica.com](https://littleica.com/)。更新后运行 `npm run sync -- "更新说明"`，自动构建、检查、提交并推送 GitHub，随后由 Cloudflare Pages 发布。只做本地检查可用 `npm run sync -- --check`。
- GitHub 公开源代码包含离线来源快照、前端、案例研究及测试。
- Cloudflare Pages 输出目录为 `webui/dist`，构建命令为 `npm run build`，生产分支为 `main`。完整配置见 [部署说明](DEPLOYMENT.md)。
- 本地需要 Python 3.10+；重建与部署检查另需 Node.js 22+。`npm ci` 安装锁定的 Cloudflare 构建工具；`npm run build` 完全离线重建；`npm test` 运行全部测试；`npm run pages:check` 检查 Pages Functions 打包。
- 线上 AI 通过 Pages Functions 转发用户自行填写的 Key，默认允许 OpenAI。其他 HTTPS 服务域名可在 `wrangler.jsonc` 的 `AI_ALLOWED_HOSTS` 中配置。本机 LM Studio 使用本地 Python 工坊。
- 个人作品保存在浏览器，本站不提供账号同步。跨本地／线上版迁移作品请导出 JSON 后导入。

四套进阶样例提供 167 个自定义积木，见 [设计研究](rules/design-studies/README.md)。新增「星神★阿哈」包含虚照时刻、特殊能量戏兴、三位队友专属效果与 0／2／6 魂回环规则，可从顶部「样例」直接载入。AI 参考库含 108 套真实来源形态、1,745 段双语模块；默认选 5 套完整近期角色，记忆／欢愉同命途权重 ×12，虚构样例不进入真实案例池。

建议先看 [原站专有名词清单](data/4.5.54/site_terms.md)、[角色模块索引](data/4.5.54/character_modules.md)、[角色创作规则](rules/character.md)。

| 完整模块导入结果 | 数量 |
| --- | ---: |
| 独立技能条目，含场外攻击和强化版本 | 790 |
| 其中忆灵技／忆灵天赋／欢愉技 | 30 / 23 / 10 |
| 无描述但有元数据的技能 | 21 |
| 行迹节点／行迹等级记录 | 1,970 / 5,578 |
| 星魂条目，含独立强化版本 | 648 |
| 忆灵／独立强化版本 | 8 / 10 |
| 原站明确释义的专有名词 | 43 个名称 / 44 条作用域记录 |
| 研究用名称索引（包含技能、人物等） | 2,111 |

WebUI 仅把原站明确释义的词作为来源术语，并保留原文下划线的具体位置。`terms.json` / `terms.md` 是更广的研究名称索引，含 195 个命名候选与技能、行迹、星魂、忆灵及角色名，不等同于原站专有名词名单。

## 本次抓取

来源：[nanoka 角色列表](https://hsr.nanoka.cc/character/)。抓取日期：2026-09-15，站点数据版本：`4.5.54`。

| 项目 | 结果 |
| --- | ---: |
| 当前抓取范围 | 来源索引全部角色／形态 |
| 索引条目 | 98 |
| 成功 / 失败 | 98 / 0 |
| 机制描述 | 1,745 |
| 句子出现次数 | 3,022 |
| 去重句型候选 | 2,019 |
| 术语释义记录（旧抽取器） | 43 |
| 描述中未解析的参数 | 0 |

初始任务只抓取 1201–1503、8001–8009，共 65 个存在的 ID；本次为全角色图鉴扩展到同版本索引的全部 98 个 ID，包含主角形态和预览资料。站点版本不等于正式服版本，列表不是已实装人物清单。

普通 HTML 的可见正文基本为空，但 Svelte 页面嵌入了 `data-sveltekit-fetched` JSON，可以读出角色索引和数据版本。随后请求同版本中文 JSON：

```text
https://static.nanoka.cc/hsr/4.5.54/zh/character/1201.json
```

默认 Python 请求标识在本次环境曾收到 403；使用明确的 `SR-Fictional-research/0.1` 标识后成功。脚本最多两路并发、每次新下载前暂停 0.6 秒，只重试临时网络错误、限流或服务器错误，不重试 403。已经下载的同版本文件会复用。

## 直接看结果

- `data/4.5.54/site_terms.md` / `site_terms.json`：原站专有名词与明确释义。
- `data/4.5.54/terms.md` / `terms.json`：广义研究名称索引、作用域、定义、提及与歧义。
- `data/4.5.54/character_modules.md` / `character_modules.json`：完整角色结构及浏览入口。
- `data/4.5.54/modules/1501.md`：火花，含欢愉技参演编号及同名普攻分支。
- `data/4.5.54/modules/8007.md`：记忆主，含忆灵技能与第四个额外能力。
- `data/4.5.54/text/1201.md`：青雀的可读技能、星魂和行迹文本。
- `data/4.5.54/text/1409.md`：风堇，包含忆灵相关文本。
- `data/4.5.54/raw/`：98 份原始中文 JSON，保留全部字段和等级参数。
- `data/4.5.54/units.json` / `units.jsonl`：结构化机制语料，有角色 ID、类别、来源 URL、原始 JSON 路径、模板、参数和等级。
- `data/4.5.54/block_candidates.json`：2,019 个待审核句型候选，每个都能追溯到原句。
- `data/4.5.54/glossary.json`：旧版术语抽取结果，保留兼容；新词库使用 `terms.json`。
- `data/4.5.54/manifest.json`：抓取清单、跳过编号、源地址、文件 SHA-256。
- `data/4.5.54/report.json`：提取统计及参数问题清单。
- `rules/blocks.json`：伤害、欢愉伤害、治疗、护盾、增益、回能六类效果模块。
- `rules/character.schema.json` / `rules/character.md`：创作文件的结构与跨模块规则。
- `rules/source-fields.md`：原始能量／战技点／削韧／参演编号的证据与解释。
- `rules/design.md`：如何把句型继续拆成真正的机制规则。
- `examples/xingzhu.json` → `output/character.md`：虚构角色「星烛」的结构化输入与生成文本。
- `examples/memory_demo.json` → `output/memory/character.md`：记忆系统与同名多忆灵技样例。
- `examples/elation_demo.json` → `output/elation/character.md`：欢愉技与非标准战技点收支样例。

可读来源文本使用技能等级 1，JSON 保留其他等级。纯属性行迹和空描述技能未计入 1,745 条机制文本，却已完整纳入新版角色模块。整套强化版本与战中技能形态分别表达；基础版和强化版不会自动叠加。

资源数值按技能条目记录，不能从「普攻／战技」推断恢复或消耗。来源层保留缺失、null、0、-1；创作层用非负值或 null 明确声明。削韧保留原三槽与站点显示值（原值÷3），参演编号取 `elation_priority_value`。

## 运行

只需要 Python 3.10+，无需安装第三方包。在项目目录执行：

```bash
# 重新发现网站版本并抓取全索引；同版本支持断点续抓
python scripts/crawl.py --all-characters

# 离线重建语料、完整角色与词库；新抓取发现新版本时替换参数
python scripts/build_all.py --version 4.5.54

# 修改 JSON 中的角色名、数值与模块，再生成文案
python scripts/compose.py examples/xingzhu.json
python scripts/compose.py examples/memory_demo.json --out output/memory
python scripts/compose.py examples/elation_demo.json --out output/elation

# 测试参数还原、真实语料来源完整性和规则拒绝行为
python -m unittest discover -s tests -v
```

Python 侧具备 50 项测试；另有 WebUI 编辑器与图鉴测试，见 WebUI 说明。Python 测试覆盖源字段完整性、空描述分支、术语归属与歧义、技能拥有者、参演编号、战技点例外、等级共享、行迹前置引用与效果编译等。新语义未定义时仍需补充模块；程序不验证配队平衡、能量循环或完整事件递归。

## 接 LM Studio

WebUI 顶部「AI 文案」已提供当前角色翻译与润色；下面是早期 Python 命令行原型。

推荐把程序保存的模块库作为事实来源：检索相关模块 → 模型提出结构化草稿 → 程序校验并生成原文 → 模型润色 → 人工确认。不要依赖模型在聊天历史中记住整个库。

原型已准备本地技能润色接口与 JSON Schema；目前验证了离线请求生成和结果检查，没有连接你的 LM Studio，也没有调用或下载模型。模型读取完整角色上下文，但只返回技能 `id/text`；属性、术语、技能元数据、行迹与星魂保持为程序保存的结构数据。

```bash
# 离线生成请求文件，不访问模型
python scripts/lmstudio.py examples/xingzhu.json

# 在 LM Studio 中加载模型并从 Developer 页面启动本地服务之后：
python scripts/lmstudio.py examples/xingzhu.json --model '实际加载的模型ID' --send
```

接口地址固定为同一台机器的 `http://127.0.0.1:1234/v1/chat/completions`。如本地服务启用了认证，可通过环境变量 `LM_STUDIO_API_KEY` 提供令牌。模型输出保存到 `output/lmstudio-draft.json`，不会覆盖程序生成的版本。

本地检查能发现技能 ID 增删、数值变动和部分机制词变动，不能证明完整语义等价。即使通过检查，也保留 `needs_human_review` 状态。JSON 格式正确同样不意味着机制正确。

LM Studio 官方说明：[Chat Completions](https://lmstudio.ai/docs/developer/openai-compat/chat-completions)、[Structured Output](https://lmstudio.ai/docs/developer/openai-compat/structured-output)。结构化输出效果需要结合实际加载模型测试。

本项目保留了站点抓取时的 `robots.txt` 内容信号记录；本实验不包含模型训练或微调流程。
