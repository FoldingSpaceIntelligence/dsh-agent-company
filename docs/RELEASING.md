# 双机同步发版流程

这个仓库只服务两台电脑之间的同步，不发布 npm，不投稿社区目录，也不需要制作压缩包。同步只需要三样东西：**这个 GitHub 仓库、根目录 `index.json`、DSH 面板里的更新按钮**。

`index.json` 是 DSH format-1 插件索引。**每个版本都必须固定到 40 位 Git 提交**，不要填分支、标签或短 SHA；不要删除旧版本记录。

## 发布下一版

1. 改版本号：`package.json` 的 `version`、`client.js` 顶部的 `clientVersion`、`docs/DETAIL.md` 的当前版本标题/显示版本、`docs/DESIGN.md` 的版本标题。`release.test.js` 会核对它们一致。
2. 在 `docs/DETAIL.md` 记下本版变化。运行测试：

   ```sh
   node --test *.test.js
   ```

   全部通过后再继续。
3. 自查公开内容：不提交密钥、真实公司台账、本机个人路径或内部群名。
4. 提交并推送，再给源码提交打版本标签：

   ```sh
   git add -A && git commit -m "Agent Company v1.6.0"
   git tag -a v1.6.0 -m "Agent Company v1.6.0"
   git push origin main --follow-tags
   ```

5. 取这个版本源码提交的完整 SHA：

   ```sh
   git rev-parse v1.6.0^{}
   ```

   在 `index.json` 的 `plugins[0].versions` 里**新增**一条：`version: "1.6.0"`、`publishTimestamp`（Unix 秒）、`source: { type: "git", url: "https://github.com/FoldingSpaceIntelligence/dsh-agent-company", commit: "<上一步的 40 位 SHA>" }`、`engines: { dsh: "^0.3.0-rc.1" }`（按实际兼容范围填写）。
6. 用 DSH 0.3.0-rc.1 自带的解析器验证索引（应打印 `1.6.0` 等版本）：

   ```sh
   ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" -e "
     const fs=require('node:fs'),url=require('node:url');
     const p=require.resolve('@deepseek-ai/dsh-plugin-market-index',{paths:[process.env.DSH_INSTALL_DIR]});
     import(url.pathToFileURL(p)).then(m=>{const i=m.parseMarketIndex(JSON.parse(fs.readFileSync('index.json','utf8')),'https://github.com/FoldingSpaceIntelligence/dsh-agent-company'); console.log(i.plugins[0].versions.map(v=>v.version))})
   "
   ```

   提交并推送 `index.json`。更新按钮读取的是 GitHub Contents API 的 `main/index.json`；推送完成后等几秒即可读到新版本。**不需要打新的 Release，也不需要上传 tgz**（如果想让 GitHub Releases 页显示版本说明，可以只填文字、不附文件，但不是同步所必需）。
7. 在运行旧版的 DSH 里实测一次：打开「公司运行」→「检查更新」应显示 `发现新版本 v1.6.0` → 点「更新到 v1.6.0」→ DSH 自动重载和刷新页面 → 再次打开面板应显示新的版本号和「已是最新 v1.6.0」。若是小版本且改到了发版/更新代码，也把测试补到 `updater.test.js` / `updater-routes.test.js`。

## 检查清单

- [ ] `node --test *.test.js` 全部通过
- [ ] `package.json`、`client.js`、`docs/DETAIL.md`、`docs/DESIGN.md` 的版本一致
- [ ] `index.json` 新增了版本；`source.commit` 是 40 位小写 SHA，`source.url` 是 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company`
- [ ] `engines.dsh` 覆盖目标 DSH 版本（不使用版本豁免）
- [ ] 推送后 GitHub Contents API 能立即读到新索引
- [ ] 在 DSH 里点按钮真实更新成功，面板自动刷新为新版本
- [ ] 没有把公司数据、密钥、本机路径或内部群名写进公开仓库

## 切换安装方式的提示

更新按钮只对**固定提交的 Git 安装**有效。`link:`、npm、本地压缩包都不支持。

从旧个人仓库（旧包名 `@mootingmozart/dsh-agent-company`）或旧 `link:` 安装迁过来时，包名和/或 Git 来源已变，DSH 会拒绝直接更新。请在 DSH **插件** 页移除旧包，再从 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company` 索引重装一次组织版；公司数据不会被删除。

> 这个仓库不参与社区目录；`index.json` 是更新按钮唯一读取的版本清单。
