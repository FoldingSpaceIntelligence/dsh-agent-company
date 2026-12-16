# Agent 公司 v1.8.0

把一个 DSH 公司变成一个可暂停、可交接、持续运行的并行团队：合伙人与三个常驻岗位各有独立会话，共用公司目录和台账。侧栏「公司运行」可查看、审批和暂停；详细组织与效率口径见 [DESIGN.md](DESIGN.md)。

## 目录与团队

- 公司根目录默认 `~/Documents/AgentCompanies/`，可用配置 `companiesRoot` 修改。每家公司独立目录，台账在 `.company/company.json`，统一上下文件为 `UNIFIED-CONTEXT.md`。
- 每家公司在 DSH 中注册一个工作区。合伙人统筹验收，营销获客、独立站与履约、产品与 App 是领域规划与验收岗；临时 subagent 是执行的手，不替代常驻成员。
- 新机空公司根启用 v1.8.0 本地 bundle 时，自动创建默认公司、注册工作区、创建四个互异会话，并显示「团队就绪核对 · 暂停中」。已有公司目录不会被覆盖或接管。
- 在独立于公司的安装会话中调用 `company_setup`：空根可不传参；已有根时传新 `name`；从可信快照导入传新 `name` 与绝对路径 `source`，验证摘要和白名单后创建新工作区与全新成员会话，保持暂停。已有暂停交接目录可传 `existingDir` 补齐；部分完成或丢回执可重试，不替换已有成员。
- 只有本人在面板核对目标、规则与成员并确认交接后，才开始运行。目标未确认时不启动业务。

## 运行与并行

- 合伙人及岗位会话每轮结束，在 `completed` / `max-tokens` 且没有待触发唤醒时自动用 DSH `schedule` 续跑（默认 15 分钟）。手动用 `company_alarm`，暂停会取消该公司的所有成员唤醒，继续则重新排程。
- 系统提示和每类唤醒都带【并行工作指令】：岗位只处理 `owner` 是自己的委托；合伙人拆单给唯一负责人；真实前置才写入 `dependsOn`；独立任务直接并行，受阻时只停依赖项；共享文件指定一人合并。
- 谁改变事实谁用 `company_update_commission` 带日期、来源和证据回传；紧急问题用 `company_ask` 登记，只有本人能在面板提交本次答复，`company_answer` 只读。
- `company_ask` 的 `humanAction:true` 表示需要本人动手；`company_stop_reminder` 只撤提醒，不授权。飞书私信投递配置不随插件迁移，新机默认只显示面板。

## 效率部与版本

- **运营效率**：近 30 天执行、决策、答复至首次证据回传的中位时长，另列在办回传齐全数、等待前置、受阻及待答。缺可靠时间戳显示“待测”。回传不等于已读或业务成功。
- **AI 基建完善度**：模型与 Token 路由、电脑 Harness、公司数据资产、真实业务反馈、IM 接入等权分级，仅以实测证据评分，显示覆盖与下限。建议顺序只看证据缺口与执行链顺序，不读取或重复经营命脉，不使用业务权重。
- **Agent 公司实际能力**：基模 × 工具 × 数据资产 × 反馈保真度 × 已验证迭代次数（证实或证伪且有非占位证据的去重条数）。四项自评为 0–5，缺评待评，真实零保留，结果不是百分制。能力指数与基建成熟度不混为一个指标。
- 详细量表、验证边界和优先级规则见 [DESIGN.md](DESIGN.md)；经营表格式见 [REVIEW.md](REVIEW.md)。成员用 `company_efficiency_update` 更新四项自评或登记脱敏实测；`company_iteration` 记录实验。
- 效率部只保留运营效率、AI 基建完善度和实际能力评分；经营命脉/业务复盘属于其他经营流程，不在效率部内展示或据此排序。
- 侧栏标题旁显示 `v1.8.0`，后台清单同报版本，不一致时提示重载。侧栏「公司运行」全天显示：展开「待审批 N」，折叠红点；回复后待回传的事项不算待审批。

## 手动检查与更新（v1.5.0）

