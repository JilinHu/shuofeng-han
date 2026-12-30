# 大汉 · 从军行

[在线游戏](https://jilinhu.github.io/shuofeng-han/) · [私有源码](https://github.com/JilinHu/shuofeng-source) · [网页发行仓库](https://github.com/JilinHu/shuofeng-han)

打开 [outputs/Shuofeng.html](outputs/Shuofeng.html) 即可离线试玩。初始项目基于 6.5.2 版，玩法和按键见 [游戏说明](src/README.md)。

## 换电脑继续开发

在新电脑上登录有权限的 GitHub 账号，首次使用 `git clone https://github.com/JilinHu/shuofeng-source.git`。用 Codex 打开下载的 `shuofeng-source` 文件夹。已下载过的电脑在开始工作前运行 `git pull --ff-only`。结束时把更改提交到私有仓库并运行 `git push`，另一台电脑才能取得这些更改。

把整个项目放在新电脑上，使用 Codex 打开包含本文件、`src` 和 `outputs` 的目录。可直接告诉 Codex “请先阅读 README.md，再修改 src 中的代码，构建并测试新版游戏”。

本项目使用 Node.js 和 npm，已在 Node.js 24 上验证。第一次在新电脑构建，或依赖版本变化后，在项目根目录运行以下命令。首次安装依赖需要联网。

```sh
cd src
npm ci
npm run build
```

Windows PowerShell 如果无法运行 npm，请用 `npm.cmd`。后续只改游戏代码时，在 `src` 中执行 `npm run build`，再刷新游戏页面。构建会覆盖 `outputs/Shuofeng.html`，请把修改保存在源码中。

| 想改的内容 | 文件 |
| --- | --- |
| 键鼠操作、菜单、游戏主循环 | `src/game.js` |
| 提示和界面布局 | `src/hud.js`、`src/index.html` |
| 骑马、战斗、士兵行动 | `src/battle.js`、`src/army.js` |
| 军饷、招募、军府调兵 | `src/muster.js`、`src/realm.js`、`src/district.js` |
| 军图、城市和道路 | `src/atlas.js`、`src/geography.js`、`src/terrain.js` |
| 存档和旧版兼容 | `src/save.js` |

## 验证修改

在 `src` 中运行 `node muster-test.cjs` 和 `node relay-test.cjs` 检查军饷与调兵。安装 Chrome 后，运行 `node build.cjs test` 和 `node mounted-orders-ui-test.cjs` 检查军图、骑乘和士兵互动。测试版 `src/test.html` 仅用于调试。

## 转移游戏进度

原电脑打开原来游玩的页面，按 **L**，选择「导出当前进度」。把导出的存档文件单独传到另一台电脑，打开游戏，按 **L** 选择「导入存档文件」。如果另一台电脑上也有进度，先导出备份。浏览器的自动存档随浏览器和页面位置而变化，项目中没有包含个人存档。

## 发布更新

私有源码仓库和公开网页仓库分别维护。测试通过后，将构建出的 `outputs/Shuofeng.html` 复制为发行仓库根目录的 `index.html`，保留 `.nojekyll`，在发行仓库提交并推送至 `main`，GitHub Pages 会更新。请勿把整个项目、个人存档、令牌或本地配置放到公开仓库。
