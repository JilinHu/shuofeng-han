# 《大汉 · 从军行》开发与发布

修改游戏时，默认把完成并验证过的改动同步到 [GitHub 主仓库](https://github.com/JilinHu/shuofeng-han)，更新[在线游戏](https://jilinhu.github.io/shuofeng-han/)。如果本次明确要求只做本地修改、先预览或暂不发布，按本次要求执行。仅讨论方案时不发布。

1. 开工前检查工作区、远端和分支。先获取 `origin/main` 的最新提交，避免覆盖其他电脑上的改动。干净的本地 `main` 可用 `git pull --ff-only origin main` 更新。保留未提交的工作，不强制推送。
2. 修改 `src/` 中的源码。在 `src/` 中按需用 `npm ci` 安装依赖，运行相关测试和 `npm run build`。交互或画面有变化时，检查实际游戏。测试版用 `node build.cjs test` 生成，不能替代正式版。
3. 检查本次差异。将相关源码、测试和构建生成的根目录 `index.html` 一起提交，推送到 `JilinHu/shuofeng-han` 的 `main`。保留 `.nojekyll`。排除个人存档、凭据、调试文件和无关改动。
4. GitHub Pages 从 `main` 根目录发布。核对远端提交和对应的部署结果，检查原网址能否打开、内容是否与本次正式构建一致。遇到冲突或发布失败时保留工作，说明哪些步骤已完成及具体阻碍。
5. 交付时说明改动和验证结果，附上在线游戏与提交链接。换电脑后继续使用同一个仓库。
