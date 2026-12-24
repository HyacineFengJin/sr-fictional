# Littleica · 星轨工坊与星轨演算

[星轨工坊](https://littleica.com/)用中文 SRZ 或英文 SRE 编写角色，右侧同步生成技能介绍。[工坊仓库](https://littleica.com/#warehouse)保存角色定义。打开[编辑器](https://littleica.com/#ide)，检查并保存项目，即可在[星轨演算](https://littleica.com/battle)里为同一个角色建立多套配装、选择关卡、试跑和调整行动轴。

在同一浏览器、同一个网站下，两页会共享已保存的角色。作品和配装保存在浏览器本地。更换设备或清理网站数据前，请先导出备份。

[扩展指南](EXTENDING.md) 从一次追击讲到新命途、资源、伤害公式与 PNG 角色卡。[语言手册](lab/sre/README.md) 收录双语写法和标准库。

## 本机脚本与角色卡

点击工坊或演算顶部的「脚本包」，可选择原始 PNG 或 .srpack.json 文件。依赖项可以一起选择，核对列表后点击「保存并刷新」。两个页面共用当前网站的 IndexedDB，移除脚本时请先移除依赖它的角色。浏览器清除网站数据后需要重新导入。

IDE 的「导出」可生成项目角色卡。选择「导入项目」可重新打开 PNG 中的 SRZ / SRE 文件，检查并保存后用于演算。普通项目卡只含当前项目，外部依赖需要单独安装。分享时请发送原文件，转码会丢失脚本。PNG 采用 Character Card V2 的 chara 字段，项目在 data.extensions.littleica 内。

网站不会自动下载原生脚本包。导入和启动时都会验证原生包是否在当前发行版本的校验清单内。SRZ / SRE 项目继续使用工坊的语言检查。浏览器的角色库、遗器和模拟配置不参与打包。

## 在本地运行

安装 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
npm ci
npm run build
npm test
npm run pages:dev
```

打开终端打印的本地网址。工坊、演算和角色卡读取都在浏览器内运行。若只需要离线演算，可直接运行[命令行示例](EXTENDING.md#不开网页也能核对)。

## 项目结构

| 目录 | 内容 |
| --- | --- |
| [lab](lab) | 战斗引擎、角色、装备与关卡数据 |
| [lab/sre](lab/sre) | SRZ / SRE 解析器、标准库、示例与命令行 |
| [lab/web](lab/web) | 工坊和演算的界面与素材 |
| [webui/dist/studio](webui/dist/studio) | 本地脚本库、PNG 读写及启动代码 |
| [scripts](scripts) | 构建、发布检查和[部署](DEPLOYMENT.md) |
