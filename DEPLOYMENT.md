# GitHub 与 Cloudflare Pages

项目使用普通 HTML/CSS/JavaScript，完整前端位于 `webui/dist`。本地 Python 服务与线上 Pages Functions 分别实现同一个 AI 接口。构建不联网抓取原站。

## 安装、构建和验证

需要 Python 3.10+、Node.js 22+。

```bash
npm ci
npm run build
npm test
npm run pages:check
```

构建使用仓库中的 `data/4.5.54` 中英数据快照，重建语料、图鉴、行迹统计和 AI 参考。`webui/dist` 也包含直接维护的源文件，不能删掉整个目录后再构建。静态文件会检查 Pages 的单文件 25 MiB 限制，字体许可证随文件保留。

## GitHub 自动部署

在 Cloudflare 的 Workers & Pages 中创建 Pages 项目，连接本仓库：

| 配置 | 值 |
|---|---|
| 项目名 | `sr-fictional` |
| 生产分支 | `main` |
| 框架 | None |
| 项目根目录 | 仓库根目录 |
| 构建命令 | `npm run build` |
| 构建输出目录 | `webui/dist` |
| Node 版本变量 | `NODE_VERSION=22` |
| Python 版本变量 | `PYTHON_VERSION=3.12` |

项目的 Functions 路由位于根目录 `functions/api/ai/[mode].js`；根目录 `wrangler.jsonc` 保存 Pages 名称、输出目录、兼容日期、请求取消信号和 API 域名配置。`webui/dist/_routes.json` 仅让 `/api/ai/*` 调用 Functions，普通网页和数据由静态托管提供。

首次连接需要 Cloudflare 已获准访问该 GitHub 仓库；如果尚未连接，由仓库所有者在 Cloudflare 页面完成 GitHub 授权。Git 集成建立后，推送 `main` 即可更新生产站点。

## AI 服务配置

线上请求仍为 `POST /api/ai/models` 和 `POST /api/ai/complete`。用户的 Key 仅保留在页面内存，通过本站代理发送到其填写的服务；不配置站长共享 Key、不持久化 Key、不回显上游错误正文。

`wrangler.jsonc` 的 `vars.AI_ALLOWED_HOSTS` 是允许访问的准确 HTTPS 域名，以逗号分隔。默认只有 `api.openai.com`。例如需要添加自用兼容服务时，将值改成 `api.openai.com,你的服务域名` 后提交部署。该设置不接受 URL、路径、端口、通配符、IP 或本机域名。名单非空时替代默认值。

网关只转发允许域名的 HTTPS 443 请求，不跟随重定向；保留 2 MB 请求/返回限制、参数白名单、取消/超时和 JSON 检查。浏览器同源检查不等于身份认证；此站使用访客自行提供的服务凭据，域名允许列表限制可转发目标。不要在 Cloudflare 环境变量中放供所有访客共用的模型 API Key。

Cloudflare 服务器无法访问访客的 `127.0.0.1`。此版本线上使用远端 HTTPS AI 服务；LM Studio 使用本地工坊：

```bash
python3 scripts/serve_webui.py --port 8765
```

打开 `http://127.0.0.1:8765/`。如果将来加入浏览器直连 LM Studio，需额外处理 CORS 和浏览器本地网络许可；当前未实现该模式。

## 草稿迁移

本地地址、Pages 生产域名和预览域名的浏览器存储互相独立。先从原页面「导出作品」保存 JSON，再在目标页面导入。推送和部署不会上传浏览器中的个人草稿。`output/`、凭据文件、依赖缓存和 `.wrangler/` 已加入 `.gitignore`。

## 手工部署已有 Pages 项目

如果已建立 Git 集成项目，仍可在有 Cloudflare CLI 登录的环境中手工发布：

```bash
npm run build
npm run pages:deploy
```

此命令不负责 GitHub 授权，不要先创建同名 Direct Upload 项目后再尝试切成 Git 集成；Cloudflare 不支持原地切换该创建类型。

官方依据：[Git 集成](https://developers.cloudflare.com/pages/get-started/git-integration/)、[Functions 路由](https://developers.cloudflare.com/pages/functions/routing/)、[Wrangler 配置](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)、[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)。
