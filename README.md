# Agent 公司 · DeepSeek Harness 插件

在 DeepSeek Harness（DSH）里持续运行一家 AI 公司：**合伙人 + 三个常驻岗位各有独立会话**，共享一份公司台账，任务结束后可自动安排下一次唤醒；你在侧栏「公司运行」看进展、答问题、暂停交接。v1.5.0 起，面板内置**手动检查版本与一键更新**。

- 作者：[FoldingSpace Intelligence](https://github.com/FoldingSpaceIntelligence)
- 许可证：[MIT](LICENSE)
- 最低引擎：DSH `^0.3.0-rc.1`（在 DSH 0.3.0-rc.1 上开发与验证）
- 纯 JavaScript，无安装期脚本、无第三方依赖

> 这是一个**个人自用**的工具插件，公开仓库和社区收录首先是为了在两台设备间同步与更新，不代表官方背书。安装第三方插件前请自行审阅源码与权限。

## 安装

### 推荐：从插件索引安装（之后可用站内「检查更新」）

1. DSH Desktop → **插件** → 实验性插件 → 开启 **自定义插件索引**（Custom plugin indexes）。
2. 打开 **发现** → **添加索引源**，粘贴本仓库地址（推荐；DSH 会通过 Git 读取默认分支根目录的 `index.json`）：

   ```
   https://github.com/FoldingSpaceIntelligence/dsh-agent-company
   ```

   也可以填直接返回索引 JSON 的镜像地址（例如 `https://cdn.jsdelivr.net/gh/FoldingSpaceIntelligence/dsh-agent-company@main/index.json`）；jsDelivr 的 `@main` 分支缓存最多可能滞后约 12 小时，刚发新版时请优先用 Git 仓库地址。本机实测 `raw.githubusercontent.com` 不通。
3. 在「发现」里找到 **Agent 公司 / Agent Company** → **安装**。索引里的版本固定到一个完整 Git 提交（不是浮动的 main），装好后即可使用下方的站内更新。
4. 打开左侧「公司运行」，核对标题旁显示 `v1.5.2`。首次启用且公司根目录为空时，会创建一份**暂停中**的默认公司、一个 DSH 工作区及四个独立成员会话；目标与成员要由你本人在面板确认后才会开始运行。

也支持在 DSH 里从 **插件 → 添加插件** 输入 `github:FoldingSpaceIntelligence/dsh-agent-company#<40 位完整提交>`，或从 [Releases](https://github.com/FoldingSpaceIntelligence/dsh-agent-company/releases) 下载 `dsh-agent-company-1.5.2.tgz` 后添加本地文件。注意：`link:`、npm 或本地压缩包安装不是「固定提交的 Git 安装」，**不能**用插件内的更新按钮；需要时请改用上面的索引安装。

> 从旧的本地 `link:` 安装或此前的个人仓库版（旧包名 `@mootingmozart/dsh-agent-company`）切换时，请先在 DSH 插件页移除/替换旧包，再安装组织版 `@foldingspaceintelligence/dsh-agent-company`，不要两份同时启用。公司目录和台账不会被卸载插件删除。

### 第二台电脑的第一次安装

只需做一次：

1. 在 DSH 里按上一节打开「自定义插件索引」，添加同一个索引 URL，然后从「发现」安装 **Agent 公司**；
2. 在「公司运行」核对版本号和成员/工作区；
3. 以后要更新时，打开「公司运行」，点标题栏的 **检查更新**：发现新版本后按钮变为 **更新到 vX.Y.Z**，再点一次即可；插件会调用 DSH 插件管理器替换为索引中固定提交的版本，成功后页面自动刷新。已是最新时会显示 `已是最新 vX.Y.Z`。
4. 需要把已有公司交接过来时，按 [docs/MIGRATION.md](docs/MIGRATION.md) 导出脱敏公司包并在新机导入；**一家公司同一时间只在一台主机运行**。

## 手动检查与更新怎么工作

- 只有你点「检查更新」时才请求索引，不自动轮询、不后台自动更新。
- 它把 `package.json` 的当前版本与索引中该插件的最新 SemVer 版本比较。
- 有新版本且当前是固定提交的 Git 安装时，按钮变为「更新到 vX.Y.Z」；点击后调用 DSH 自己的 `pluginManager.updateBundle()`，目标是该版本的完整提交。DSH 负责引擎兼容检查、移除旧版、安装失败时恢复旧版本。
- 更新只替换插件代码；公司目录、台账和 `.state` 会话数据不会动。更新过程中插件短暂重载，页面会等待新版本生效后自动刷新。
- 如果安装方式不是可更新的 Git 安装（例如 `link:`、`registry`），按钮会显示原因，不修改 profile，也不会假装更新成功。
- 更新读取的索引地址可配置为别的 HTTPS 地址（见下）。索引文件格式为 [DSH plugin market index format 1](https://github.com/deepseek-ai/deepseek-harness/blob/main/docs/user/guide/plugin-market.zh.md)。

## 配置

在 DSH 的 profile 补丁 `cordis.patch.yml`（插件页的配置同样可写）中覆盖 `agent-company` 行：

```yaml
- id: agent-company
  config:
    bootstrap: true                         # 空公司根时初始化默认暂停公司
    companiesRoot: ~/Documents/AgentCompanies
    wakeMinutes: 15                         # 自动续跑间隔，最小 60 秒
    updateIndexUrl: https://api.github.com/repos/FoldingSpaceIntelligence/dsh-agent-company/contents/index.json?ref=main
    updateTimeoutMs: 12000                  # 检查更新的网络超时，1000–60000
```

- `bootstrap` 默认来自本包 `cordis.patch.yml` 的 `true`；只有公司根为空才会自动创建，已有公司不会被接管或覆盖。
- 更新状态只写入 `~/.dsh/agent-company/update-status.json`（权限 600，只含版本、阶段、时间及错误信息）。
- 默认的 `updateIndexUrl` 是 GitHub Contents API：它每次读取 `main` 的最新 `index.json`，不经过 jsDelivr 的分支缓存；也接受直接返回同一 JSON 的地址或无缓存的 GitHub Contents API 包装（base64 会自动解码）。如果访问 GitHub API 受限，可换成自己信任、能及时更新的同一 JSON 镜像地址。改地址不会跳过 DSH 的版本与来源检查。

## 它包含什么

- 合伙人（Partner）及营销获客、独立站与履约、产品与 App 三个常驻岗位；每家公司独立目录、台账在 `.company/company.json`，统一上下文为 `UNIFIED-CONTEXT.md`。
- 自动续跑（通过 DSH `schedule`，默认 15 分钟；暂停会取消所有成员唤醒）、按审批交接待办、`company_ask` 本人答复、委托依赖及证据回传、效率部与能力评分、公司包导入导出。
- 侧栏公司运行卡片与待审批提示；内置飞书消息接入（需要先用 DSH 飞书插件登录授权一次，并且内置机器人可用）。
- v1.5.0 新增：**检查更新 / 更新到 vX.Y.Z** 按钮、版本检查与索引读取、基于 DSH 插件管理器的一键更新、更新状态持久化。

更细的设计与边界见 [docs/DETAIL.md](docs/DETAIL.md)、[docs/DESIGN.md](docs/DESIGN.md)；跨公司交接见 [docs/MIGRATION.md](docs/MIGRATION.md)；经营复核表格式见 [docs/REVIEW.md](docs/REVIEW.md)。

## 数据、权限与隐私

- 公司数据默认只在 `~/Documents/AgentCompanies/` 的本机文件中；插件不向作者发送遥测或公司内容。
- 联网操作只有两类：① 你点击「检查更新」时读取公开索引；② 你主动开启飞书 IM 接入后，通过本机 lark-cli 连接飞书。无需飞书也可以只用面板。
- 公司面板接口要求 DSH 的 owner 权限；`company_ask` 的答复只能由你本人在面板提交，agent 工具只读核对，不能代答。
- 公司包导出会过滤常见凭据和敏感字段，但过滤不保证识别所有秘密；分享前请人工检查。导出包不包含登录、定时任务或原始会话。
- 安装或使用前请审阅源码；遇到问题在本仓库 [Issues](https://github.com/FoldingSpaceIntelligence/dsh-agent-company/issues) 提出。

## 开发与测试

需要 Node.js 22+（或者用 DSH 自带的 Electron 以 `ELECTRON_RUN_AS_NODE=1` 运行）：

```sh
node --test *.test.js
```

测试覆盖版本比较、索引读取、更新来源判断、更新结果归一化、更新状态持久化，以及原有的公司台账、迁移与界面逻辑。

发布下一版请看 [docs/RELEASING.md](docs/RELEASING.md)。

## English

**Agent Company** is a personal-use DSH bundle that runs a persistent multi-session AI company in your DeepSeek Harness workspace. This public repository doubles as a DSH format-1 plugin index for syncing two machines.

Install: enable **Custom plugin indexes** in DSH, add the Git repository URL `https://github.com/FoldingSpaceIntelligence/dsh-agent-company` under **Discover** (or a direct JSON mirror such as `https://cdn.jsdelivr.net/gh/FoldingSpaceIntelligence/dsh-agent-company@main/index.json`), then install **Agent Company**. After installation, open the **Company** panel in the sidebar and use **Check for updates** in the header. When a newer version is listed, the button becomes **Update to vX.Y.Z** and calls DSH's own plugin manager to install the version pinned in the index.

The in-plugin updater works for Git installations pinned to a full commit (the index install path). It does not silently update `link:` or npm installs; those installations see an explanation. No telemetry is sent. The optional Feishu bridge only connects after you sign in through DSH's Feishu plugin and turn it on yourself. MIT licensed. See [docs/RELEASING.md](docs/RELEASING.md) for the maintainer release checklist.
