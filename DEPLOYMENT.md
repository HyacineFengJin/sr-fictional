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

## 同步到 GitHub

先在 `main` 分支执行 `git status` 核对改动。只做本地检查可以用 `npm run sync -- --check`。下面这条命令会提交并推送所有未被忽略的改动，包含新增和删除的文件。

```sh
npm run sync -- "更新说明"
```

脚本检查分支、远端地址、提交历史和构建结果。远端存在本地尚未包含的提交时会停止。GitHub 推送成功后，请在该提交的 Cloudflare Pages 检查通过后再核对[工坊](https://littleica.com/)和[演算](https://littleica.com/battle)。
