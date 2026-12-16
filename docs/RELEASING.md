# 发布与更新流程

这份流程面向插件维护者。发布源就是仓库根目录；`index.json` 是两台设备读取的 DSH format-1 插件索引。**索引里的每个版本都固定到完整 Git 提交**，不要填分支名、标签或短 SHA。

## 发布下一版

1. 修改 `package.json` 的 `version`、`client.js` 顶部的 `clientVersion`、`docs/DETAIL.md` 标题与版本号、`docs/DESIGN.md` 版本标题（测试会核对它们一致）。
2. 在 `docs/DETAIL.md` 记下这个版本的可见变化。运行测试：

   ```sh
   node --test *.test.js
   ```

   或 `npm test`。全部通过后再继续。
3. 检查公开内容：不要提交密钥、真实公司台账、个人路径或内部群名。`release.test.js` 有一组基础守卫，但不能替代人工复核。
4. `git add` / `git commit` 后打标签并推送（版本号带 `v`）：

   ```sh
   git tag -a v1.6.0 -m "Agent Company v1.6.0"
   git push origin main --follow-tags
   ```

5. 取得该版本提交的完整 40 位 SHA：

   ```sh
   git rev-parse v1.6.0^{}
   ```

   用这个 SHA 在 `index.json` 的 `plugins[].versions` 里**新增**一条记录（不要删除旧版本，旧设备可能还在用），并把 `publishTimestamp` 填为发布时刻的 Unix 秒。可以先在本地用 DSH 的校验器验证：

   ```sh
   ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" -e "
     const fs=require('node:fs'),path=require('node:path');
     const p=require.resolve('@deepseek-ai/dsh-plugin-market-index',{paths:[process.env.DSH_INSTALL_DIR]});
     import(require('node:url').pathToFileURL(p)).then(m=>{const i=m.parseMarketIndex(JSON.parse(fs.readFileSync('index.json','utf8')),'https://cdn.jsdelivr.net/gh/FoldingSpaceIntelligence/dsh-agent-company@main/index.json'); console.log(i.title,i.plugins[0].versions.map(v=>v.version))})
   "
   ```

   然后提交并推送 `index.json`。这台机器上的插件「检查更新」默认读取 GitHub Contents API 的 `main/index.json`，推送后即可读到新版本；另一台设备也一样。社区「发现」若添加的是本仓库 Git 地址，也会读到 `index.json`。若给「发现」添加的是 jsDelivr `@main` 镜像，它的分支缓存最多可能滞后约 12 小时；可用 `https://purge.jsdelivr.net/gh/FoldingSpaceIntelligence/dsh-agent-company@main` 请求刷新，但不要依赖它即时生效。
6. 打一个 GitHub Release（例如 `v1.6.0`），说明本版变化，并附上 `dsh-agent-company-1.6.0.tgz` 与 `SHA256SUMS`。离线包用来手动安装或留档；**可站内更新的是索引安装的固定提交 Git 源**。
7. 用旧版（例如 v1.5.0 的固定提交安装）实测一次：点「检查更新」显示 `发现新版本 v1.6.0` → 点「更新到 v1.6.0」→ 页面刷新后标题显示 `v1.6.0`，并且 `pluginManager.listBundles()` 的版本与 `update` 字段仍然正确。把结果记到 Release 或 commit message。

## 检查清单

- [ ] `node --test *.test.js` 全部通过
- [ ] `package.json`、`client.js`、`docs/DETAIL.md` 版本一致
- [ ] `index.json` 新版本的 `source.commit` 是 40 位小写 SHA，`source.url` 是 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company`
- [ ] 已确认更新按钮的默认地址（GitHub Contents API）能立即返回刚推送的索引；如在 Discover 用镜像，镜像可能滞后已说明
- [ ] `engines.dsh` 覆盖目标 DSH 版本（没有用豁免绕过兼容检查）
- [ ] Release 包含说明与 tgz；校验和对得上
- [ ] 旧版本真实点击更新成功，版本号与面板刷新可见
- [ ] 没有把公司数据、密钥、本机路径或内部群名带进公开内容

## 社区收录

社区目录条目在 [awesome-dsh-plugin/awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 的 `data/plugins/FoldingSpaceIntelligence__dsh-agent-company.yml`。之后标题、描述或仓库地址不变时，不需要每次改条目；目录会跟着 GitHub 仓库更新。若仓库搬家或改名，要同步更新条目。

DSH 的社区「发现」/dsh-market 不依赖本仓库的索引：它们从各自社区目录读取本仓库。**本仓库的 `index.json` 才是站内更新按钮读取的源**，每次发新版都要更新它。
