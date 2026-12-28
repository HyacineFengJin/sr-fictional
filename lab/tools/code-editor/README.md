# 星轨工坊的代码编辑器

工坊使用 CodeMirror 6。日常运行直接读取 `web/code-editor.js` 与 `web/code-editor.css`，离线页无须安装 Node.js、字体或浏览器扩展。编辑器只读取当前页面传入的源码与内置目录，不向外部服务发送内容。

## 操作

| 操作 | 键盘或鼠标 |
| --- | --- |
| 呼出补全 | Ctrl + 空格。输入句点、名称前缀、具名参数或选项时也会自动出现 |
| 切换自动换行 | Alt + Z。窄屏默认换行。设置在本机保留，不修改文件 |
| 调整左右栏 | 拖动分隔线，双击恢复。分隔线聚焦时可用左右键调整，Home 恢复 |
| 查看当前参数 | Ctrl + Shift + 空格。按 Esc 关闭 |
| 选项与片段 | ↑ ↓ 选择，Enter 或 Tab 接受。Tab 与 Shift + Tab 切换占位符，Esc 结束 |
| 转到定义 | F12 或 Ctrl + 单击。悬停可看签名、别名、事件成员和定义文件 |
| 查找与替换 | Ctrl + F 查找，Ctrl + H 展开替换。查找框里 Enter 或 Shift + Enter 导航 |
| 批量替换 | 支持区分大小写、全字匹配与正则。替换框中 Enter 替换当前项，Ctrl + Enter 替换全部 |
| 跳转与诊断 | Ctrl + G 输入行号。Ctrl + Enter 检查项目，F8 与 Shift + F8 导航诊断 |
| 行操作 | Ctrl + / 切换行注释，Alt + ↑ ↓ 移动行。左侧箭头折叠代码块 |

macOS 的主修饰键为 Command。输入法或系统快捷键可能先处理组合键。狭窄窗口会收起补全列表旁的附加说明，悬停仍可查看签名。

新建空白文件后，在 `.srz` 输入“角色”或在 `.sre` 输入 “role”，按 Tab 插入可编译的起始角色，逐项修改名称、编号和普攻。进入角色体后输入“状态”“战技”“星魂”等可继续插入片段。补全接受中英文前缀，输出采用当前文件的语种。库中的自定义标识符按原名插入。

## 验证与构建

在演算目录的 `tools/code-editor` 内执行以下命令。测试默认使用本机的 `/usr/bin/chromium`，其他位置请先设置环境变量 `CHROME_PATH`。

```sh
npm ci
npm run build
npm test
node ../../build.mjs
npm run test:workshop
npm run test:libraries
```

此处的 build 仅更新 `../../web/code-editor.js`。依赖版本由 lockfile 锁定，输出文件头含打入包中的库及对应许可。CSS 可直接修改。主应用构建负责将两个文件放进工坊 HTML。

测试先用 Node.js 验证语言服务，再用真正的演算编译器编译两套角色模板和常用片段，最后在独立 Chromium 页面内验证组合输入、自动补全、跳转、折叠、诊断、搜索替换、撤销重做、滚动还原与窄屏布局。

## 接口

先加载 `sre/api.js`、`web/code-editor.js`，再调用 `srCodeEditor(textarea, options)`。传入 `.srPad` 内已设置内容和初始光标的 textarea。页面可继续读取其 `value`、`selectionStart` 和 `selectionEnd`。外部写入该元素后需派发 `input` 事件。

- `file` 是带后缀的文件名。`key` 用于区分同名文件，建议拼入项目唯一标识。
- `files` 可为“文件名到源码”的对象，或返回该对象的函数。工坊的 `DATA.roster`、`DATA.srLib` 和 `DATA.srNative` 分别提供角色目录、标准库与内置脚本。
- `onChange(source)`、`onCursor(line,col)`、`onJump(file,line,col)` 和 `onCheck()` 分别通知输入、光标、跨文件跳转和检查请求。行、列从 1 起算。
- 读取 `value`、`selection` 和 `el`。通过 `jump(line,col)` 移动光标，`insert(text,from,to,back)` 替换指定区间。区间为从 0 开始的 UTF-16 偏移，右端不包含在内，`back` 为插入后光标回退量。省略区间即替换当前选区。
- `diagnostic(message)` 接受编译器的 `文件.srz:行:列 · 消息`、含 file、line、col、message 的对象或数组。传 null 清除诊断。
- 其他操作有 `focus()`、`find(replace)`、`complete()`、`goToDefinition()`、`toggleComment()`、`undo()` 与 `redo()`。在移除页面节点前调用 `destroy()`。

## 边界

`language.mjs` 容忍尚未闭合的括号与字符串，索引当前作用域、事件参数、模块依赖和简单表达式的结果类型。内置函数、字段、事件和属性来自 `srAPI()`。脚本中复杂条件表达式的类型可能无法推断，最终可执行性由项目编译器判定。只能跳转到项目中可打开的源码。内置依赖未作为项目文件打开时，仍可看到签名和出处。

每个文件遵循编译器的 20 万字符与 3 万词法单元上限。单个标签页保留最近 16 份文档的光标、滚动位置、折叠和撤销历史。重开时仅在文件内容一致的情况下恢复。草稿持久化与保存由工坊负责。
