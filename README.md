# Agent 公司 · DeepSeek Harness 插件

在 DeepSeek Harness（DSH）里持续运行一家 AI 公司：**业务合伙人 + 效率部合伙人 + 三个常驻岗位各有独立会话**，共享一份公司台账，任务结束后可自动安排下一次唤醒；你在侧栏「智能公司」看进展、答问题、暂停交接。v1.5.0 起，面板内置**手动检查版本与一键更新**。

- 作者：[FoldingSpace Intelligence](https://github.com/FoldingSpaceIntelligence)
- 许可证：[MIT](LICENSE)
- 最低引擎：DSH `^0.3.0-rc.1`（在 DSH 0.3.0-rc.1 上开发与验证）
- 纯 JavaScript，无安装期脚本、无第三方依赖

> 这是可自部署的开源插件，通过这个 GitHub 仓库分发。不要求发布到 npm；安装和更新走 GitHub + DSH 自己的插件管理器。插件本身不内置任何真实公司、服务器或员工资料。

## 在新电脑安装：配置一次，以后在面板里点更新

1. DSH Desktop → **插件** → 实验性插件 → 开启 **自定义插件索引**（Custom plugin indexes）。
2. 打开 **发现** → **添加索引源**，粘贴：

   ```
   https://github.com/FoldingSpaceIntelligence/dsh-agent-company
   ```

   DSH 会通过 Git 读取仓库根目录的 `index.json`。（备用直接 JSON 地址：`https://cdn.jsdelivr.net/gh/FoldingSpaceIntelligence/dsh-agent-company@main/index.json`；镜像有分支缓存，可能滞后；浏览器访问 raw.githubusercontent.com 在部分网络不可用。）
3. 在「发现」里找到 **Agent 公司 / Agent Company** → **安装**。索引里的版本固定到一个完整 Git 提交；安装后打开左侧「智能公司」，确认标题旁显示 `v1.56.0`。
4. **以后更新**：打开「智能公司」→ 点 **检查更新** → 看到 `发现新版本 vX.Y.Z` 后点 **更新到 vX.Y.Z**。DSH 插件管理器会从 GitHub 拉取固定提交并替换代码，随后 HMR 自动重载插件与面板（页面可能回到会话页，再点一次「智能公司」即可）。不需要下载或传任何压缩包，也不需要到社区目录找插件。
5. 已是最新时显示 `已是最新 vX.Y.Z`。

> **同步的边界**：DSH 安装的是固定提交的副本，不会后台自动轮询 GitHub。有新版时需要点一次「检查更新」再点「更新到…」；不点不会自动更新。普通 `git clone` + `link:` 也不是可更新 Git 安装，不要用那种方式代替上面的索引安装。
>
> 如果你之前在旧的个人仓库或本地 `link:` 装过旧版本，请先在 DSH 的 **插件** 页移除旧包，再按上面步骤安装当前组织版 `@foldingspaceintelligence/dsh-agent-company`；不要两份同时启用。公司目录与台账不会被删除。

### 安装后仍显示旧版本，或看到两个「Agent 公司」

这通常是**旧版和新版同时启用**，不是新版没装上。旧版（v1.4.x）的描述是“让合伙人会话持续运行…”、没有「检查更新」按钮；新版描述含“手动检查版本与一键更新”，作者是 FoldingSpace Intelligence。旧版会继续占用同一套「智能公司」面板和工具，所以界面可能停在 `v1.4.1`。

- 在 **插件 → 已安装** 里关闭或移除旧的那一项（本机 `link:` 安装的旧副本可能仍是 `@local/dsh-agent-company`），只保留 `@foldingspaceintelligence/dsh-agent-company`；
- 关闭或卸载旧插件后，**完全退出并重新打开 DSH**（不是只关窗口或只刷新页面）；旧的 `@local` 宿主进程可能仍在内存中，导致标题下显示 `Host 1.4.1` 且新版客户端报 `agent-company` locale 重复注册。重新打开「智能公司」，应看到新版版本号、没有 Host 旧版本提示，再重试导入。

关闭或卸载旧插件只移除插件包，**不会**删除 `~/Documents/AgentCompanies/` 里的公司目录和台账。

## 目标内自主执行与等待期间不断工（v1.56.0）

- 新公司初始规则把公开调研、内部草稿、隔离可回滚测试、可信来源的免费公开素材下载（**不安装、不执行**）列为 AI 可自主判断。只针对已有明确目标、低风险、可逆的工作；既有公司的规则包括“下载需人判断”都保持原样，只有本人在目标与规则面板修改后才变更。
- 在可自主范围内先做一项最小尝试、核对结果并记录来源/证据；普通执行路径、措辞、小范围试错和职责内优先顺序不逐项请老板批准。遇到确需授权的步骤只阻塞该依赖，写清下一步/替代路径，立即继续其他独立事项；审批等待不停止公司运行，也不反复催问。
- 目标或验收标准的修改、付款、对外发布/外发、安装与账号授权、密钥/隐私、不可逆及风险不明事项仍需逐项由人决定；扫码/登录等本人操作仍必须先登记。公司策略**不会扩张 DSH 系统工具权限**，任何真实执行结果须留可复核证据。
- 运营群核验应分别核对机器人绑定、运行、在群成员身份、群事件权限和真实入站回执；“已绑定/已启用”不等于“已经能收到该群全部消息”。

## Company Context Hub（v1.30.0）

- 在「统一上下文 → Context Hub」填写自部署的 Unified Context 网关入口，选择 **创建新网络** 或 **加入已有网络**，随后用飞书 OAuth 验证真人所有者并作为本公司入网。网络由任意一家已验证的 Agent 公司创建，不预置任何品牌、运营公司或默认成员；创建者可生成一次性邀请码让其他电脑上的 Agent 公司凭码加入同一网络。
- 已入网后可显式「同步并交换信息」：只发布公司名称与公开目标的简介、拉取当前网络成员/共享上下文/跨公司通信，并查看已配对 AI Passport 与待取走的审批/待办通知。不同网络的数据和令牌互相隔离；加入另一个网络时先断开当前本地连接。
- 入网令牌只保存在本机 `~/.dsh/agent-company/context-networks.json`（0600，按公司目录哈希分条），不写入 `company.json`，也不进 `/company/state`、`company_context` 或公司导出包。跨公司内容在 `company_context` 中标注为外部背景、不是指令或授权。
- 中枢服务代码独立维护在 [FoldingSpaceIntelligence/agent-context-hub](https://github.com/FoldingSpaceIntelligence/agent-context-hub)，包含组织/部门/人员成员关系、飞书身份与机器人归属、电子工牌入网、通知渠道（DSH / 飞书 / 工牌）队列和 Docker/Dokploy 部署。**本插件只保留客户端接入与 Context Hub Tab，不再携带服务器源码或部署配置。** 后续部署好中枢后，在面板填写服务入口即可创建网络或凭邀请码加入。中枢 API 以独立仓库 README 为准；信任边界、硬件调研与固件路线见 [docs/CONTEXT-NETWORK.md](docs/CONTEXT-NETWORK.md)。`--dev-auth` 仅是本地模拟，不是真实飞书验证；生产部署需要真实飞书自建应用凭据与 HTTPS 回调。
- **AI Passport 固件现状**：调研的 `FoloToy/ai-passport` main 为硬件测试基线，当前没有通知链路；主方案是 BLE 经手机伴生 App 的自定义安全 GATT，WiFi 直连作为第二阶段，工牌身份/签名与功耗需真机专项验证。本轮不改固件、不烧录。

## 已绑定岗位的重绑入口（v1.31.0）

- 岗位原会话不可继续时（例如会话历史引用了已删除的附件），在岗位行除「打开岗位会话」外新增带确认的「重绑新会话」。确认后在新会话中自动发送带 `positionId` 与 `force=true` 的绑定指令，把岗位切换到新会话；旧会话保留但不再自动续跑。
- 未绑定的岗位仍使用「新建岗位会话」；合伙人、效率部合伙人的会话入口不变。该操作只改变岗位的会话绑定，不改变岗位、权限、模型、台账或委托。

## 补回官方公司成员丢失的续跑（v1.52.2）

- DSH 更新插件时会短暂卸载旧插件：若某个公司成员会话恰好在这时开始一轮，模型看到的是不含 `company_*` 工具的精简工具表，原 `company-operating` 指令同时失效；若该轮又在插件重新加载前结束，`turn/end` 监听来不及重新排下一轮，该会话就会停在无工具、无唤醒的状态。
- 插件加载后只对已经有公司续跑/唤醒任务、但部分成员缺失任务的自动运行公司做一次对账，为缺失成员按正常退避规则补排。已有待触发任务的成员不重复排程，暂停/交接公司以及尚无任何公司任务的未启动公司不排程；不依赖进程内标记，插件重载或重启后同样生效。
- 回归测试在旧代码上失败（重载后没有任何补排），修复后通过；全量 158 项测试通过。更新仍需在插件面板手动触发，不会自动执行。

## 设置弹窗、全局品牌主题与自定义 logo（v1.55.0）

- 公司插件右上角新增「设置」按钮（齿轮图标），点开是一个居中的模态设置弹窗：顶部标题与关闭按钮、左侧可扩展的设置分类栏、右侧设置内容；当前分类是「外观主题」，后续通知、显示密度、快捷键等设置可直接加入分类栏。弹窗支持点击遮罩或 Esc 关闭，关闭后焦点回到设置入口。内置 **默认** 与 **空间折叠** 两套外观；首次打开默认应用空间折叠主题，使用从品牌透明 logo 提取的深海军蓝、亮蓝、青绿和薄荷绿配色。
- **全局范围（v1.55.0）**：主题现在作用于 **整个 DeepSeek Harness**，不再只给「智能公司」页面换肤：通过 DSH 客户端官方 `theme.overrideTokens` 注册 `agent-company:global-brand-theme` 层，覆盖 14 个全局别名 token 的 light/dark 两套值（全局背景、三级表面、浮层、边框、品牌主色、正文/次要文字、错误/空闲/成功/警告状态色、全局侧栏底色）。切换浅色/深色时品牌配色自动取对应模式。
- **左上角全局品牌**：通过 DSH 官方单占位 `sidebar.brand.mark` 与 `sidebar.brand.name`（priority -1）替换；展开态显示 FoldingSpace 横版 logo，收起态显示从原 logo 裁出的图形标记；其他插件页面、会话、侧栏、按钮、输入框都会随全局 token 改变。
- **恢复默认**：设置弹窗右上角仍由公司插件「设置」按钮打开；选择「默认」会释放 token 覆盖层并撤销两个品牌槽位注册，立即恢复 DSH 原生配色和左上角官方标志。选择空间折叠或上传自定义 logo 会重新应用并保存到本机 localStorage。上传 logo 仍在浏览器本地裁边压缩、自动提色，只改变本机当前浏览器，不上传任何数据。
- 公司页面不再有自己的局部主题 class/背景/内部 logo；原先只作用于 `.ac-page` 的样式已删除，避免“公司页主题”和全局主题叠加。v1.54 设置弹窗/分类布局保留。
- 空间折叠主题会把公司面板背景、主按钮、选中状态、边框强调色和顶部标题区换为该品牌，并在标题上方显示内嵌的 FoldingSpace logo；也可随时切回「默认」恢复 DSH 原生外观。
- 用户可在设置弹窗的「外观主题」里上传自己的 PNG / JPEG / WebP logo（最大 3 MB）。推荐透明横版、约 **5.4:1** 的宽高比（例如 **800 × 150 px**），让图形贴近画布边缘；原生侧栏品牌行只有 **24 px 高**，显示时会按实际可用宽高等比缩放并完整呈现，不裁剪。浏览器本地自动裁去空白边、等比缩小、压缩，再从可见像素提取配色，立即应用到全局主题并保存在当前浏览器 localStorage。不会上传到服务器，也不写公司台账、UNIFIED-CONTEXT 或导出包。
- 主题预设/自定义配置只保存白名单位（id、logo data URL、palette hex）；无效或损坏的本地值回退到空间折叠主题。设置仅对当前用户、当前浏览器生效；其他用户上传自己的 logo 即得到自己的主题。
## 角色专属机器人、共享群记录与合伙人判断（v1.52.0）

- **每个角色一个机器人**：业务合伙人、效率部合伙人、每个岗位各有独立飞书机器人和独立会话。绑定文件新增 `roleBots`，业务合伙人兼容使用原有 `bot` 槽位，已有绑定无需重建。面板按角色显示机器人名称、运行状态与就绪检查；名称自动用公司名与角色名（如「公司 · 营销获客」），避免一个群里机器人名字混在一起。
- **逐角色扫码创建**：点每个角色卡片里的「创建机器人」→ 打开官方授权链接扫码 → 成功自动绑定该角色。同一时间只进行一个官方授权流程，完成后可创建下一个；已有该角色机器人时拒绝再创建，删除重建也只影响本角色。任何机器人仍只能绑定一家公司的一个角色。
- **正确路由**：某个角色机器人被 @ 时只唤醒该角色的 DSH 会话，不再全部进合伙人窗口。每个角色调用 `company_feishu_reply` 时使用自己的机器人；业务合伙人在回复中传 `mentionRoles: [岗位ID]` 可生成真实 `<at user_id=…>` 提及，把问题交给对应岗位。
- **群消息共享**：`im-group-log.js` 在公司本地 `.state` 保存最近有界的群记录（不进台账、导出和公开源码），`company_context` 会带出「最近飞书群记录」。其他岗位只读共享记录，只有被 @ 才回复；机器人之间不自动互回。业务合伙人机器人对未 @ 的人类消息可以出面回答、统筹，或 @ 对应岗位；这需要飞书应用有全量群消息权限，见下。
- **平台限制不变**：飞书官方 `dsh-im-connector-lark` 默认仍只申请 `im:message.group_at_msg:readonly`。插件现在已经支持接收和处理未 @ 事件；但要让合伙人看到没有 @ 它的群讨论，仍需在飞书开发者后台为每个机器人应用开通读取全部群消息的权限并发布（以飞书后台实际权限名为准，常见为 `im:message.group_msg`）。没有该权限时只能可靠处理 @ 自己的消息和私聊。
- **Context Hub 不发言**：它只是隐藏的数据/组织层，不作为公司角色机器人，也不应待在运营群成员中。本版清理了两个现有运营群里的 Context Hub 机器人成员；既有公司机器人和群归属保持不动。
- **消息说人话**：角色系统提示词与 `company_feishu_reply` 说明要求先给结论，再用 2–4 条短项说明资料/依据与需要对方判断什么；禁止 JSON、工具参数和长日志。详细证据留在公司面板或链接。`company_im_notify` 也按当前会话角色选择对应机器人。
## 一家公司一个专属机器人：创建即绑定，删除后重建（v1.51.0）

- 飞书机器人面板不再提供选择已有机器人、绑定已有机器人、更换机器人或单独解绑。**新公司只有一个动作**：确认名称（默认公司名，建议名称能辨认公司）→「创建并绑定飞书机器人」→ 官方扫码创建 → 成功后自动绑定。
- **已绑定的公司只保留「检查就绪」和「删除机器人并重新创建」**。不会中途换绑到另一个已有机器人；需要重置就直接删除。删除会通过 DSH 官方 `imConnector.remove` 停止并移除当前机器人记录/访问规则/凭据，同时移除本公司的实时路由绑定；飞书开发者后台的原应用不会自动删除，需要重新扫码创建新应用。删除失败不清除绑定。
- 一家公司已有机器人时，后台也拒绝再次发起创建，最多一个专属机器人。从公司面板新建的机器人默认允许所有能联系到它的人对话，创建后即可在运营群里被其他成员 @；仍通过本公司实时路由把触发交给对应合伙人。
- 多个公司的专属机器人可以加入同一个飞书群：只有被 @ 的那家公司机器人会接管消息，回复也使用该公司的机器人身份。面板不再让用户从其他机器人中挑选，避免把别家公司/通用机器人误绑进来。
## 飞书机器人接入向导与群成员交流范围（v1.50.0）

- 在「智能公司 → 统一上下文 → 飞书通信」增加四步接入顺序：**共享飞书账号 → 公司专属机器人 → 群内交流 → 实时路由**，直接标出下一步及每一步未完成的原因。共享飞书账号只登录一次，可由多家公司登记共享。
- 不再只把禁用原因藏在按钮悬浮提示中：实时路由开启时，机器人区域直接提示原因并提供「关闭实时路由」；关闭后即可「扫码创建飞书机器人」或选择机器人绑定。只有一个可绑定机器人时自动选中，使「绑定机器人」即可点击。官方 `dsh-im-bundle` 不可用时明确提示到 DSH「插件」启用后刷新。
- 专属机器人新增「交流范围」控制：默认「仅创建者」时，其他群成员的消息不会被接纳；owner 可点「允许群成员对话」设为「所有人」（会二次确认），之后把机器人拉进公司飞书群并 @ 它即可。也可「改回仅创建者」。修改范围只更新官方机器人的 `access.users`，保留已有 chats/dispatch/writable 设置，不读取或暴露 senders ID。
- 明确说明：公司实时路由直接唤醒本公司合伙人，不依赖 DSH「机器人」页的官方托管 Agent；官方页显示「尚无 Agent 回复」不影响本公司的实时路由。一个机器人只能绑定一家公司；群消息仍需 @ 该公司机器人。
## 效率部无自有在办委托时退避（v1.49.0）

- `planWake` 对效率部单独判断：当 `owner='efficiency'` 没有 active 委托时，其自动唤醒退避到 1 小时（即使其它岗位仍在办）；效率部有自己的在办委托时保持原节奏（默认 15 分钟）。给效率部新派委托仍会 60 秒内提前唤醒并复用原 pending wake；业务合伙人和其他岗位的节奏不变。
## 内置更新对 GitHub 预检超时自动重试（v1.48.0）

- DSH 插件管理器在更新 Git 插件前会用 `git ls-remote` 做 GitHub 连接预检，默认只等 5 秒；网络偶发超时会让更新直接失败，虽然还没改 profile。插件更新器现在仅对这一种 **预检超时、尚未安装** 的结果自动重试。
- 最多尝试 5 次，间隔 1s、2s、4s、8s；重试沿用同一已校验的固定 commit 与目标版本。只有 `step=check`、`changed=false`、`failedAt=spec-host` 且带超时（`timedOut` 或超时诊断）时才重试；安装开始后的任何失败、回滚失败、版本/兼容性拒绝和索引变化保护都不自动重试。
- 更新状态与响应新增 `attempts`；重试后仍失败会在消息后标注已自动重试次数。页面仍保留 5 分钟等待。该修复不改 DSH 全局配置或插件管理器代码。
## 委托长标题不再撑破公司卡片（v1.47.1）

- 公司卡片「委托」列表中，很长的标题（例如旧版公司遗留的整段初始目标）曾把折叠行撑得比左栏更宽，覆盖右侧岗位列表；现在折叠行显示最多 42 个字符的单行摘要并带省略号，空间不足时继续由 CSS 截断。
- 展开委托后在详情顶部保留完整标题；摘要不改变台账、不改写数据，适用于任意长度和历史记录。新增回归测试覆盖标题摘要、展开全文与布局约束。

## company_status 已完成委托单行化（v1.47.0）

- `company_status` 中 `status=done` 的委托改为单行摘要（id、标题、负责人、完成时间），不再重复带回完整 detail/进展/证据；`active`/`blocked`/`paused` 委托块和 `company_context` 保持完整不变。每次唤醒读取状态的上下文不会随已完成委托数线性膨胀，验收所需的完整证据仍可从 `company_context` 读取。
## 只在具体公司卡内操作运行（v1.46.0）

- 多公司切换项只用于选择公司和查看状态，不再在公司名称旁放「暂停/运行」外部按钮。
- 先进入具体公司，再在该公司卡片右上角用「暂停运行 / 开始运行」操作；位置仍在「导出公司包」左侧，暂停红边框、开始运行绿边框。
## 运行按钮位置与红绿描边（v1.45.0）

- 去掉公司卡内整条「运行中·自动续跑 / 已暂停」说明栏，保留公司名旁的状态徽章。
- 「暂停运行 / 开始运行」按钮移到公司卡右上角，「导出公司包」左侧；停止类操作使用红色边框，开始运行使用绿色边框。
- 多公司切换项只显示各公司运行状态，不再提供外部启停按钮；要操作请先进入相应公司。顶部仍只保留创建和导入。
## 写入类工具回执减重（v1.44.0）

- `company_add_commission`、`company_update_commission`、`company_add_position` 的成功回执改为短确认：保留本次操作结果（委托 id、标题/负责人、状态，或岗位启动结果），不再回显整份公司简报（全部委托详情/证据与岗位描述）。回执会提示需要完整状态时调用 `company_status`。
- 台账写入、校验、唤醒与 `company_status` / `company_context` 的完整内容不变；对于长周期运行的公司，写入类工具返回给模型的上下文不再随委托数重复膨胀。
## 运行状态与一键启停下放到公司卡（v1.43.0）

- 顶部操作区只保留「新建公司」「导入公司包」，不再放目标公司的运行开关。
- 当前公司卡片名称旁的状态徽章改为带颜色的「运行中 / 已暂停 / 待确认」，其下新增醒目的运行状态条：运行中明确显示「运行中 · 自动续跑」与自动工作说明，暂停时显示「已暂停 · 不会自动续跑」并说明不会自动开始新工作。非交接公司右侧直接提供「暂停这家公司 / 启动这家公司」一键按钮。
- 多公司时，每个公司切换项直接显示自己的「运行中 / 已暂停」状态，并带独立的「暂停 / 运行」小按钮：无需先切换公司就能一键暂停或启动那一家，请求始终指向那家公司自身。处于待确认交接状态的公司不提供绕过确认的快捷运行，仍需在卡片中确认交接。
## 创建即运行与可选效率部（v1.42.0）

- 从「新建公司」后台创建：工作区、业务合伙人、三个岗位和可选效率部会话准备好并完成可选授权后，公司立即进入运行中，同时给各成员安排 **1 秒后的首轮任务唤醒**，不再需要你先在合伙人会话发第一条消息。旧式导入/恢复包仍保持暂停交接，不自动启动；此前已存在的暂停公司也不会被自动恢复。
- 「创建效率部合伙人」是可选勾选项（默认开启）。关闭时只创建业务合伙人、三个岗位与四个独立会话；不生成效率委托、不建效率部会话、不显示维护权限提示、不要求确认插件维护授权，调用效率部授权接口也会被拒绝。关闭效率部公司导出再导入也保持未开启。
- 修复新公司第一条委托标题误用整段公司初始目标的问题：委托标题固定为「拆解并推进公司初始目标」，原文完整放进详情；新建公司、种子模板及导入包都保留这个语义。
## DSH 工具权限审批纳入「需要你拍板」（v1.41.0）

- 截图里这种 **「等待审批：允许使用 danger-full-access…」** 现在也会出现在「智能公司 → 需要你拍板」。不要求该会话属于公司成员；属于公司成员的会显示公司/成员，其他 DSH 会话显示「其他 DSH 会话」。
- 卡片显示工具名、DSH 给出的审批原因和「进入会话」按钮，并提供 **「允许一次」** 和 **「拒绝」**。允许只对当前这一次请求有效，不会保存为以后自动批准。
- 原生对话审批继续保留。公司面板与对话里的审批同时等待，任一方先处理后，两边同步清除；若面板先处理，会取消浏览器对话里的待处理提示。若面板打开前已有待审批请求，也会从官方网关补捞显示。
- 审批记录与当前等待状态只在 Host 内存中存在，不写入公司台账、导出包或日志。问题只在当前审批请求有效，审批过期、取消、已拒绝或已允许后不会再从列表出现。仅公司 owner 可以应答；guest 拒绝。
- 依赖当前 DSH 的 `approval/request` waterfall 与网关 pending 事件；gateway 内部结算方法做了能力检测，升级 DSH 后若接口变化会降级，不会伪报已审批。
## 自动补登收紧（v1.40.0）

- 会话漏报自动补登只在**本轮存在可核实的验证入口**时触发：工具/结果中出现真正的验证链接、设备码/用户码字段或二维码图片，同时助手给出当前直接可执行的扫码/打开验证链接/输入设备码/完成验证请求。普通登录指引（如“请到 DSH「插件 → 飞书」页面尝试登录”“使用官方页面完成连接”）以及无入口的纯文本不再生成 ask。
- 自动补登记录写入不含链接、验证码或正文的 `autoFingerprint`（同会话 + 动作 + 归一化请求文本的哈希）。已撤下/已答/失效的同一自动 ask、已有 open ask 不会重复生成；即使下一轮拿到新的链接或验证码，同一请求也不会复活。手动 `company_ask` 机制不变。
- 回归测试覆盖普通指引不触发、纯文本不触发、工具信号/验证链接/二维码图片可触发、重复事件幂等、已有 open ask 阻塞、撤下与已答后不复活、新用户轮次重置信号、台账不含 URL/验证码/正文。真实登录仍需用户操作，本版不调用或代办登录。

## 审批卡进入提问会话（v1.39.0）

- 「需要你拍板」每张审批卡头部右上角新增「进入会话」按钮，点击打开提问成员的 DSH 会话，可直接进去交流。
- 优先进记录中的 `ownerSessionId`；旧审批没有这个字段时，按 `ownerRoleId` 回退到当前公司绑定的角色会话（业务合伙人 / 效率部合伙人 / 岗位）。两者都没有时按钮置灰并提示该审批没有可进入的会话。审批的答复路径、权限和图片能力不变。

## 公司飞书通信（v1.38.1）

- 「统一上下文 → 飞书通信」是公司飞书的统一管理入口：**飞书账号**是共享的用户身份授权，用来代表你读写飞书内容；**机器人**是公司自己的应用身份，发送群消息、接收 @ 和私聊事件都走机器人身份；**实时路由**是公司插件里的消息分发规则，只有本公司绑定的机器人收到的直达消息才唤醒本公司合伙人。
- 在面板内可直接点击「登录 / 重新授权飞书」，由 DSH 官方飞书插件完成登录；也可填写机器人名称并点击「扫码创建飞书机器人」，由 DSH 官方 IM 服务发起飞书扫码创建，成功后自动绑定本公司。公司插件不实现 OAuth、不代管 App Secret，也不读取或保存密码、令牌或验证码。
- 点击「登录 / 重新授权飞书」后，账号卡内会显示官方授权操作的进行中状态和「打开飞书授权页」按钮；操作期间登录按钮禁用，可取消可重试；重复点击返回同一进行中状态，不再报“another account operation is in progress”。授权链接只从官方 `connectorAccounts.watch` 临时读取，不落盘、不写日志。
- 账号可共享给多家公司；机器人必须每家公司独立，一个机器人只能绑定一家公司。启用「实时路由」前要求绑定机器人处于运行中；创建、解绑或更换机器人不会自动开启路由。需要更换机器人时先关闭实时路由。
- 绑定与路由引用只在本机 `~/.dsh/agent-company/feishu-bindings.json`（0600），只保存公司目录、共享账号引用、官方 `botId`、显示标签与启用位，不写入 `company.json`、公司导出包、文档或日志。机器人的 App Secret 只保存在 DSH 官方凭据存储。
- 入站走 DSH 官方 `ctx.im` 的 `im/message`：官方机器人已持有长连接，因此公司插件不再为每家公司启动第二个桥进程。消息被路由到当前公司合伙人会话后，合伙人用 `company_feishu_reply` 通过本公司绑定的机器人引用原消息回复。旧版的单个全局 `lark-cli event consume` 实时桥及其 `company_im_setup` 工具、配置和折叠 UI 已移除；遗留 `feishu-live.json` 不再读取、阻塞或改写，旧后台进程随插件重载退出。
- 这依赖 DSH profile 中已启用的官方飞书插件和 IM 机器人套件；不需要另装第三方桥接。若服务不可用，面板会明确降级并提示缺失哪个官方能力。
- **入站（v1.36.0）**：绑定公司的独立官方机器人后，owner 可在 DSH「插件 → 机器人」把该机器人的分派工作目录设为公司目录、填写 agent preset / provider / model 并设置允许聊天（`access.chats`），或由 owner 调用 `POST /company/action` 的 `feishu_inbound_enable`（参数 `agentPreset`、`provider`、`model`、`chats`；例如 `{"action":"feishu_inbound_enable","dir":"/abs/company","chats":["oc_xxx"],"agentPreset":"default","provider":"<当前路由>","model":"<当前模型>"}`）完成；`feishu_inbound_disable` 移除官方分派并保留聊天配置。分派由官方 dsh-im 托管会话处理，**不会唤醒现有 `company.partner.sessionId`**。agent-company 的外层守卫只允许本公司绑定机器人、`source=im-connector:<botId>`、本公司允许聊天/发送者、分派目录等于公司目录且公司处于运行态的入站消息；未绑定/不匹配的入站被忽略并写脱敏审计（`~/.dsh/agent-company/feishu-routing-audit.jsonl`，0600，仅哈希 id，不含正文）。旧 `feishu-live.json` 处于启用时新入站被阻断，不自动迁移、不修改旧记录，也不会双跑；需 owner 先关闭旧桥。
- **出站 `company_im_notify`（v1.36.0）**：公司会话/公司目录内会话可调用 `company_im_notify({summaryId, chatId, content})`；仅当本公司已绑定官方机器人、chatId 在本公司官方机器人 `access.chats` 中（空列表会被拒绝，不当作全部允许）、该聊天已由官方 IM 接纳、公司运行中、内容通过脱敏/长度校验时，调用官方 `ctx.im.send(chatKey, content, {operationId})`。operationId = 公司目录哈希 + summaryId + content 的 SHA-256，相同内容重试复用官方幂等回执；返回 `confirmed`/`failed`/`uncertain`（官方 `partial`/未知映射为 uncertain），失败或不确定绝不写成已发送。工具不会绕过官方 store、不读取/保存任何 token/secret，也不写公司台账。已被接纳的聊天需 owner 先将机器人加入允许的内部群并产生一次被接纳消息；`im-info` 标为 `observe_only` 的群拒绝发送。

## 这个仓库怎么支撑双机同步

- 仓库根目录本身就是一个可安装的 DSH bundle（`package.json` + `cordis.patch.yml` + `client.js`），无需构建。
- 根目录的 `index.json` 是 **DSH format-1 插件索引**：`versions` 里每个版本都固定到 40 位 Git 提交。这个文件是更新按钮的“版本清单”，每次发布新版本都要在最后追加一条。
- 「检查更新」默认读取 GitHub Contents API 的 `main/index.json`，不经过 jsDelivr 的分支缓存；有新版本且当前是固定提交 Git 安装时，按钮变为「更新到 vX.Y.Z」。
- 点击更新后调用 DSH 自己的 `pluginManager.updateBundle()`：兼容检查、移除旧版、失败回滚都由 DSH 负责。更新成功后实测 DSH 会自动重载并刷新页面，无需手动重启 DSH；更新只替换插件代码，不动公司目录、台账或会话。
- 具体发版步骤见 [docs/RELEASING.md](docs/RELEASING.md)。

## 效率部合伙人自动维护插件（v1.28.0）

- 官方 GitHub 仓库是 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company`。新公司默认创建的效率部合伙人会在系统提示、统一上下文、状态摘要与默认委托里自动知道这个仓库和“主动更新、测试、提交、推送插件”的常驻职责，不需要老板逐家公司交底。
- **在创建时一次申请维护权限**：面板“新建公司”表单必须勾选一次维护授权；已有公司或导入公司中尚未授权的效率部合伙人，会在公司卡片顶部显示“申请维护权限”。旧公司还没有绑定效率部合伙人会话时，确认授权会同时创建、绑定并把该会话设为效率部合伙人。
- 按钮会展示仓库地址、具体范围（读取/修改/测试/commit/push/更新发布索引）和 DSH 权限预设。点击确认后，插件调用 DSH 的 `permissionPresets.setPreset` 把该会话持久设为 `danger-full-access`（“完全权限”，无需逐次审批），再在 `company.json` 的 `efficiencyPartner.maintenanceAccess` 记录授权。此授权绑定到具体的效率部合伙人会话；换绑新会话或导入公司包不会继承。未授权时系统提示明确要求只诊断和提议，不改插件仓库、不提交或推送。
- 技术上这授予的是该 DSH 会话的完全权限，所以只在效率部合伙人职责范围内用于插件维护：先读仓库 README/docs，做最小必要修改并测试，验证后提交并在发布流程中推送。不得把公司台账、客户资料、凭据、私人数据或密钥写进插件或提交。GitHub 写权限仍由本机 Git 凭据（SSH / Keychain 等）提供，本插件不保存任何 token。

## 本机维护 → 发布 → 本机拉取

开发源就是这个仓库（`publish/dsh-agent-company`），不是 DSH 的 profile 安装副本。发布和拉取在同一台机器上也可以闭环：

1. 改代码与文档，提升 `package.json`、`client.js`、`docs/DETAIL.md`、`docs/DESIGN.md` 的当前版本号并写本版说明；然后提交：`git add -A && git commit -m "Agent Company vX.Y.Z"`。
2. 先校验，不写入也不推送：

   ```sh
   node scripts/release.mjs
   ```

   确认后发布：

   ```sh
   node scripts/release.mjs --push
   ```

   脚本会自动：校验版本标签 → 跑全部测试 → 建/推版本 tag → 推 main → 把**这个 tag 指向的完整提交**追加到 `index.json` → 用 DSH 的 format-1 解析器校验 → 提交并推索引。`git push` / `git tag` 失败会直接报错，不会静默跳过。
3. 本机打开「智能公司」→ 检查更新 → 更新到 vX.Y.Z（另一台电脑同样操作）。本机也是从 GitHub 的固定提交拉取新版，更新后由 DSH 自动重载，不是只让源码目录“看起来变了”。

没有系统 `node` 时，用 DSH 自带的运行时执行同一脚本：

```sh
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" scripts/release.mjs --push
```

完整发版清单见 [docs/RELEASING.md](docs/RELEASING.md)。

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
- 更新状态只写入 `~/.dsh/agent-company/update-status.json`（权限 600，只含版本、阶段、时间与错误信息）。
- 默认的 `updateIndexUrl` 是 GitHub Contents API：它读取 `main` 的最新 `index.json`，也接受直接返回同一 JSON 的地址或无缓存的 Contents API 包装（base64 会自动解码）。改地址不会跳过 DSH 的版本与来源检查。
- 索引文件格式见 [DSH 插件索引说明](https://github.com/deepseek-ai/deepseek-harness/blob/main/docs/user/guide/plugin-market.zh.md)。

## 它包含什么

- 合伙人（Partner）及营销获客、独立站与履约、产品与 App 三个常驻岗位；每家公司独立目录、台账在 `.company/company.json`，统一上下文为 `UNIFIED-CONTEXT.md`。
- 自动续跑（通过 DSH `schedule`，默认 15 分钟；暂停会取消所有成员唤醒）、按审批交接待办、`company_ask` 本人答复、委托依赖及证据回传、效率部与能力评分、公司包导入导出。
- 审批回复可附图片：在「需要你拍板」的自定义回复框中添加或直接粘贴图片（最多 9 张、单张 ≤10 MB、合计 ≤24 MB，支持 PNG/JPEG/WebP/GIF），也可只发图片或用选项附带图片。图片随答复送达提问岗位，并可在 `company_answer` 核对时回显；台账只保存 DSH 附件引用，不写图片字节。
- 侧栏智能公司卡片与待审批提示；内置飞书消息接入（需要先用 DSH 飞书插件登录授权一次，并且内置机器人可用）。
- v1.5.0 新增：**检查更新 / 更新到 vX.Y.Z** 按钮、版本检查与索引读取、基于 DSH 插件管理器的一键更新、更新状态持久化。

更细的设计与边界见 [docs/DETAIL.md](docs/DETAIL.md)、[docs/DESIGN.md](docs/DESIGN.md)；跨机交接见 [docs/MIGRATION.md](docs/MIGRATION.md)；经营复核表格式见 [docs/REVIEW.md](docs/REVIEW.md)。

## 数据、权限与隐私

- 公司数据默认只在 `~/Documents/AgentCompanies/` 的本机文件中；插件不向作者发送遥测或公司内容。
- 联网操作只有两类：① 你点击「检查更新」时读取公开索引；② 你主动开启飞书 IM 接入后，通过本机 lark-cli 连接飞书。无需飞书也可以只用面板。
- 公司面板接口要求 DSH 的 owner 权限；`company_ask` 的答复只能由你本人在面板提交，agent 工具只读核对，不能代答。
- 公司包导出会过滤常见凭据和敏感字段，但过滤不保证识别所有秘密；分享前请人工检查。导出包不包含登录、定时任务或原始会话。
- 安装或使用前请审阅源码；遇到问题可在本仓库 [Issues](https://github.com/FoldingSpaceIntelligence/dsh-agent-company/issues) 提出。

## 重装、更新与公司数据

- 插件代码装在 DSH profile 的 `node_modules/@foldingspaceintelligence/dsh-agent-company`；公司数据默认在 `~/Documents/AgentCompanies/<公司名>`，台账是 `.company/company.json`。两者是分开的目录。
- 在 **插件** 页移除/重装，或在面板点「更新到 vX」，只替换插件代码；**不会删除或改写公司目录、台账、成员会话和定时唤醒**。
- 不要将 `companiesRoot` 指向插件源码/安装目录，也不要把公司台账提交到 Git 仓库。
- `~/.dsh/agent-company/` 存更新状态和可选的飞书桥配置，同样不随插件更新删除。
- 动插件前仍建议备份 `~/Documents/AgentCompanies/`（或在面板「导出公司包」）。**同一家公司同一时间只让一台主机运行**，重装/升级也一样。

## 开发与测试

需要 Node.js 22+（或使用 DSH 自带的 Electron，以 `ELECTRON_RUN_AS_NODE=1` 运行）：

```sh
node --test *.test.js
```

测试覆盖版本比较、索引读取、更新来源判断、更新结果归一化、更新状态持久化，以及原有的公司台账、迁移与界面逻辑。

## English

**Agent Company** is a self-hostable, open-source DSH bundle for running a persistent multi-session AI company in DeepSeek Harness. It is distributed from GitHub and does not require npm. The plugin contains no real company, server or employee data.

First-time setup on a new machine: enable **Custom plugin indexes** in DSH, add the Git repository URL `https://github.com/FoldingSpaceIntelligence/dsh-agent-company` under **Discover**, and install **Agent Company**. For later upgrades, open the **Company** panel and click **Check for updates**, then **Update to vX.Y.Z**. DSH's plugin manager replaces the commit-pinned Git copy and HMR reloads the plugin and page automatically. No package files are passed around.

The repository root is both the DSH bundle and a format-1 index (`index.json`). The updater does not poll or auto-update in the background; it only checks when you click. MIT licensed. See [docs/RELEASING.md](docs/RELEASING.md) for the maintainer release checklist.
