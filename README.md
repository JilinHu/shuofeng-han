# 大汉 · 从军行

[在线游戏](https://jilinhu.github.io/shuofeng-han/) · [游戏说明与快捷键](src/README.md) · [游戏源码](src/)

扮演霍去病，率军从长安出征。点击「在线游戏」即可开始。下载本仓库后，直接打开根目录的 index.html 也能离线游玩。

## 换电脑继续开发

游戏源码与网站共用本仓库。首次在新电脑上开发，安装 Git 和 Node.js（已验证 Node.js 24），然后运行以下命令。

~~~sh
git clone https://github.com/JilinHu/shuofeng-han.git
cd shuofeng-han/src
npm ci
npm run build
~~~

用 Codex 打开整个 shuofeng-han 文件夹。已下载过的电脑在开始工作前运行 git pull --ff-only。Windows PowerShell 如果无法运行 npm，请用 npm.cmd。请在 src 中修改源码，构建时会重写根目录的 index.html。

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

在 src 目录执行 npm run build，检查根目录的 index.html。测试通过后，把源码改动和根目录的 index.html 一起提交并推送到 main。GitHub Pages 从该分支根目录发布游戏。请保留 .nojekyll，勿提交个人存档、令牌或本地配置。
