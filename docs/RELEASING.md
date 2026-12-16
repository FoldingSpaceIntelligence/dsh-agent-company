# 双机同步发版清单

这个仓库只服务两台电脑之间的同步；不发布 npm、不投稿社区目录、不制作压缩包。同步只需要：**这个 GitHub 仓库、根目录 `index.json`、DSH 面板里的更新按钮**。

`index.json` 是一个 DSH format-1 插件索引。每个版本都必须固定到一个 **40 位 Git 提交**，不是分支、标签或短 SHA；旧版本记录不要删除。

## 1. 改版本并提交源码

1. 改 `package.json` 的 `version`、`client.js` 顶部的 `clientVersion`、`docs/DETAIL.md` 的标题/当前版本显示、`docs/DESIGN.md` 的标题/当前版本显示；`release.test.js` 会检查它们一致。
2. 在 `docs/DETAIL.md` 写本版变化；不要提交密钥、本机个人路径、公司台账或内部群名。
3. 提交到 `main`，并确认工作区干净：

   ```sh
   git add -A && git commit -m "Agent Company vX.Y.Z"
   git status --short   # 必须为空
   ```

## 2. 本地校验、推源码并生成本地索引

在仓库根目录（没有系统 `node` 时，把 `node` 换成 `ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE"`）：

```sh
node scripts/release.mjs            # 只校验版本/索引并跑测试；不写入、不推送
node scripts/release.mjs --push     # 真正发布
```

`scripts/release.mjs` 会依次做：

1. 检查 `package.json`、`client.js`、`docs/DETAIL.md`、`docs/DESIGN.md`、README 的当前版本号一致；
2. 检查当前在 `main` 且工作区干净，`origin` 等于 `package.json` 的发布仓库；
3. 跑全部测试（失败即停，不改任何文件）；
4. 若 `vX.Y.Z` 标签不存在，在源码提交上创建并推送；随后把源码 `main` 推到 `origin`；
5. 把 `vX.Y.Z` 指向的完整提交写成 `index.json` 的新版本记录（含 `publishTimestamp` 和 `engines.dsh`）；
6. 使用 DSH 的 format-1 解析器校验（设置了 `DSH_INSTALL_DIR` 时）后，提交并推送索引更新。

> 也可以手动改 `index.json`，但 `source.commit` 必须是 `git rev-parse vX.Y.Z^{}` 的源码提交，而不是随后仅改索引的提交。优先用脚本，避免漏步。
> 不需要创建 GitHub Release 附件或上传 `.tgz`；GitHub Releases 仅可留作版本说明。

## 3. 本机也“拉下来”更新并验收

1. 打开本机 DSH 的「公司运行」→ **检查更新**，应显示 `发现新版本 vX.Y.Z`（推送后 GitHub Contents API 通常几秒内可见）。
2. 点 **更新到 vX.Y.Z**。DSH 会从 GitHub 拉取固定提交、替换插件并自动重载，无需重启 DSH，也无需手动执行 `git pull`。网络慢时 pnpm 可能对 GitHub 超时重试，耐心等待即可。
3. 重新打开「公司运行」：标题应是 `vX.Y.Z`，再次检查应显示 `已是最新 vX.Y.Z`。
4. 确认公司数据仍在（如本机的 `~/Documents/AgentCompanies/` 与公司面板列表正常）。插件重装/更新不会碰公司目录；但重要操作前仍建议备份。

## 检查清单

- [ ] `node --test *.test.js` 全部通过
- [ ] `package.json`、`client.js`、`docs/DETAIL.md`、`docs/DESIGN.md` 的当前版本一致
- [ ] `index.json` 新增版本；`source.commit` 是 tag 指向的 40 位源码提交
- [ ] `source.url` 是 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company`
- [ ] `engines.dsh` 覆盖目标 DSH 版本（不使用版本豁免）
- [ ] 推送后 GitHub Contents API 能读到新索引
- [ ] 在 DSH 里点按钮真实更新成功，面板显示新版本号与「已是最新」
- [ ] 公司数据仍存在，没有被更新/重装删除
- [ ] 没有把公司数据、密钥、本机路径或内部群名写进公开仓库

## 更新按钮与数据边界

- 更新按钮只对**固定提交的 Git 安装**有效；`link:`、npm、本地压缩包都不支持。
- 插件代码位于 DSH profile 的 `node_modules`；公司数据默认在 `~/Documents/AgentCompanies/`，两者物理分离。更新/重装插件不会删除公司数据。
- 如果在插件页看到两个「Agent 公司」：旧版（v1.4.x，短描述，没有「检查更新」）与新组织版（长描述，含手动更新）不要同时启用。关闭/移除旧包，只保留 `@foldingspaceintelligence/dsh-agent-company`，然后刷新或重开 DSH。
- 从旧个人仓库（旧包名 `@mootingmozart/dsh-agent-company`）或旧 `link:` 安装迁过来时，包名和/或 Git 来源变了，DSH 会拒绝直接按钮更新；请先从插件页移除旧包，再从本仓库索引重装一次。

> 这个仓库不参与社区目录；**`index.json` 是更新按钮唯一读取的版本清单**。
