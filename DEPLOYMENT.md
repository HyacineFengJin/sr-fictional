# 发布 Littleica

[GitHub 仓库](https://github.com/HyacineFengJin/sr-fictional) 的 `main` 分支连接 Cloudflare Pages。推送后，Pages 会自动构建并发布到 [littleica.com](https://littleica.com/)。

## 构建和检查

使用 Node.js 22 或更高版本，首次运行先执行 `npm ci`。

```sh
npm run build
npm test
npm run pages:check
npm run pages:dev
```

构建读取仓库内的角色数据、脚本和素材，生成工坊与演算两个入口。Pages 使用 `npm run build` 构建，只发布 `webui/dist`。站点使用静态文件，无需 API 服务或密钥。

`npm run pages:check` 核对发布目录、入口依赖和文件大小。新增静态资源时同步修改 [check_pages.mjs](scripts/check_pages.mjs)。导出的项目、行动轴和原生包请保存在仓库外。开发时从同一个本地网址访问两个页面，检查保存角色、切换演算、导入和移除脚本的流程。

## 独立更新

0.7 的应用与内容包使用接口版本 `4`。新接口支持独立模块、光锥和套装声明、装备图标索引。从旧版升级需要一起生成两份包。工坊及演算读取 `lab/sre/roster` 下的角色定义。修改语法、战斗接口或标准库后，请先检查两个入口，再分别更新。

首次执行 `npm run build`。此后 `npm run build:app` 仅更新应用包和入口，`npm run build:content` 仅更新内容包与头像。两条命令都会校验保留的另一半。线上 Pages 继续全量构建，两个包的版本号按各自的内容生成。可在页面根元素的 `data-app-version` 与 `data-content-version` 查看实际加载的版本。

- 应用包负责界面、演算引擎、脚本解析、数据装配和基础库 `Battle.sre`、`Combat.sre`、`战斗.srz`。
- 内容包负责 `lab/sre/roster/`、其余 SRE 规则库、技能数据、角色图、装备资料与战斗效果、敌人脚本、赛季和 `Content/` 中的关卡。角色和关卡仍有少量旧预设写在应用文件中。改动这些预设时需要构建应用。
- 新内容使用已有接口时可单独更新。引擎接口不兼容时，递增 `scripts/bundles.mjs` 的 `api` 并完整构建。页面拒绝混用接口不匹配的包。浏览器本地导入仍经过原有校验，并在内置内容之后加载。

## 同步到 GitHub

先在 `main` 分支执行 `git status` 核对改动。只做本地检查可以用 `npm run sync -- --check`。下面这条命令会提交并推送所有未被忽略的改动，包含新增和删除的文件。

```sh
npm run sync -- "更新说明"
```

脚本检查分支、远端地址、提交历史和构建结果。远端存在本地尚未包含的提交时会停止。GitHub 推送成功后，请在该提交的 Cloudflare Pages 检查通过后再核对[工坊](https://littleica.com/)和[演算](https://littleica.com/battle)。