- 「公司运行」标题栏有「检查更新」按钮。点击后插件读取公开的 DSH format-1 插件索引，比较当前安装版本与索引最新版。只有点击时才联网检查，不自动轮询，也不会自动安装。
- 有新版本且本插件以固定提交的 Git 方式安装（推荐从本仓库索引的「发现」页安装）时，按钮变成「更新到 vX.Y.Z」。点击后调用 DSH 自己的插件管理器 `updateBundle` 替换为索引固定提交的版本；兼容性检查、安装失败回滚由插件管理器负责。插件在更新中短暂重载，成功后页面自动刷新。
- 其他安装方式（例如 `link:`、npm 或本地 tarball）不能使用内置自动更新时，面板会说明原因，可改用 DSH 插件页或重新从索引安装。更新索引地址可用配置 `updateIndexUrl` 覆盖，超时用 `updateTimeoutMs`（毫秒，默认 12000）；更新结果写入 `~/.dsh/agent-company/update-status.json`（只含版本、时间和脱敏错误信息）。
- v1.5.1 是完整更新链路的实测版本：在 DSH 0.3.0-rc.1 上从 v1.5.0 的固定提交安装点击「检查更新」→「更新到 v1.5.1」并成功重载。v1.5.0 是首个公开发行版，两版代码路径相同。
- v1.5.2：仓库与发布索引正式迁到 **FoldingSpace Intelligence** 组织（`https://github.com/FoldingSpaceIntelligence/dsh-agent-company`），默认更新源也改为组织仓库。此前从旧个人仓库安装的 v1.5.1 的包名（`@mootingmozart/dsh-agent-company`）与 Git 来源均不同，不能直接站内升级到本版，需按 README 从组织仓库的索引重新安装一次（新包名 `@foldingspaceintelligence/dsh-agent-company`）；此后继续用面板按钮更新。
- v1.8.0：甘特图与时间线改为真正的矢量图形。甘特图按日期计算横轴，绘制排期实心条、未排期虚线记录、里程碑菱形、实际完成点和今日线；时间线沿纵向时间轴绘制事件节点与卡片，打开时定位到当前时间。任务节点仍可点击查看依赖与证据，并新增即时刷新入口。
- v1.7.0：公司地图、任务甘特图、时间线共用切换栏。实线显示排期，虚线显示记录。老板反馈由合伙人在值班复盘中回应，不代替拍板。已有唤醒复用，节奏不代表准点交付。标题仅保留一个版本更新按钮。
- v1.6.0：持续运营与项目计划。新增 company.plan 与 company_plan_update（总计划摘要、起止日期、里程碑、负责人、到期日、状态、复盘间隔）；公司运行页新增“总计划与甘特时间线”面板。合伙人默认每10分钟自动复盘，核对岗位回传、目标差距并继续分派下一步；委托完成不再让公司停工，缺资源用 company_ask。标题版本胶囊同时是更新按钮：点 ↻ 检查最新版，发现新版就变成 v旧→v新 ↓，一次点击下载并自动覆盖、重载；无需手动选版本。
- v1.5.5：新增 `scripts/release.mjs` 本地发布闭环（校验版本/测试→tag与 main 推送→追加并用 DSH 校验 index.json→推送索引）；README 增加旧版重复安装排查、重装/更新不丢公司数据的说明。
- v1.5.4：布局收紧。移除顶部重复的“刷新”（状态每 3 秒自动更新，操作后也会重载）；“检查更新/更新到 vX”控件移到标题版本号旁；版本与更新控件组成 `.ac-titlebar`；“导入公司”更名为“导入公司包”，移到顶部动作区最右。
- v1.5.3：收敛为仅 GitHub 双机同步；不提交社区目录、不再制作或上传压缩包。README 与发布流程已按「仓库 + index.json + 面板更新按钮」精简。已在 DSH 0.3.0-rc.1 上实测从组织版 v1.5.2 点按钮更新到 v1.5.3 并自动重载。

## 工具与接口

工具包括 `company_setup`、`company_open`、`company_status`、`company_context`、`company_add_position`、`company_bind_position`、`company_add_commission`、`company_update_commission`、`company_note`、`company_alarm`、`company_pause`、`company_resume`、`company_ask`、`company_answer`、`company_efficiency_update`、`company_iteration` 等。

- `GET /company/state`：公司列表、工作区、台账汇总、效率诊断及插件版本，仅 owner。
- `POST /company/prepare` `{name}`、`POST /company/action` `{dir, action}`：创建、暂停/继续、交接确认、补工作区和本人答复等，均仅 owner。
- `config.bootstrap: true` 只在公司根为空时自动初始化，不接管已有公司。缺少 `workspaceRegistry` / `sessionController` 会明确报告，不降级成假绑定。

## 已知边界与迁移

- 插件按 DSH 0.3.0-rc.1 开发，在隔离的 DSH 原生工作区模型与模拟会话服务中测试；尚未在目标机上实装验证。升级后需按 DSH 提示重载插件，确认标题版本、工作区和四个独立会话。
- 无 `schedule` 时自动续跑不可用，其余台账和面板功能可用；唤醒间隔下限 60 秒。用户中断的轮次不自动续跑。
- 导出包只含脱敏台账和精选文档。异机需带可信且版本匹配的插件，恢复默认暂停、旧权限不沿用；详见 [MIGRATION.md](MIGRATION.md)。不得在两台机同时运行同一公司。

## 内置 IM 对接（飞书优先，实时）

- `company_im_setup` 是公司插件的 IM 对接入口：`status` 检查飞书用户授权、机器人长连接与桥状态；`enable` 为当前会话开启实时触发；`disable` 暂停实时桥但保留授权与配置。
- 安装并登录 DSH 的飞书插件后，在 DSH 插件页完成**一次**飞书授权即可；插件会使用同一 `lark-cli`。用户授权缺少 IM scope 时，状态会列出缺口，重新授权会一并申请所需权限。机器人事件的权限/长连接在飞书应用端一次性配置。
- 实时桥通过 `lark-cli event consume im.message.receive_v1 --as bot` 接收 WebSocket 事件：同事私聊 deepseek-harness，或在已允许的内部群 @deepseek-harness，可即时通过 `sessionController.prompt` 唤醒目标会话；不依赖 30 分钟轮询。
- 配置在 `~/.dsh/agent-company/feishu-live.json`（权限 600，只存路由 ID，不存任何密钥/令牌）；日志与去重状态同目录。`allowedGroupChatIds` 只填明确允许的内部群；其他群消息默认忽略。外部/混合群不会自动回复。
- 保留的 30 分钟巡检是断线和未配置群消息的兜底；实时桥启用不代表所有群都覆盖。
