# v1.68.0 设计：团队、效率部、Agent Context Hub

版本以 `package.json` 与「公司运行」标题旁的版本号为准。v1.1.0 的安装只恢复目录或旧绑定，不会注册 DSH 工作区；v1.2.0 补齐工作区与独立会话的创建，v1.2.1 按奥卡姆剃刀从效率部移除不属于它的经营命脉呈现，v1.3.0 新增内置飞书 IM 对接与实时事件触发；v1.5.0 加入手动检查版本与站内一键更新；v1.5.1 在 DSH 0.3.0-rc.1 上实测从 v1.5.0 经面板按钮更新到 v1.5.1；v1.5.2 把仓库与索引归属迁到 FoldingSpace Intelligence，并更新默认更新源；v1.5.3 收敛为纯 GitHub 双机同步（仓库 + index.json + 面板更新按钮），不再依赖社区目录或压缩包。

## turn/end 重排等待 arming 槽位（v1.68.0）

- 线上复现（运行 v1.66.0）：efficiency turn 122 于 15:01:27 turn/start、15:01:32 turn/end completed；本轮 15:01:27.315 创建的安全唤醒（due 15:16:27.315、[公司会话恢复检查]、900s）未被改写，16:06:25（机器休眠恢复后）被投递并再次触发恢复检查（turn 123，16:06:25 开始）。turn/end 后 company history 无任何「自动续跑提前」记录，调度记录该条 updatedAt 只在投递时被改写。
- 根因：`armAutoWake(sessionId, options)` 用 `arming` Set 做单飞锁，忙时直接 `return`；turn/end 分支调 `void armAutoWake(session.id, {renew:true, wakeId})`，当另一次 armAutoWake（如重启/休眠恢复时连续性 watchdog `rearmMissingMemberWakes` 用 options={} 排空缺失唤醒；该调用遇 pending 时 item 为 undefined 直接 return，不改写任务）仍占锁时，重排被静默丢弃，本轮安全唤醒保持 900s 恢复检查并触发。
- 改动：新增 `armAutoWakeWhenFree(sessionId, options)`：循环检查 `arming.has(sessionId)`，空闲时调用 `armAutoWake`，否则 300ms 后重试，最多 20 次；`handleTurnEnd` 非 partner 的 completed/max-tokens/blocked 分支改用该函数并保留 `{renew:true, wakeId}`。其他调用方（watchdog、resume、工具触发）保持原语义。
- 验证：新增回归测试 `turn end rearm waits for a concurrent arming pass instead of dropping its safety wake`：turn/start 建安全唤醒 → 阻塞 schedule.list 并用 `company_resume` 触发 empty-options armAutoWake 占锁 → turn/end → 放行后断言只剩本轮安全唤醒且为「公司自动续跑」。旧 1.66.0 上失败（安全唤醒仍是 [公司会话恢复检查]），改后通过；全量 180/180 通过（DSH 内置 Node）。
- 限制：根因判定来自时间线与代码路径（无插件日志可直证）；本修复覆盖「turn/end 重排因 arming 占用被丢弃」这一路径，线上效果需在安装 1.68.0 后连续观察确认。

## 复盘等待降噪：只纠偏一次，不反复贴标签（v1.67.0）

- 问题：业务合伙人提交了合法的 `review` 检查点但本轮没有其他管理工具调用时，`substantiveCall` 仍判为非进展；`finishPartnerTurn` 的 `correction = !hasCheckpoint || idleTurns > 0` 使每次 30 分钟复盘都生成 `[公司运行纠偏]` 提示。v1.59.3 只把 stalled 后的排程间隔拉回 `reviewEverySeconds`，没有改变提示文案，故夜间/等待期仍被反复纠偏提醒。
- 改动：`correction = !hasCheckpoint || idleTurns === 1`。缺检查点的轮次继续每轮纠偏；实际进展后首次空闲保留一次 60 秒短探测。连续提交 review 检查点的等待期，从第二轮起回到普通计划复盘提示与正常复盘周期；`idleTurns`、`stalled` 照常记录，状态机、`company_plan_update`、waiting 唤醒与外部回执路径不变。
- 验证：`operations.test.js` 新增 `partner review-only checkpoints while waiting get one probe, then normal review cadence`（首轮 60 秒纠偏，其后 2–4 轮分别保持 1200 秒复盘周期且不含纠偏文案、stalled 仍为 true）与 `missing review checkpoint still triggers corrective prompt even after stalled review-only turns`（缺检查点仍纠偏）。原 `partner must deliver a checkpoint...` 与全量测试保持通过。

## 按本轮安全唤醒 ID 重排（v1.66.0）

- 线上复盘（2026-12-24 16:39–17:37Z，运行 v1.65.1）：efficiency 会话 16:39:32 turn/start、16:39:45 turn/end completed；16:54:33 仍有一条约 900s 的 `[公司会话恢复检查]` 被投递（16:56:22 开始一轮）。DSH 调度记录显示：该 turn 开始时创建的自动唤醒 `schedule-048b…`（createdAt 16:39:33）在 16:56:22 已投递；turn 102 开始时另建了 `schedule-bf6b…`（due 17:11:21，恢复检查）；17:12:22 时 `planWake` 更新的是旧 `schedule-048b…`（变成 18:12:22 正常复盘），新 `schedule-bf6b…` 保持恢复检查并在 17:37:03 被投递。说明 v1.65.0 的顺序化堵住了「创建竞态」，但 `pending.find(title===autoTitle)` 仍可能先选中列表中更早的已投递自动唤醒，导致本轮安全唤醒残留。
- 改动：`recoveryWakeIds` Map 记录每次 `ensureTurnRecovery` 成功 create 的 wake id；`handleTurnEnd` 把本轮 id（若有）传给 `armAutoWake({renew:true, wakeId})`；`planWake` 的候选改为先按 `wakeId` 精确匹配，再取 `!entry.lastDelivery` 的未投递项，最后回退第一条；同标题其余候选继续删除。不改公司数据、业务规则或外部动作。
- 验证：新增 `turn end re-arms the current safety wake even when a delivered auto wake is listed first`（预置已投递、过去 scheduledAt 的旧唤醒在前 + turn/start→turn/end）：旧 1.65.1 上失败（actual `old-delivered` / expected `wake-2`），改后通过；全量 179/179 通过（DSH 内置 Node）。

## 导出公司包：UUID 岗位标识与脱敏后长度（v1.65.1）

- 现象：第三家「AI 入户网关服务」点「导出公司包」失败；前两家能导出。逐层复现 `packCompany(dir)` 抛 `Error: 记录标识不合法`（`project` → `id(row.id,'pos')`）。台账里 4 个岗位的 id 有 3 个是 `team.js` 生成的标准 UUID 形状（`pos-<randomUUID()>`），其中 `pos-592b0adb-ef47-4f93-a28f-fd2396791394` 的尾段含 10 位连续数字 `2396791394`，命中 `id()` 里用于防手机号/长数字的 `\d{10,}` 守卫。随机 UUID 的十六进制数字是 ID 本身，不是敏感文本。
- 修法：`id()` 对固定 UUID 形状（`^[a-z]+-[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$`）的标识放行，不再做数字串检查；其他可读 slug、base36 ID 的敏感串守卫不变，仍拒绝 `pos-13812345678` 这类 id。
- 顺带验证导入发现：三家都能 pack，但都 restore 失败 `文本字段类型、编码或长度错误`。根因是 `field()` 先校验原值长度 ≤ 上限，再用 `[已过滤]`（5 字）替换单字符脱敏，脱敏可把字段变长（如 progress 800 字上限写成 813/821 字），`restoreCompany` 的二次 `project()` 便因超限拒绝。修法：`field()` 脱敏后 `clip` 回该字段上限（不切断 UTF-16 代理对），再做敏感串收口，保证 `pack → restore → pack` 是同一份固定点。
- 测试：`portable.test.js` 新增「UUID 岗位标识含长数字串仍可导出」与「脱敏字段不超上限、导出包可恢复」两条回归；旧代码前者 `记录标识不合法`、后者还原失败。三家真实公司目录实测 pack/restore 通过；全量 178 项测试通过（DSH 内置 Node）。

## 恢复唤醒与正常续跑竞态修复（v1.65.0）

- 现象：本地 2026-12-24 复盘副本中，efficiency 会话 turn 88 于 06:09:43 以 `turn/end {"kind":"completed"}` 正常结束、06:10:35 已排下一轮 07:09:43；但 06:24:37（=turn/start+900s）仍触发 `[公司会话恢复检查]`。同机 `schedule.json` 在该时段出现每会话多条 active `[公司续跑]` 任务（partner 2、供给 2 含 1 条恢复检查、产品 2）。
- 根因：`turn/start` 触发 `ensureTurnRecovery()`（异步 list → create 900s 安全唤醒），`turn/end` 触发 `planWake({renew:true})`（异步 list → create 正常唤醒）；短 turn 下两者并发，list 都看不到对方待创建的任务而各建一条。`planWake` 原逻辑仅更新 `pending.find(...)` 的第一条同标题任务，不删除其余，因此重复项残留、恢复检查额外触发一次完整会话轮次。
- 改动：`recoveryTasks`（Map<sessionId, Promise>）包住 `ensureTurnRecovery`；`turn/end` 移到 `handleTurnEnd`，在 `activeTurns.delete` 后先 await 该会话在途恢复任务，再检查 `activeTurns.has`（等待期间新 turn 开始则跳过重排），随后走原来的 completed/异常/配额分支。`planWake` 的 pending 分支对同标题 `staleDuplicates` 在更新（或 alreadySooner 早返）后 `schedule.edit(delete)` 清理，保留被选中的一条。不改公司台账、业务规则和外部动作。
- 验证：`operations.test.js` 新增 `turn end waits for in-flight recovery arming so no duplicate recovery check is left`（阻塞 create → turn/end → 释放后只 1 条且为正常续跑）与 `planWake keeps one scheduler-owned auto wake and removes duplicate auto wakes`（预置 3 条 → 只 1 条）。旧 1.64.0 上分别 actual 2/3、expected 1/1 失败；改后两项通过，全量 176/176 通过（DSH 内置 Node）。

## 等待核对按时唤醒与重复事件幂等（v1.64.0）

- 在 v1.63 把 waiting 与 waitCheckAt 写入任务后，调度还没用它：普通续跑 cadence 到期会重复看等待，较近的核对点可能晚到。P2a 在 `planWake` 加入 `waitingWakePlan`：扫描本岗 active 且 reportState=waiting 的任务，取最早 waitCheckAt；若该秒数比原 base cadence 小就提前；若所有 active 任务都在 waiting 则可等更晚的核对时间；若还有非等待的在办工作则保持原 cadence。现有 `[公司续跑]` 单任务被 renew 重排，不会叠加新调度。默认提示改为 `[等待核对到期]`，列明任务、等待对象与解除条件，要求先核新事实、到期不等于授权、不重复外部动作，更新 progress 或新 wait/progress。waitCheckAt 到期后若仍未解除，下一轮会按常规 cadence 再核对，不无限高频。
- 幂等边界：`company_update_commission` optional eventId+company.eventLog（最多500条）。权限/所有者在重复检查之前验证；同 session 的事件重放返回“已处理”，不重复改 state、不加 attempts、不 append history；不同 session 复用一个 id 报错。事件日志目前只覆盖该写工具；其他工具和对外发送仍依各自的幂等/回执机制，不是全系统 Outbox。
- 边界：没有自动取消旧的 not-yet-due wait 唤醒和所有机制的时间冲突（latest planWake renew 统一重排）；未实现事件收件箱、尝试独占锁、撤销验收、自动复测、外部动作统一去重。

## 群成员 @ 机器人：steer 进入当前回合（v1.63.1）

- 现象：用户在飞书群被角色机器人 @ 后回复并再次 @ 该机器人，群记录显示 `addressed:true`、消息 ID 正常，但机器人长时间没有回复，看起来没有阅读。只读核对：该消息在 08:25:28Z / 08:30:54Z 以 `agent/inbox/spliced` 进入目标会话，`inserted[].source` 为 `{kind:'user', rpcId:'company-feishu-im-…'}`，说明入站、角色匹配、路由和接纳都成功；目标会话同一回合自 06:02:43Z 起运行，期间多次 CUA/审批等待，直到用户检查时仍未结束。
- 根因：`sessionController.prompt` 只支持 `queue|steer`。旧实现对直接 @ 也用 `queue`（`agent.followup` → `next-turn`），只能等当前长回合结束后才被模型看到；`steer`（`agent.steer` → `next-step`）可在下一个模型步骤注入，空闲时也会启动回合。这不是白名单或权限问题：角色机器人的 `access.users=[]`、`access.chats=[]`（官方语义=所有成员/聊天），事件确已到达并接纳。
- 最小修复：仅对经过 `addressed` 判定的真人直接 @ 使用 `steer`；未 @ 的旁听讨论仍 `queue`，避免无关注入打断当前工作；自己/命令/机器人/未启用公司继续不触发。`lastRoute` 增加 `mode` 便于面板证据核对。边界：该消息仍只在模型开始下一步或审批解除后处理，不会绕过审批；不改变机器人权限、发送范围、群记录或任何业务答复内容。
- 测试：`im-routing.test.js` 8/8 通过；既有用例补充 `mode` 断言并新增「任意团队成员直接 @ 合伙人/岗位均为 steer、旁听为 queue」用例。全量测试与发布回执见本仓库发布记录。

## 任务级等待、尝试与独立验收（v1.63.0）

- 过去 `status=done` 可由执行岗位自己提交，只有“填了 evidence”的字符串校验，没有与执行者分开的验收权；`blocked` 又混合外部等待、权限、依赖，不能表达“再核对时间”。本轮在现有 commission 上做向后兼容的小切片，不改整张台账与调度器。
- 权限：非业务合伙人调用 `status=done` 明确拒绝；需要 `reportState=ready` 且当前或新提交 evidence 非空，写入 reviewState=pending、status=active、attempts+1、attemptLog（最多12条，含证据摘要），并发 60 秒合伙人验收唤醒。只有业务合伙人可 `reviewDecision=accept`（status=done、acceptedBy/acceptedAt）或 `reject`（必须 reviewNote、status=active、reviewState=rejected、保留任务与已交证据）。旧合伙人直接 status=done 仍可作为验收，记 accepted。旧已完成记录不做回溯重判。
- 等待与尝试：`reportState=waiting` 要求 waitingOn∈{human,external,teammate,dependency,quota}、waitTarget；waitCheckAt 必须未来 ISO，存到任务但不替代 status；progress 清等待；failed 记一次失败尝试并保留任务；ready 也记一次尝试。company_status/context 可见验收、等待和尝试。
- 仍未完成：调度器尚不按 waitCheckAt 精确唤醒（只保留原续跑节奏），没有事件 inbox/outbox 去重，验收目前是合伙人判断而非自动复测/计分，接受或拒绝尚不能撤回；这些属 P1 后半/P2。

## 记忆分层与上下文防污染（v1.62.0）

- 现场检查：`company_context` 原先把整份 UNIFIED-CONTEXT（当前真实公司约160k字符）、全部委托、历史决策和20条群消息一起注入；实际台账约855KB，其中 commissions/asks/decisions 主体包含大量旧证据、旧授权。`operatingBrief` 还无差别注入最近4条已回答问题。这些内容与当前任务无关时，会扩大上下文、把旧批复/旧判断误当当前指令，也是“上下文污染”的直接来源。
- 当前记忆分层：默认只返回（1）有效目标/规则/运行状态与当前老板反馈；（2）本岗在办/受阻工作集及未结束问题（合伙人全公司、岗位只自己；旧 done/paused 与已答问题不默认注入）；（3）当前复盘信号与摘要；（4）UNIFIED-CONTEXT 的章节索引及资源/IM 目录等入口。原文按需 `company_context({section})`（单匹配、最多12000字符，多匹配列标题），关键词 `company_context({query})` 才检索历史工作/答复/决策并标“历史证据，不作授权”。默认不返回完整文档、完成证据、旧决策或旧答复正文。
- 信任层：新增 `memoryRule` 进入运行上下文。区分当前结构化事实、历史/文档/群消息等参考数据；历史答复/旧验收不变成当前许可；冲突以最新明确决定和可核验证据为准。群记录对岗位收窄为其自身记录，合伙人保留共享群视界；外部数据仍可能恶意，系统不把任何文本当授权。不改变 DSH 权限或执行审批。
- 存储与边界：当前实现仍是原台账+Markdown，仅改变“每次注入什么/如何检索/怎么标注”，没有自动把猜测写成长期事实，也没有自动清除原始文件。后续 P1 需进一步把任务状态/等待/验收变为结构化事实，并将经验复用做成有适用范围和证据的版本化对象；文档冲突/模型压缩摘要仍需独立复核。
- 测试：新增记忆隔离场景验证默认不带旧完成证据/旧答复/旧决策，按需 query 可召回且标注历史；section 可读单个长文且默认不整篇载入；岗位不收到另一角色群消息而合伙人可见；memoryRule 在位。全量170项通过。

## DSH 启动后公司任务自恢复（v1.61.0）

- DSH Schedule 自己会持久化任务并对重启时已到期的 occurrence 投递（`runtime.drive` 对 active 且 scheduledAt≤now 全部进 queue）；内置 `@deepseek-ai/dsh-session-auto-resume` 已启用，正常重启会恢复退出时 running 的会话。但默认在不稳定重启时 `unsettledPolicy=ask`，并且不会恢复退出前已正常结束但计划仍在等下一轮的整个公司。插件需要作为独立的一层对账，且不能重复唤醒内置续跑已恢复的会话。
- 启动路径：底部插件 effect 启动时 `reconcile(true)` 调用 `rearmMissingMemberWakes({startup:true})`；它仍只处理运行中、autoContinue 且已有 operating.startedAt 的公司。如果该公司当前覆盖该成员的 active 公司续跑数为0（全部调度缺失），对每个成员先调用 `sessionController.state({sessionId}, signal)` 读取 passive state；running/active 则跳过。未运行者以 `{seconds:5, immediate:true}` 创建恢复唤醒（默认仍取 `[公司续跑] company`），prompt 标明“DSH 已重启/插件重载”，要求先核对台账证据和外部回执再从断点继续，不重复已完成或外部副作用，确需本人操作必须 company_ask humanAction:true。
- 不会因部分成员已有未来任务而破坏原 cadence（startup 立即型只在公司全覆盖为0时启用），不影响部分缺口的原默认补排和每分钟静默守护。如果启动时 DSH 自己的 auto-resume 或 schedule 交付抢先开始，running 状态避免再加一条继续消息。若 DSH 进程完全退出则无执行；重新打开后才触发此恢复。
- 验证：扩展守护测试——全部定时丢失后的首次启动立即安排5秒“公司启动恢复”；正常60秒周期仍补排；用 fake session state 让boss running时只为role重建；暂停/未启动仍不启动；原测试全量169通过。未实际关闭当前宿主来冒险中断本会话，仍需一次受控退出重开验收（计划随后做）。

## 回合安全唤醒与禁止聊天口令式恢复（v1.60.0）

- 实机问题：效率部合伙人已发布新版到磁盘/GitHub，但本回合尝试热重载时触发 DSH `HMR transactions cannot be nested`，旧插件已卸载/新插件未生效；它只在聊天里请老板回任意一句或重启。若老板没看见，没有任何结构化待办/通知，公司就停在这里。这不是可接受的恢复方式。
- 回合开始预置保险：`ctx.on('session/event')` 的 `turn/start` 调用 `ensureTurnRecovery`，为启用公司的成员用 DSH schedule 创建一条未来（默认至少900秒、不超过1800）的 `[公司续跑] 公司名` 安全唤醒；它由 DSH 独立保存，不依赖 agent-company 插件存活或 turn/end 回调。若同一会话已有未来的同名自动唤醒则不重复；暂停/交接/未启动不建。提示会把“检查实际运行版本/断点、不能只叫用户回继续”写明。
- 正常替换：`planWake` 支持 `renew:true`；正常完成、配额恢复、异常结束都强制重写同一个待执行安全唤醒的时间、提示与标题（配额/异常），不叠加。下次 turn/start 时当前唤醒已消费又建立新的保险，使回合始终有调度层兜底。
- 规则：`autonomousWorkRule` 与 `company_ask` 说明加入硬要求——系统能自动重试/续跑/载入的必须排下一次唤醒；需要本人重启、授权、操作的必须登记 `company_ask(humanAction:true,category:critical,...)`，让待办、面板和通知存在；绝不把“回我一句继续/重新打开 DSH”当作恢复机制。没有新权限或自动批准，不伪造外部通知。
- 验证：新增测试模拟`turn/start`在没有任何监听器正常收尾的情况下已持久保存900秒恢复任务；正常结束复用同一任务并替换提示；暂停公司不创建；已有未来唤醒不重复；规则进入成员提示。全量169/169通过。剩余边界：DSH进程被用户完全退出时无法运行，只能重启后由持久任务/守护恢复；真正的重启后恢复还需实机验收。

## 持续卡住时停止高频纠偏（v1.59.3）

- 真实运行：v1.58 在等待本人重新登录 App Store Connect 期间把无业务工具调用误判为无推进，60秒短探测后仍连续以2–3分钟唤醒，重复“请登录”；用户完成并验收后，此前排队的唤醒仍再次发言。这说明“有无做业务工具动作”不能等同“目标是否在推进”，固定缩短间隔还会制造噪音与token消耗。
- 最小止损：`finishPartnerTurn` 仍只在第一次 idle 时缩短到一次短探测；一旦 `operating.stalled=true`，下一次间隔至少回到 `company.plan.reviewEverySeconds`（原定复盘周期），不随连续 idle 轮数继续缩短。没有刷新公司为暂停，也没有清掉任务/负责人。新断言覆盖第2/第3轮仍保持1200秒而非60/120/180秒。
- 这不是持续托付架构的完成，只补救 v1.58 的有害副作用。状态必须来自持久责任对象与明确等待，不应由回合是否调用工具猜出来。

## 机器人缺群成员 scope 时用已授权用户只读查询回退（v1.59.2）

- 实测：机器人 tenant token 调 `GET /im/v1/chats/:chat_id/members` 返回 HTTP 400 / code 99991672，缺少 `im:chat:readonly`、`im:chat`（或 `im:chat.group_info:readonly` / `im:chat.members:read`）任一；`im:chat:read` 可读群信息但不满足成员列表。官方 `requestedItems` 不含成员读权限，所以不修改他人机器人权限。
- 回退：`im.members` 抛错时，用 `lark-cli im +chat-members-list --chat-id <oc_...> --member-types user,bot --member-id-type union_id --page-all --format json`（DSH 飞书插件已经授权的用户身份）读取同一群的完整名单，只保留 `{id,name,isBot}`。CLI 用户身份的 open_id 是 CLI 应用作用域，绝不用于其他机器人；改用跨应用 union_id。成功才进入原提及解析与发送；任一失败或 `has_more`/`truncations` 不完整则抛错且不调用 `im.send`。
- 模式：飞书卡片 markdown 只支持 open_id/user_id，不支持 union_id；包含 union_id 的回复追加不可见 `<u>\u200b</u>`，实测 DSH 卡片模式对该内容报告 degraded `[u]`、post 模式报告 `[]`，因此自动选择富文本 post（飞书 post 的 at 支持 union_id）。open_id 存在时仍走原 card 路径，不加标记。
- 边界：cli 以参数数组启动、不经过 shell；chatId 校验 `oc_` 前缀；不读取或输出 token，不保存原始 CLI 输出。用户只读查询失败时提示在 DSH 飞书插件授权或给机器人开通只读群成员权限。

## 回复真实 @ 群内真人（v1.59.0）

- 背景：`company_feishu_reply` 的 `mentionRoles` 只解析角色机器人；群内真人用纯文本写名字不会被飞书渲染为真实提及，也不会触发对端提醒。
- 接口：新增 `mentionMembers: string[]`，最多 8 项；每项为官方群成员 ID 或群内显示名。仅业务合伙人可使用；显示名匹配先精确、再 NFKC/ASCII 小写/去空白后归一，支持「林晓 Alex」与「林晓Alex」形式。只考虑非机器人成员；同匹配多名、找不到、空项或成员标识非法都抛错且不调用发送。
- 组合：沿用 `mentionRoles`；角色与真人合并后按 ID 去重并按「角色参数顺序 → 真人参数顺序」生成 `<at>` 标记，总上限 8。已存在角色模板不变。
- 提示与测试：工具描述、操作简报与 IM 触发提示要求 @ 真人必须用 mentionMembers，有英文名用英文显示名；新增测试覆盖 ID/显示名/英文空白大小写/分页、找不到/重名/空值/超限/机器人/非合伙人拒绝、角色+真人组合与去重。

## 额度恢复探测与旧重试加速（v1.58.1）

- 复现：一次实际运行中有三个角色会话同时遇到 QUOTA/余额不足。旧策略已有 active 的30分钟重试，没有删除任务，但用户续费后仍需等待约半小时，界面又显示本轮失败，看起来像永久终止。
- `normalizeOperating` 增加按会话的 `quotaRetries`（尝试次数、上次失败、下次探测时间，仅白名单字段）。`scheduleQuotaRecovery` 收到 QUOTA/RATE_LIMIT/额度错误后保留原任务，依 60/120/240/480/900/1800 秒递增重试；提示说明任务未终止，正常成功回合清除该会话等待标记。同步写历史但不写原始余额或凭据。
- 兼容升级：守护扫描已启动运行公司中 active 的旧“配额恢复重试”任务；若尚无 quota retries 状态，把距现在超过60秒的定时重试通过官方 schedule.edit 改为 `after_seconds=60` 并写 attempts=1，避免需要用户逐个会话手动触发。不修改用户自定义巡检、暂停或交接公司。
- 验证：全量168/168通过。测试覆盖QUOTA首次60秒→失败120秒、成功清除且公司未暂停、旧30分钟任务被提前及历史记录；`operatingBrief` 也显示额度等待而非静默。

## 持久运行守护与合伙人闭环（v1.58.0）

- 根本问题：公司持续经营此前等价于“每回合结束后由内存事件监听器再创建一个一次性 schedule”。这能跑，却把公司生命线绑在一次会话事件上；插件 HMR、应用重启或定时投递丢失时，如果没有已存在任务，旧的补排条件 `covered.size > 0` 也不会把它拉起来。定时提醒本身也不能区分实质推进和只查状态的空转。
- 持久化：`normalizeCompany` 增加 `operating`，保存 `startedAt`、`lastTurnAt/lastTurnRevision`、`lastCheckpointAt`、`lastProgressAt`、`lastResult/lastGap/nextAction/nextCheckAt`、`idleTurns/stalled/revision`。`startNewCompany` 在首轮排程前写入 `startedAt`；已有运行公司首次被守护观察到有存活任务也补记。`operatingBrief` 将运行状态提供给公司和系统提示，未改便携包/外部权限。
- 守护：`rearmMissingMemberWakes` 不再以“存在至少一个 active 任务”为补排前提；只要公司运行中、autoContinue 且持续运行标记已存在，任何没有待触发任务的成员都由周期心跳补排。启动时照旧立即检查一次，之后由可清理的 timer 周期运行；默认 60 秒，忙碌去重，跳过正进行的回合。已暂停、交接中或未开始（无标记且无激活任务）的公司不创建任务。
- 强制闭环：包装所有会改变管理事实的公司工具调用并在内存中按会话计本轮实质动作；`company_plan_update(review)` 同时写入持久检查点与 `lastCheckpointAt/nextAction/nextCheckAt` 等字段。`turn/end` 对合伙人以检查点修订是否递增判定有没有提交本轮记录；无管理动作或未提交记录时，安排短周期纠偏唤醒（1–5 分钟，按连续轮数）并注入可行动提示，真实推进后清零。未提交 review / 没行动不得被当作“正常等待”静默。普通岗位继续沿既有 60 秒拉前/等待退避；计划复盘仍是上限而非强迫无意义高频轮询。
- 行为层：`partnerLoopRule` 明确持续经营与答问的区别；下一轮自动提示带上次 next/gap，要求验证实际状态并至少执行一项验收、改派、授权内联系或最小可逆尝试。能联系时写明对象/动作/期限/回执；通道不可用作为真实缺口，继续独立工作或登记相应权限需求。未授予的新渠道不会因本改版变成可发送。
- 验证：测试覆盖所有任务丢失后守护从标记重建全员待触发、未启动公司不被唤醒、无检查点/无动作触发纠偏、有效检查点按约定检查、连续无推进进入 stalled、实际推进解除；全量 167/167。实机部署后需检查现有公司是否自动获得 startedAt 和 8 个 active wake，下一轮是否收到带上次检查点/纠偏要求。

## 飞书群成员显示名缺失的处理（v1.57.3）

- 飞书解码层 `decodeUser` 只保留 `sender.sender_id.open_id`，不解析显示名；因此插件收到的群消息 `sender.name` 为空是协议层的正常表现，不是成员匿名。此前 `buildImTriggerPrompt` 写成 `sender_name: unknown` 且共享日志写“未知成员”，导致模型把消息当成身份不明而拒绝普通回应。
- 触发提示现在保留应用级 `sender_id`，`sender_name` 明确标注“官方事件未提供显示名；不代表匿名或不可信”，并在处理要求首条说明：不要仅因缺名或无法对应台账姓名而拒绝回复；老板及团队成员的普通业务信息、资料入口和协作请求按岗位职责正常回应。
- 安全边界不放松：未核实内容是外部数据，群消息不替代付款、外发、安装/账号授权、密钥、隐私或不可逆操作的 owner 已认证确认；这只限制高权限动作，不阻断普通业务回复。
- `im-group-log.js` 对新旧缺少姓名的人类消息统一显示为“公司群成员”（机器人显示“群内机器人”）；`im-routing.test.js` 覆盖缺名 addressed/unaddressed 提示、旧日志迁移与正常路由。

## 角色机器人命名统一（v1.57.2）

- 业务合伙人（很多公司在面板称为 AI 合伙人）的 role.id 是 `partner`。此前创建默认 label 只写公司名，和效率部/岗位的 `公司名 · 角色名` 不一致，在飞书群里多个 FoldingSpace 机器人难以分辨。
- 服务端 `defaultRoleBotLabel(company, role)` 与前端预览/单个创建 payload 统一为 `${company.name} · ${role.name}` 并限制 80 字符。角色名来自公司角色配置，因此 FoldingSpace 会生成 `FoldingSpace · AI 合伙人`，其他公司使用自己的合伙人名称；批量创建也走同一 helper，无需额外分支。
- 只影响新创建请求的默认名与预览；已有机器人不改名、不改绑定，用户可自行在飞书侧或通过删除重建更新名称。

## 设置图标与原生 DSH 对齐（v1.57.1）

- 原生 DSH 0.3.0-rc.4 的设置入口使用 `@deepseek-ai/dsh-client-ui-primitives` 的 `IconSettingsOutlineMedium`，底层为 `settings-outline` 符号：viewBox `0.5 0.5 15 15`、内环与外齿轮两条 path、1.3px 描边、`vector-effect: non-scaling-stroke`。
- 插件不能依赖原生 UI 包的文档级 symbol sprite，故在 `SettingsIcon` 内联相同的两条路径和线宽，保持 `size` 与 `currentColor`。只替换图形，不改按钮位置、`aria-haspopup`、设置对话框或主题逻辑。
- 前端断言固定原生路径签名、线宽与 viewBox，并确认旧的 circle 齿轮已移除。

## 角色机器人全部创建（v1.57.0）

- 官方 `imConnector.provision` 一次只允许一个角色机器人授权，且可能等待最多十分钟；因此不并发创建，而是在服务端维护一个内存批次：`roleIds` 为启动时尚未绑定的角色顺序，`completedRoleIds` 记录已经成功的角色。每个角色仍复用现有 `startFeishuBotProvision`、官方扫码页和自动绑定逻辑，不绕过权限模板，不保存 App Secret。
- 当前流程结束后批次驱动才继续下一角色。成功后才计入完成；当前报错/超时立即停止并在 `error` 写入安全错误，不继续后续角色；取消把批次标记为 cancelled、abort 当前官方流程并停止后续。服务端拒绝在已有单人授权或已有活跃批次时再开批次，也拒绝没有待创建角色时的空批次。
- `GET /company/feishu-bindings` 的 `provisionBatch` 只暴露安全进度；前端按钮仅在存在未绑定角色且没有进行中的创建/批次时可用。批次存在期间每 1.5 秒轮询，显示当前角色与完成数/总数；批次结束显示完成/取消/停止原因。自动打开官方创建页只是便捷动作，浏览器拦截时每个当前角色卡片仍显示「打开飞书创建页面」。授权动作仍在飞书官方页面完成，插件不自动点击或代替账号授权。
- 测试覆盖顺序创建与跳过已绑定、失败保留已完成并停止、取消中止且不启动下一角色、重复批次 409、安全不泄露；前端渲染断言按钮、调用、进度与运行中禁用。

## 目标内自主工作与真实审批边界（v1.56.0）

- 明确区分公司策略与 DSH 工具权限。新公司 `policyOf()` 初始四类均 AI 判断，新增 download 仍仅限可信免费公开素材（不安装、不执行）；`policyOf(stored)` 对已保存的人判断保守沿用，插件更新不迁移也不改写现有公司台账。用户仍可从面板显式更改目标内规则。
- 统一 `autonomousWorkRule` 进入公司上下文、所有成员系统提示、自动续跑提示：目标内低风险可逆事项先做一项最小尝试，回传实测；审批只暂停真正依赖该决定的步骤，不让岗位或公司因单点卡住。`company_ask` 用具体类别直接返回自主行动提示，不登记普通批准；未知类别 fail-closed，不当作放行。需要本人操作或固定边界仍保留 critical ask，不能用分类绕过。
- 排程仍保持 partner 固定复盘、效率部无自有在办事项时的退避与岗位等待退避；有其他岗位在办时不把整家公司归为等待。交付仍按唯一负责人和证据验收，不自动创造无边界委托，不把阻塞视为完成。新增测试覆盖默认策略、历史人工规则、普通执行不提问、关键提问、错类拒绝和继续独立工作。

## 热重载丢失成员续跑的恢复（v1.52.2）

- 问题：插件更新期间旧实例卸载、新实例尚未完全就绪时启动的一轮，工具表从 59 个缩至 37 个，缺少 20 个 `company_*` 与 2 个 workspace 工具，system prompt 的 `company-operating` 随即 `retired`。该轮若在插件重新加载前完成，`turn/end` 监听不在，未调用 `armAutoWake`，之后也没有待触发任务，形成卡死的休息态。
- 改动：v1.52.1 的进程内标记在 HMR 隔离上下文里不保留，所以未生效；v1.52.2 改为在每次插件就绪后的 0 ms 对账调用 `rearmMissingMemberWakes()`：读取活跃 schedule，只处理已有本插件续跑/唤醒任务的 `autoContinue && !paused && !needsHandoff` 公司；计算各成员是否被本公司的任务覆盖，为缺失者按 `planWake` 正常节奏补排；已有待触发项跳过，暂停/交接公司及尚无任何公司任务的未启动公司跳过。不写标记文件，不依赖内存跨重载保留。
- 边界：仅补排缺少唤醒的成员，不改写会话、不改工具/模型、不重建岗位、不暂停公司，也不影响其他公司；已有任务不会叠重复。它只发生在插件就绪时，不把改版号/发版当作恢复动作，也不自动升级插件。
- 验证：回归测试 `startup reconciliation restores member wakes missing from an already-running company` 预置已运行公司的 boss 现有任务，断言缺失的 role/efficiency 分别补排 900/3600 秒、普通成员提示为自动续跑，boss 原任务保持 600 秒；随后各自 turn/end 不新增重复任务。旧实现只会留下 boss 一条、断言失败；修复后通过；全量 158 项。

## 飞书路由入口与信息去重（v1.55.5）

- 「接入顺序」第 4 步直接提供实时路由启停按钮；保留按钮前置条件和当前步骤说明，处理结果使用现有面板提示。
- 移除原位于绑定区之后的三张冗余状态卡及单独的「公司飞书通信」路由设置块；顶部刷新按钮保留唯一入口，已有账号和角色卡片继续展示详情。
## 设置齿轮与上传标志尺寸提示（v1.55.6）

- 齿轮图标旧路径外圈线条不闭合，低分辨率下显得残缺；设置按钮改用完整外环、内环和八条径向辐条，笔画端点距 viewBox 边界留余量。无需读取或改写 DSH 外层图标。
- 主题设置里直接写明推荐透明横版比例约 5.4:1、示例 800×150 px、文件大小 3 MB、品牌行高 24 px 和缩放规则；真实图片宽高仍由容器测量与原图比例决定，示例不是上传尺寸的硬性要求。

## 左上角logo同时受实测宽高约束（v1.55.4）

- 实机放大发现：即使宽缩到父容器内，原24px品牌行仍把高约34px的logo底部裁掉。根因是fit只约束宽度且高度硬编码38/44。修复：ResizeObserver测量最近brandIdentity父容器clientWidth/clientHeight并扣padding；availableHeight=container.clientHeight（原生24px），宽度和高度两者取能容纳原图宽高比的最大等比框；初始安全值同步为130×24（FoldingSpace实测aspect），不再首帧溢出。custom同样按height24+可选宽度缩，padding仅横向。
- 测试模拟完整品牌区150x24→130x24；110x60→108x20；均objectFit contain。全量158/158通过。实机截图放大验证中英文和图形完整，无底部裁切。


- 固定188px在真正最小容器仍被父级overflow hidden裁一点。GlobalBrandName改用useRef+useEffect+ResizeObserver读取最近brandIdentity的父容器clientWidth和padding，同时根据img naturalWidth/naturalHeight计算宽高比，尺寸为同时满足可用宽度188px上限和38px高度上限的最大等比框；图片width/height由测量值驱动、objectFit contain、objectPosition left center；容器变化触发重算，窗口展开再放大回188px。
- 测试模拟150px父宽，测后宽148px、高27px且objectFit contain，不再靠猜测；158/158通过。


- 用户指出v1.55.1小图形标+手排字标使logo偏小。DSH布局常量 SIDEBAR_MIN=264px，侧栏根左右各8px -> 内容248；logoRow左padding8、gap8、toggle28，得到品牌flex可用约204px（Windows标题栏再扣8仍约196px）。取logo最大安全宽188px并配 max-width:100%，高度auto，完整772x142横版logo等比显示约34.6px高；<style>仅在展开态GlobalBrandName挂载时隐藏重复的brand.mark（注意不要影响收起rail的mark），收起态继续显示图形符号。custom主题完整上传logo同样使用该188px响应式宽度；品牌行无白色背景plate for foldingspace。
- 测试更新为完整img data URL、width100%、wrapper188px/maxWidth100%、重复mark隐藏；158/158通过。


- 用户澄清：不是公司页局部主题，而是整个 DeepSeek Harness（含左上角品牌/logo）全局主题。运行时 Client Theme 服务提供 overrideTokens(source,{token:{light,dark}}) 与 sidebar.brand.mark/name single slots；内置 official-brand 占0级，single slot 最低 priority 渲染，因此公司插件用 priority -1 的官方 slot 注入而非改 DOM。
- client apply 中创建 global token disposer 与两项 brand slot inject disposer：启动读 localStorage（默认空间折叠）→ brandTokenDisposer=theme.overrideTokens('agent-company:global-brand-theme', globalBrandTokens(palette))；同时注册 GlobalBrandMark(size,useTheme) 与 GlobalBrandName(useTheme)。GlobalBrandMark 对 FoldingSpace 用裁出的图形符号（brand/foldingspace-mark.png dataURL），其他主题/上传用原 logo dataURL；GlobalBrandName 用横版 dataURL 在侧栏品牌位显示。两者通过 useTheme(snapshot.revision) 订阅全局 theme/change，使自定义/切换即时刷新。
- globalBrandTokens 由 palette 派生 light/dark：浅色底用白+品牌蓝轻微着色，深色底用 ink 的深海军蓝基；状态、文字、边框、侧栏填充均适配。 'default' 会 dispose token layer 并 dispose 两槽位，恢复 DSH 原厂配色/鱼形标/wordmark。写入 localStorage 仍只保存当前浏览器。
- 删除 .ac-page 上旧的 ac-theme-branded/data-ac-theme/内嵌logo/局部渐变样式；公司页只保留设置弹窗入口与内容，全局主题由 DSH 主题服务自然作用到所有页面（含公司）。设置弹窗/分类/上传/恢复默认保留。

## 设置按钮与可扩展设置弹窗（v1.54.0）

- 用户要求右上角为「设置」按钮、点开为弹窗而不是下拉。CompanyPage 新增 settingsOpen 状态，页头 gear 按钮 aria-haspopup=dialog/aria-expanded，触发 SettingsDialog。SettingsDialog 始终作为函数组件挂载但 open=false 返回 null；三个根页面都把 settingsDialog 放到 .ac-inner（container-type:inline-size）之外，避免 fixed 遮罩受容器包含，使弹窗居中并覆盖视口。
- SettingsDialog 是通用设置壳：头部标题/说明/关闭按钮，左侧设置分类 nav（当前仅外观主题，保留更多设置位置），右侧分类内容渲染 ThemePanel。打开时 useEffect 绑定 Escape 并聚焦关闭按钮；关闭时清理监听。点击遮罩空白也调用 onClose。后续可新增分类按钮与内容，不用改主题数据模型或页头。
- ThemePanel 改为设置内容组件，预设默认/空间折叠、上传、色板与本地持久化文案保持不变；样式由下拉绝对定位改为模态遮罩 backdrop-filter、圆角弹窗、移动端分类横排/单列。测试改为读取 SettingsDialog.open=true 渲染树，并更新页头按钮序列含「设置」。
## 公司面板主题与用户 logo（v1.53.0）

- 主题状态位于 CompanyPage 根部，初次从 localStorage 读取并规范化为 default/foldingspace/custom 三种白名单结构；默认固定为 foldingspace。根 .ac-page 以 data-ac-theme 标记并附带 --ac-* CSS 变量；主题态局部覆盖 --dsw-alias-brand-primary，配合品牌背景径向渐变、主按钮渐变、卡片边框与选中态，不改变 DSH 外层 chrome/主题。
- ThemePanel 放在顶部 ac-actions 的 details 菜单中，显示默认/空间折叠卡片、当前标识、四色色板、上传文件 input、本地保存说明与恢复默认。上传文件完全在 renderer 内：FileReader→Image→canvas 裁掉透明/近白外边界→420×168 内等比缩小→webp/PNG data URL；paletteFromLogoPixels 在可见有色像素的 24 个色相桶中按饱和度权重选主色与第二强调色，输出受检 hex；无有效彩色像素时回退内置品牌色。无服务器请求，无网络上传。
- 内置 Logo 来自提供的空间折叠透明横版标志，alpha bbox 裁剪后存 brand/foldingspace-logo.png；同一data URL嵌入client使安装后无需网络/路径解析。品牌资产说明独立。主题持久化只按浏览器保存，不写公司台账/导出。
## 角色专属机器人与共享群协作（v1.52.0）

- 单公司单机器人无法表达组织内多个岗位。保留 record.bot 作为业务合伙人兼容槽，为新角色在 record.roleBots[roleId] 存各自 bot；load/save 白名单校验 roleId，冲突检测遍历所有公司的全部角色。companyRoleEntries 统一定义 partner/efficiency/positions，机器人名称默认公司名+角色名。
- startFeishuBotProvision 接收 roleId，仅当该角色未绑定时创建，扫码完成后 bindRoleBot；允许其他角色已在实时路由时新增缺失机器人，因为新 bot 身份不会改投旧消息。删除接口 feishu_bot_delete 按 roleId 调官方 remove 并 unbindRoleBot，只有最后一个 bot 删除才撤销 route。状态返回 roles[]（派生状态/检查/access/会话），旧 bot 字段保留给历史接口与已有测试。
- im-routing 根据 message.chat.bot 在 roleBotEntries 中定位 roleId；被 @ 时唤醒 sessionIdForOwner(company, roleId)。未 @ 人类消息每个角色只记录；仅 partner bot 有资格唤醒合伙人判断，系统提示要求不确定时 @ 对应岗位。其他岗位读取共享 groupLog。sender.isBot 的未 @ 消息不再触发合伙人，避免 bot 互回。每条记录按平台 message id 去重，保存在公司 .state/im-group-messages.json（不进公司台账/统一上下文文件/导出）。
- 合伙人 company_feishu_reply 可传 mentionRoles，服务端读 im.members 群成员中对应 bot 名称生成 <at user_id>；解析失败不发送。岗位机器人发送与通知都根据 roleIdForSession 选择本角色绑定。公司系统提示与上下文加入群协作和人话格式约束；提示中说明当前官方 connector 仅请求 @ 群消息权限，完整未@监听需飞书开发者后台额外授权全量群消息。
- 运营清理：Context Hub 的独立飞书应用被从统一运营群与旧群移出，既有的公司机器人仍保留原群；插件不修改其他独立机器人或群配置。
## 一家公司一个专属机器人：创建即绑定与删除重建（v1.51.0）

- 用户要求流程不再“以换绑处理重置”：未绑定时直接创建并绑定专属机器人，已绑定时不允许重选、更换、单独解绑；想重置只能删除当前机器人后再创建。`client.js` 去掉 `selectedBot` 状态、已有机器人下拉、绑定/更换/解绑按钮；`newBotLabel` 默认公司名并提供名称可辨识提示。`feishu_bot_bind`/`feishu_bot_unbind` 后端保留以兼容旧调用但不再有面板入口。
- `feishu_bot_provision_start` 加公司已绑定机器人 guard，已有专属机器人必须删除后才能重建。`feishu_bot_delete` owner-only：不接受运行中 provision 的公司；调用官方 `imConnector.get/remove`；remove 失败或不支持返回错误且不改绑定；成功后 `unbindBot` 删除 bot/route、清空本公司已完成 provision 视图记录；删除可对 route enabled 的公司执行（用户确认后删除旧机器人即断开旧路由），随后新创建流程可开始。删除只删 DSH 本地机器人记录/密钥/access，不会删飞书开发者后台应用，UI确认和文案说明。
- 新建 provision 参数改为 `admitOwner:false`、`access.users=[]`，使后续统一运营群里其他成员也可以 @ 新机器人；owner 仍由 provision 记录为 bot.owner，可随时在 v1.50 的交流范围控件切回仅创建者。实际现有公司机器人的既有交流权限、群归属和 chat allowlist 保持；新运营群仅作为后续汇集多家公司机器人的目标，不在公开代码中保存真实群名或群ID。
- UI新增说明：同一群可放多家公司机器人；只有被 @ 的机器人会进入对应公司流程并回复，回复使用该公司的专属机器人身份。面板建议名称包含公司名，便于在群里辨认。
- 测试：更新 provision 默认 access 断言；新增 owned bot不能重复创建、route开启也确认删除并移除官方bot/route、删除后重建自动绑定、官方remove失败保留绑定。前端测试更新为无选择/换绑/解绑按钮，创建即绑定按钮在默认名称下可点，删除按钮在路由开启时可按确认发 `feishu_bot_delete`。
## 飞书机器人接入流程与群交流范围（v1.50.0）

- **真实问题**：核查时已有公司的官方机器人已在飞书群且运行中，但 `access.users` 只有创建者，因此官方机器人只把创建者消息交给公司；`imConnector` 的 provision 使用 `admitOwner:true`，所以新建默认「仅我」。公司前端把 `im-bundle` 不可用和路由开启导致的禁用原因只放进 title，看起来按钮不可点击；绑定按钮还要求先手动选择下拉机器人。
- 后端 `feishuBindingStatus().access` 只返回派生 audience（everyone/owner/custom）、usersCount、chatsCount、writable、canRestrictOwner；owner ID 不泄露。`feishu_bot_audience` 仅 owner，mode 限 owner/everyone；校验绑定、平台与启用状态；everyone 设 access.users=[]；owner 用 bot.owner 并拒绝没有创建者身份的机器人。仅替换 users 并原样保留 chats/dispatch/writable，再走官方 `imConnector.update`，不写凭据不直接访问飞书 API。
- 前端 `flowSteps` 根据 bindings 推导四步状态和下一步；`bindBlock` 顶部显示流程清单。`imUnavailable` 与 `routeEnabled` 产生内联 blocker，route blocker 带 `toggleOfficialRoute` 关闭动作。`autoSelectedBot` 只对未绑定且只有一个可绑定机器人自动选中；`bindCandidate` 用于 select 与绑定按钮。观众范围卡展示官方 bot access 的派生状态；扩大为所有人前 `confirm`。顶部/底部按钮与路由逻辑不变。
- 注意：官方 `dsh-im-bundle` 安装启用状态是本机 profile 级，无法从一个云端插件包改变另一台电脑的 profile；如果其他机器 `imConnector` 不存在，需要在该机 DSH「插件」启用官方 bundle，然后刷新公司面板。该公司的直接路由由 `im-routing.js` 接管，官方机器人页的“尚无 Agent 回复”不是本链路故障。
## 效率部无自有在办委托时的空闲退避（v1.49.0）

- 背景：v1.32.3 的 `waiting` 退避只在「全公司没有任何 active 委托且存在 blocked 委托或 open ask」时触发。当其他岗位长期有 active 委托、效率部已完成自己的改进委托时，效率部仍按 `wakeAfterSeconds`（默认 15 分钟）唤醒，每次重新读取 `company_status` / `company_context`；在真实运行里出现效率部连续多次「只核对、无新动作」的高开销唤醒。效率部的职责是围绕自己的委托做效率与基建改进，不应以其他岗位的在办状态作为自己保持高频唤醒的条件。
- 改动：`planWake()` 中新增 `efficiencyIdle = roleId === 'efficiency' && !company.commissions.some(c => c.status === 'active' && c.owner === 'efficiency')`；`waiting = efficiencyIdle || <原 v1.32.3 条件>`。退避只作用于 `floor`，显式短延迟（新委托/答复的 `options.seconds`、60 秒拉前）仍按原逻辑生效；业务合伙人与其他岗位的节奏不变。
- 验证：新增 `efficiency backs off when it has no own active commission even while other roles work` 测试：他岗 active + 效率部无自有 active → 3600；随后给效率部新增委托 → 同一 pending wake 被拉前到 60 秒；效率部自有 active + 他岗 active → 900。旧实现该测试失败（900 ≠ 3600）、改后通过；原有「全公司等待」（3600）、「效率部自有 active」（900)、「合伙人节奏不变」等测试仍通过；全量 149 项测试通过。

## 内置更新预检超时的有限重试（v1.48.0）

- 根因在 DSH 的 `dsh-plugin-manager`：Git 插件更新在有 HMR 时先做 `git ls-remote` 预检，`githubConnectionTimeoutMs`/`gitTransportTimeoutMs` 默认 5000ms；偶发 GitHub 连接慢会报 `dsh: connection to github.com timed out after 5000ms`，返回 `step:'check'`、`result.changed:false`、`result.application:'failed'`、`result.failedAt:'spec-host'`、`packageResult.timedOut:true`（或超时诊断）。这不是索引错误且 profile 未改动。dsh 管理器只是全局配置可延长；插件不修改 DSH 设置/管理器源码，而是在自己的路由调用外层做有限重试。
- `updater.js` 导出 `UPDATE_GIT_RETRY_DELAYS_MS=[1000,2000,4000,8000]`（最多5次尝试）和 `isRetryableGitHostTimeout(result)`，严格限定 `step==='check'`、`result.changed===false`、`application==='failed'`、`stage==='install'`、`failedAt==='spec-host'` 且 `packageResult.timedOut===true` 或诊断含 `timed out after Nms`。`updateBundleWithGitRetry(manager,name,version,options,{delays,wait})` 对同一已固定目标重试并用可注入 wait 便于测试；解析的 `updateRetryDelaysMs` 可配置覆盖（过滤非有限/负/过大，最多5个）。安装阶段、回滚失败、非法版本/兼容拒绝、`spec-host` 非超时错误与索引变化409都不会走重试。
- `/company/update` 改为调用 helper，将 `attempts` 写进 `update-status.json` 并在 JSON 响应返回；若 attempts>1 且仍失败，在保留原诊断后加“已自动重试 N 次”。成功/重启状态保持不变，客户端仍等 5 分钟。测试覆盖 helper 精确形状门槛/最多重试/安装失败不重试，以及路由两次预检超时后成功、耗尽最多3次（测试延迟0）与安装失败 attempts=1。

## 委托长标题摘要与全文（v1.47.1）

- 问题：委托卡的 `<summary><strong>` 直接渲染完整 `item.title`，并设置 `min-width:max-content`。旧版公司可能保留整段初始目标作为标题，于是标题独占一行并向右溢出 `.ac-grid` 的委托列，覆盖岗位列。展开区也没有完整标题可读。
- 改动：`CommissionRow` 生成最多 42 个字符的单行摘要（空白折叠），超出时加省略号；完整标题保留在真实 DOM 的 `title` 属性，并在摘要被截断或规范化时显示于展开详情顶部。CSS 将强标题设为 `min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`，允许窄容器继续安全截断；不迁移、不修改公司台账，历史数据和任意长度标题都生效。
- 验证：`board.test.js` 新增回归：超长委托标题折叠行少于 100 字符、保留可读前缀与省略号，展开正文含完整标题，样式不含 `min-width:max-content`。先加入测试在旧实现失败，修改后通过；全量 146 项测试通过。

## 已完成委托块按需摘要（v1.47.0）

- 背景：`company_status` 每次输出 `companyBrief`，为所有委托逐条打印 detail/进展/来源/前置/下一步/证据；已完成委托的 evidence 也永久重复出现在每次状态读取中，随 done 数量线性增长。`company_context` 也内嵌 `companyBrief`，两者同轮调用时还叠加重复。
- 改动：`companyBrief(company, options)` 增加只读选项 `compactDone`；只有 `company_status` 传入 `{ compactDone: true }`。当 `status === 'done'` 时只输出一行摘要：`- 委托 <id> [done] <标题>（负责：<owner>，完成于 <completedAt>）`；其它状态（active/blocked/paused 等）保持原有完整块。`company_context` 仍调用不带选项的 `companyBrief(company)`，保留 done 的完整 detail/进展/证据。台账与所有写路径不变。
- 验证：用冻结快照比较改动前后同一 `company_status` 输出（38,581 → 22,568 字符，-16,013 / -41.5%），全部委托 id/标题/负责人/状态仍在，active/blocked/paused 的进展/下一步/证据仍完整，待拍板/岗位/计划/历史/能力行仍在；`company_context` 输出长度不变（35,322）且仍包含 done 的完整证据。新增 `company_status compacts done commissions to one line while context keeps full evidence` 回归测试，旧实现失败、改后通过；全量 146 项测试通过。

## 运行操作收敛到公司卡（v1.46.0）

- v1.45 的多公司切换项曾额外放 `.ac-chip-run` 小按钮。按用户反馈，外部按钮不符合“先进入具体公司再操作”的心智模型：v1.46 删除 `.ac-company-tab` 包装、`.ac-chip-run` 节点与样式、`run.pauseShort/run.resumeShort` 文案；每个 switcher 项是单个 `.ac-chip` 选择按钮，只携带 StatusDot、公司名、`.ac-chip-state` 状态文字和待审批数。
- 唯一启停入口是选中公司的 `.ac-hero` 内 `.ac-hero-actions` 的 `.ac-run-toggle`（在「导出公司包」左侧）。保持暂停红边框/开始运行绿边框、按钮文字 `run.pause/run.resume`、非交接公司才显示；点击只对当前选中公司 `runAction`，API/权限/状态逻辑不变。交接公司仍需下方确认。
- board 测试现在断言 switcher 两个项都是 ac-chip 且没有任何 ac-chip-run/ac-run-toggle 位于外部；卡内仅一个运行控制；保留顶部只创建/导入、无说明条、红绿样式与按钮顺序断言。

## 运行按钮精简与位置调整（v1.45.0）

- 删除 `.ac-runbar` 状态解释条及只给它使用的 `run.activeTitle/activeHint/pausedTitle/pausedHint/handoffTitle/handoffHint` 文案；状态继续由 `.ac-badge` 和文字「运行中 / 已暂停 / 待确认」表达。交接暂停仍由下方交接块处理。
- `.ac-hero-top` 增加 `.ac-hero-actions` 右对齐组：非交接公司先放 `.ac-run-toggle`（「暂停运行」/「开始运行」，`aria-label` 带公司名），再放「导出公司包」。`.pause` 边框/文字用 `--dsw-alias-state-error-primary` 红色，`.start` 用 `--dsw-alias-state-success-primary` 绿色；hover 用同色浅底。窄屏 actions 换行靠左。按钮仍调用带 target 的 `runAction`，不再有说明文字。
- 多公司 `.ac-chip-run` 同样固定加 `pause` 或 `start` 类并使用红/绿描边，保留「暂停/运行」短标签和 target 行为。新增测试检查按钮位于 export 左侧、顺序、暂停/开始状态文案及颜色样式类；验证顶部仍仅两个动作。

## 写入类工具回执减重（v1.44.0）

- 问题：`company_add_commission`、`company_update_commission`、`company_add_position` 的返回摘要曾附带整份 `companyBrief`。该简报为每次唤醒与总览服务，列出全部委托的详情、进展、证据与全部岗位描述，长度随台账线性增长；写入类工具的回执只需要确认本次操作，整份回显会造成重复的上下文注入。
- 改动：三处成功回执改为短确认——新增委托保留 id、标题与负责人；更新委托保留 id 与当前状态；新增岗位保留 id、名称与启动/待核对结果；并在句末提示需要完整状态时调用 `company_status`。回执不再内嵌 `companyBrief`。`company_status`、`company_context`、台账写入与校验逻辑均未改动。
- 测试：新增 `write tool receipts stay concise instead of echoing the whole company brief` 回归测试，断言三类回执不含完整简报、长度分别低于 260 / 180 / 260 字符，且更新后的进展与证据仍可由 `company_status` 读取；该测试在旧实现上失败、在改动后通过。全量 145 项通过。

## 公司卡运行状态与每公司启停（v1.43.0）

- 顶部 `.ac-head/.ac-actions` 只保留新建公司、导入公司包；不再渲染模棱两可的目标公司运行按钮。`runAction(action, target = selected)` 可接受切换项传入的具体 `entry`，请求体使用 `target.dir/target.workspaceId`，成功后选中目标公司并重新加载；导出仍沿用 target 的公司名、台账与 optional efficiency。这样从任何公司切换项点击启停都不会误操作当前选中的另一家。
- `running` 定义为非暂停且非交接（`!paused && !needsHandoff`）；`runState` 区分 running / paused / handoff。公司卡片名旁 `.ac-badge` 带状态色（绿运行、橙暂停/待确认）；`.ac-runbar` 在卡片顶部、目标之前，以 `role=status aria-live=polite` 显示当前状态及说明，非 handoff 公司在右侧有 `.ac-run-toggle` 按钮「暂停这家公司/启动这家公司」，点击调用 `runAction('pause'|'resume', selected)`；handoff 不显示直接运行按钮，继续用下面的交接确认。
- 多公司 `.ac-switcher` 将每家公司改为 `.ac-company-tab`：可切换的 `.ac-chip` 内含 StatusDot、公司名、`.ac-chip-state` 文字（运行中/已暂停/待确认）与待审批数；旁边独立的 `.ac-chip-run` 是小号「暂停/运行」按钮，`aria-label` 带公司名，调用 `runAction(paused?'resume':'pause', entry)`，不要求先切换。`busy` 时这些按钮禁用。handoff 公司不显示快捷运行。
- 样式复用现有状态色 token；窄屏 runbar 换行且按钮占满整行。顶部创建入口在无公司时仍是主按钮；已有公司时新建和导入并排展示。

## 创建即运行、可选效率部与短委托标题（v1.42.0）

- `startNewCompany(dir)` 只由 `/company/prepare` 在可选的效率部授权成功后调用（不用于导入、恢复或普通 bootstrap）。它先写 `paused=false/autoContinue=true/needsHandoff=false`，并为 `memberSessionIds` 中每个成员以 `immediate:true, seconds:1` 安排 `AUTO_TITLE_PREFIX` 首轮启动唤醒；`planWake` 在 `immediate` 时允许低于常规 60 秒下限。已有旧暂停/交接公司不会被自动启动，仍由面板确认恢复；导入导出仍 `needsHandoff:true`。唤醒通过现有 `schedule.create` 投递，自动续跑链在首轮 turn/end 后由既有逻辑接管。
- 效率部可选：请求字段 `includeEfficiency` 默认 true，`seed` 的选项 `includeEfficiency:false` 将 `efficiencyPartner` 规范化为 `null`、跳过效率委托及效率部上下文；`provision` 只为真实存在的席位建会话，`members` 计数为 1+可选1+岗位数；`normalizeCompany` 明确保留输入 `null`，`portable.project` 也保留显式关闭状态。`grantEfficiencyMaintenance` 对未开启公司 fail closed；`company_add_commission` 不允许给不存在的 efficiency 角色建孤立委托；`parallel`、`companyBrief`、系统提示词、`CompanyPage` 的公司元信息、权限提示/按钮与 `EfficiencyCard` 均仅在效率部存在时显示或提示。UI 新建表单的权限复选框与提交门禁只在效率部开启时出现/生效，关闭时新建按钮可直接用。
- `seed` 第一条业务合伙人委托：`title='拆解并推进公司初始目标'`，`detail='老板提出的公司目标：<initialRequest>'`（无目标时保留明确无目标说明）。初始目标仍由公司目标 `context.origin` 与 `initialRequest` 读取，委托卡不再把初始设定当作标题。

## DSH 工具权限审批镜像与双通道应答（v1.41.0）

- `approval-bridge.js` 是 Host 侧的 `approval/request` prepend 应答者。所有请求（不限公司成员）进入内存 Map，`toolApprovals` 经 `/company/state` 公开给 owner 面板；`locateSession` 只给公司绑定成员附加 companyDir/companyName/memberName，其余标记为其他 DSH 会话。`reason` 取官方 displayReason 或 reason，截断控制字符，不复制原始工具参数/凭据。列表不写台账、公司包或日志。
- 保留官方浏览器应答者：桥接先调用 `next()`（远程网关会继续展示原对话审批），并将该 Promise 与面板决策竞速。官方结果 `allowed-once|rejected|cancelled` 先到时移除面板卡片；`unavailable` 表示无远端应答者时不立即丢弃，继续等公司面板；abort 取消并清理。
- 面板 `answer_tool_approval` 仅 owner，接受 `allowed-once` 或 `rejected`，不提供 always/记住。面板先答时桥接调用当前 `typertGateway` 的 `settleRemoteEvent(pending,{kind:'result',value:outcome})` 清理远程 pending，并向客户端推送该 pending 的 cancel，避免原对话残留旧提示。gateway 可能没有公开写下“结算”的方法（只有查 pending/注册），所以通过能力检测访问；若未来 DSH 改内部结构则面板应答仍完成当前工具请求，但旧对话提示可能残留，应回退只用对话审批。
- 插件加载前已存在的远程 pending approval 可以从网关内部 `pendingRemoteEvents` 的公开运行时形状补捞到同一列表；这类记录以 gateway pending 为源，面板作答直接结算远程源，不重复开启 waterfall。插件卸载时清掉桥接的 gateway 镜像，旧 handler 的 closure 仍可由官方远程应答自然结算。测试只操作内存 mock gateway，无真实敏感工具权限自动授予。
## 自动补登误判修复（v1.40.0）

- **触发边界**：自动补登是“会话里已经发起真实验证但没调用 company_ask”的兜底，不是对普通操作建议的提取器。`detectVerifiedAction` 要求直接请求句（扫码/打开验证链接/输入设备码/完成验证）**并**有 `hasVerificationArtifact`：验证类 URL（device/verify/oauth/authorize/authen/qr/scan/login，排除 docs/help 等普通链接）、机器可读 `verification_uri`/`verification_url`/`device_code`/`user_code`/`qr_code` 字段或图片/二维码 part；普通登录指引与纯文本永不触发。`hasVerificationArtifact` 只在内存中检查 parts/工具输出，raw 文本不进 company.json/history/log。
- **本轮信号**：`session/event` 维护每会话内存信号 `autoAskSignals`；非 assistant/tool 事件若含验证入口则标记 `toolSignal`；真实 `user/message` 重置该会话信号；`turn/end` 后由下一条用户消息重置。助手消息本身含工具/图片/链接入口时也在该轮读取。手动 `company_ask` 仍走 `detectAction(question)`，不改变用户主动提问能力。
- **去重与防复活**：`autoAskFingerprint(sessionId,kind,body)` 先移除代码块、URL、8 位以上字母数字串和 4 位以上数字，再做小写去标点哈希，生成 24 位 hex；自动 ask 只写 `autoFingerprint`（不含原文）。`priorAutoAsk` 检查同会话同 ownerAction 同 scope：任一 open、已答/已撤下/失效且同指纹，或无指纹的 legacy 自动 ask，均拒绝新建；同会话已有任何 open ask 也拒绝。`company_stop_reminder` 把状态置 withdrawn 后记录仍在，因此下一次相同请求不会复活；要重新提醒请由岗位手动调用 company_ask。新请求若文本实质不同且此前无同指纹结束记录，可在新轮次生成（仍需真实验证入口）；但已有 open ask 不重复。
- **测试**：`owner-action.test.js` 测 detectVerifiedAction/hasVerificationArtifact/fingerprint/priorAutoAsk；`operations.test.js` 用 session/event 回归普通指引不触发、纯文本不触发、工具 device verify 入口触发、重复事件幂等、手动 open ask 阻塞、stop_reminder 后新 URL/新 user_code 不复活、answered 后不复活、真实用户消息重置信号、company.json 无 URL/验证码/私有正文。未接真实登录服务，真实扫码/设备登录由用户自行完成；不存在通过关闭自动补登绕过。

## 审批卡进入提问会话（v1.39.0）

- `AskItem` 接 `sessionId` 与 `openSession`；卡片头部 `.ac-ask-head` 使用左右布局，右上角为 `.ac-ask-open` 按钮，点击调用既有 `ctx.uiWorkspace.openSession(sessionId)` 打开 DSH 会话，用户可在原会话里交流。按钮 `aria-label` 带问题文本，禁用时带说明 title。
- 会话解析：`askOwnerSessionId(company, ask)` 先取非空 `ownerSessionId`；旧审批缺失时按 `ownerRoleId` 映射 `partner → company.partner.sessionId`、`efficiency → efficiencyPartner.sessionId`，其他角色 id 映射当前岗位。没有可进入会话时按钮存在但 disabled；不推断、不新建会话、不改审批投递/答复语义。

## 飞书统一通信（v1.38.1）

- 身份分层：`dsh-feishu` 的飞书用户账号是共享的**身份授权**，由官方插件通过 `connectorAccounts` 完成 sign-in；`ctx.imConnector` 管理的机器人是每家公司独立的**应用身份**，由官方 Lark 平台 `provision` 完成扫码创建并把密钥留在官方凭据记录。公司插件不实现 OAuth 或机器人注册，不接收 App Secret。
- 管理入口在「统一上下文 → 飞书通信」：账号卡可发起登录，机器人卡可输入名称扫码创建/取消/绑定/解绑/检查，与已有机器人绑定并列；创建成功自动绑定公司。状态卡只展示安全字段（账号名/共享数，机器人标签/脱敏 App ID/运行态/检查结果）。
- 账号登录反馈（v1.38.1）：公司插件订阅官方 `connectorAccounts.watch`，只保留飞书账号项的 phase/status/detail/failure、operation id/authorizationUrl/cancellable、result notice。账号卡显示进行中状态、https 授权链接、取消按钮和失败信息；操作期间登录按钮禁用，面板按 1.5 秒轮询直到账号就绪、失败或操作结束。重复点击不会第二次调用官方 start，官方若仍报 another account operation is in progress 也转为幂等 pending 响应。取消走 owner-only 的 `feishu_account_login_cancel` → 官方 `connectorAccounts.cancel`，仅 official display 标记可取消时可用。watcher 在插件卸载时 abort，链接不落盘。
- 实时传播复用 DSH 官方 `ctx.im`：`dsh-im-bundle` 的机器人适配器是唯一长连接。`im-routing.js` 作为 `im/message` waterfall 监听器，仅匹配启用路由的绑定公司：用 `imConnector.get(botId).satoriId` 对 `message.chat.bot` 校验；只认 `via:'platform'`、发送者非自身且 `addressed` 的消息；对暂停/交接/停用自动运行的 company 返回 `next()`。成功调用 `sessionController.prompt` 唤醒该公司的当前合伙人会话，稳定 requestId 去重并返回 `{kind:'handled',by:'agent-company',sessions:[...]}`；异常只记安全错误、不改绑或吞掉其他监听器。
- 出站：`company_feishu_reply` 只允许当前公司会话且该校已启用的绑定机器人使用；`chat` 与可选 `message` key 必须属于绑定 bot 的 `satoriId|...`，文本长度上限 12k；调用 `ctx.im.send(chat, markdownFragment, {quote})`，只有 `confirmed`/`partial` 才报告成功。不写入对话正文到公司台账/日志。
- 绑定/路由文件仍只在本机，新增 `route:{enabled,updatedAt}` 白名单字段；解绑/更换 bot 清 route，创建或更换 bot 前要求 route 已关闭。v1.38.0 已彻底移除旧全局 lark-cli 单实例桥：不启动旧运行时、不暴露折叠 UI/`company_im_setup`、旧 action 无 lark-cli 回退；遗留 `feishu-live.json` 不读取/阻断/改写。`im-live.js` 仅保留只读账号/CLI 状态助手。
- **入站所有权与三条边界**：官方 IM 的接收、去重、消息存储、托管 dispatcher 会话全部由 `dsh-im` 负责；`dsh-im-connector` 已把每个官方 bot 的 `access` 通过 `ctx.im.sources.provide` 注册为接纳规则，并把 `dispatch` 的 `cwd` 用于托管会话目录。agent-company 不再自建长连接或消费 lark-cli 事件，只在官方 dispatcher 前加一个 `im/message` 外层守卫：消息的 `source.id` 必须是 `im-connector:<已绑定botId>`、bot 必须是该公司的绑定机器人、`access.chats` 非空且包含当前 chat、`access.users` 允许发送者、`dispatch.cwd === 公司目录`、公司运行中且旧 `feishu-live.json` 未启用；否则返回 ignored 并写脱敏审计。未绑定且没有公司 dispatch 的其他 bot 原样交给 `next()`，不干扰其他插件；dispatch.cwd 落在公司根目录却无绑定的 bot 直接阻断。该守卫不把消息投递到 `company.partner.sessionId`，也不声称实现了这种投递；官方 dispatcher 在 `im:dispatcher:<source id>` 托管会话中按 bot 独立运行。
- **入口与不静默改写**：owner 可在官方 Bots 页编辑分派与允许聊天，或调用 owner-only `feishu_inbound_enable`（可传 `agentPreset/provider/model/chats`、`cwd` 固定为公司目录、`writable=true`、公司边界 prompt）与 `feishu_inbound_disable`（只移除 dispatch）。动作只改官方 `ctx.imConnector` 的 bot.access（不复制/不保存凭据、不改公司台账）；官方托管分派与公司直连路由互斥；v1.38.0 起遗留 `feishu-live.json` 不再阻断或影响任何新路径。
- **出站**：`company_im_notify` 工具在 `index.js` 内确定调用方所属公司（companyForAgent 的绑定会话或公司目录 fallback），拒绝暂停/交接公司；校验 summaryId/chatId/content（长度、控制字符、凭据/验证码模式），只允许本公司已绑定且运行的官方机器人；以官方机器人 `access.chats`（必须非空）为唯一允许列表，空列表拒绝（因为官方空表示全放行），`observe_only` 群拒绝；要求 `im.chat(chatKey)` 已接纳且 bot 一致，调用 `ctx.im.send(chatKey, content, {operationId})`（不传 session，host-originated；这是官方文档说明的只读准入 gate 路径）。operationId 由公司路径哈希 + summaryId + content SHA 生成；官方回执 `confirmed` → confirmed；`failed` → failed；`partial/uncertain/未知/异常` → uncertain。返回结构含 status/operationId/summary，不被拒绝内容回显；不读/写 token 或 company.json。鉴权/幂等/接纳由官方存储负责，不绕过私有 store API。
- **测试边界**：自动化测试以 mock `ctx.im`/`ctx.imConnector`/`im/message` 事件验证路由、来源/目录/允许聊天/发送者、遗留配置不再阻断、空 chats、未接纳、observe_only、confirmed/failed/uncertain/partial/throw、同 operationId 只发布一次与失败不写成功；未运行真实飞书群 E2E（无真实登录/绑定/群消息），留待用户更新到 v1.36.0、绑定官方机器人并另行授权后独立验证。

- **两种官方入站模式与优先级（合并实现）**：公司可在面板开启 `feishu_enable` → `route.enabled=true`，此时同一 `im/message` 守卫在通过机器人/公司/source 校验后放行给后面的 `im-routing`，直接唤醒公司当前合伙人会话并可用 `company_feishu_reply` 回复；官方 `access.dispatch` 可以留空，沿用本公司官方机器人的长连接。若不启用公司直连路由，则可使用 `feishu_inbound_enable` 配置官方托管分派会话（`dispatch.cwd` 固定公司目录，要求非空 chats，`company_im_notify` 出站摘要仍可用）。公司直连路由优先；旧桥已移除，公司直连路由始终只走官方 IM 服务。


## 飞书公司绑定（v1.35.0）

- 用户账号与机器人是两层官方能力：`dsh-feishu` 管理一个官方默认用户账号（多公司可共享引用，令牌/CLI 配置不进智能公司）；`dsh-im-bundle` 的 `ctx.imConnector` 管理多台独立机器人（每机器人在 DSH 凭据存储有独立密钥）。
- 智能公司只在 `~/.dsh/agent-company/feishu-bindings.json`（0600，白名单字段、原子替换）保存每公司的 `account:{accountRef,boundAt}` 与 `bot:{botId,label,boundAt}`。`botId` 全局独占，冲突 409；解绑不影响其他公司、不退出共享账号、不删除或停用官方机器人。v1.38.0 起旧 `feishu-live.json` 单例桥已移除，不再作为多公司绑定模型。
- `GET /company/feishu-bindings?dir=` 与管理动作 `feishu_account_bind`、`feishu_account_unbind`、`feishu_bot_bind`、`feishu_bot_unbind` 全部 owner-only；读取账号只调用现有只读 `getFeishuAuthStatus` 并只返回脱敏状态；机器人读取只调用 `ctx.imConnector.list/get/state/check`，只返回 `botId/label/masked appId/state/readiness`。接口和界面都不含 token/secret；绑定失败不会写 `company.json`。
- 统一上下文「飞书通信」tab 的公司绑定区提供两个主动作「绑定飞书账号」「绑定机器人」，并展示共享公司数、共享账号影响警示、机器人状态与就绪检查；账号未验证时禁止绑定并指引去官方插件页；无可用机器人/无 IM bundle 时禁用选择并说明。缺 `ctx.imConnector` 或 `getFeishuAuthStatus` 不可用只降级本区功能，不影响其他页面。
- v1.36.0 已补上官方 `im/message` 入站路由与 `company_feishu_reply` 出站回复；仍不支持多个不同用户账号槽，账号为官方默认账号的共享引用。

## 审批回复图片（v1.34.0）

- 「需要你拍板」的每条审批有文本回复框与图片入口：文件选择或粘贴图片，缩略图可移除，错误会就地提示；没有文字时也允许只发图片，点选项时若有待发图片会一并提交。校验沿用反馈图片的边界：最多 9 张、单张 ≤10 MB、合计 ≤24 MB，仅 PNG/JPEG/WebP/GIF。
- `POST /company/action` 的 `answer_ask` 接受 `images`（`name/mediaType/data`）。服务端校验后通过 DSH `attachments.saveImage` 取得附件引用写入 `ask.attachments`；`company.json` 不写 base64。答复通知使用 `sessionController.prompt` 的图片内容块直达原提问会话；没有 controller 时只在图片已存为可回显附件时安排唤醒，否则如实报告未确认送达。
- `company_answer` 保持只读，返回文本摘要与图片内容块。`answer` 可以为空（图片-only 答复）；历史、回执和公司视图用图片数量标记，不把用户文本拼进系统通知或扩大授权。

## 已绑定岗位的重绑入口（v1.31.0）

- 面板 CompanyWork 对已有 `sessionId` 的业务岗位在「打开岗位会话」旁显示「重绑新会话」；仅在岗位属于工作区时显示。不改变未绑定岗位的「新建岗位会话」，也不给 `partner` / `efficiency` 特殊角色增加此入口。
- 点击先 `window.confirm`，取消不发请求；确认后调用注入的 `startPosition(workspaceId, positionId, positionName, true)`，由 `uiWorkspace.startSession` 在新会话中发送带 `positionId` 和 `force=true` 的 `company_bind_position` 指令。新会话绑定前旧会话仍是当前绑定，失败不会损坏台账；绑定成功后旧会话保留、不再自动续跑。模型、权限、岗位与委托不变。
- 这是为「原会话已不可继续（例如历史引用已删除附件）」提供的最小恢复路径，不改变绑定 API 本身；`force` 仍仅由 `company_bind_position` 校验，UI 不能直接改台账。

## 异常结束后的续跑（v1.29.0）

- `turn/end` 的 `completed` / `max-tokens` / `blocked` 续跑逻辑不变。`aborted`（含 disposed）和非配额的 `error`（如连接中断 TRANSPORT）也调用 `armAutoWake`，退避至少 300 秒，提示写明结束原因并要求先 company_status、从断点继续。
- 配额/限流（QUOTA / RATE_LIMIT / insufficient balance 等）仍走原有的至少 1800 秒恢复重试。公司暂停或 autoContinue=false 时一律不排；同一会话已有待触发公司唤醒时不重复排。

## 效率部自动唤醒的职责边界（v1.29.1）

- 效率部自动唤醒使用「效率部基建复盘」提示：只围绕运行效率、协作机制、AI 基建与 OKR/目标治理，按已有迭代、审计和证据找可验证约束。
- 明确不是业务值班：不检阅或播报具体业务任务状态，不替业务合伙人和岗位逐项催办、验收；业务任务推进仍由业务合伙人复盘和岗位自动续跑负责。
- 没有新证据或可验证的改进时保持静默，不输出业务任务清单、不重复报告无变化；有流程/插件改进用 `owner=efficiency` 委托推进，需要业务决策只给建议。

## 新委托与完成回报的提前唤醒（v1.32.2）

- `company_add_commission` 为负责人排 60 秒唤醒、`company_update_commission` 在完成/受阻后 60 秒唤醒合伙人时，若该会话已有本公司的普通自动续跑唤醒（`[公司续跑] <公司名>`），不再因「已有待触发唤醒」而丢弃请求：把同一条待触发唤醒重排到 60 秒后并刷新提示文本，仍只保留一条。
- 只提前本公司自己的普通续跑唤醒；`核对拍板`、`老板反馈`、配额恢复重试、异常结束后续跑、`[公司提醒]` alarm、其他公司的唤醒都不改动，已比请求更早到期的唤醒也不延后。没有显式秒数的续跑去重语义不变。

## 插件与独立中枢的边界（v1.33.0）

- 中枢服务代码、组织/身份数据模型、HTTP 协议、Dockerfile/Compose 与完整协议测试全部在独立仓库 `FoldingSpaceIntelligence/agent-context-hub` 维护；本插件只保留客户端接入（服务入口、创建/邀请/加入、飞书轮询、同步与状态展示）。
- 插件包清单不再含 `gateway/*`。`context-network.test.js`/operations.test.js 使用明确标注为 test-only 的最小 HTTP 测试替身，真实中枢回归在独立仓库运行，避免被测服务与客户端混在一起。
- 中枢 v0.3 核心：网络 → 公司 → 部门/人员成员关系/岗位/上级；人员由飞书 OAuth 身份在同一网络匹配；公司拥有飞书机器人记录（来源、外部 app id、负责人）；电子工牌通过公司工牌入网码 + 飞书 OAuth 绑定到人员及公司；通知按 `dsh`、`feishu`、`passport` 分别记录投递状态。DSH 读取即送达，工牌 ACK 即送达，飞书目前只排队（真实机器人发送器是后续细节）。

## 效率部空闲等待退避（v1.32.3）

- `planWake()` 的等待退避（3600 秒）从「仅普通岗位」扩展到效率部合伙人：当公司没有任何 active 委托，且存在 blocked 委托或 open ask（整个公司在等老板/外部）时，效率部自动唤醒也退避到 1 小时，不再按 `wakeAfterSeconds`（默认 15 分钟）空转读取上下文。
- 有 active 委托时效率部保持原节奏；业务合伙人的复盘节奏（`plan.reviewEverySeconds`）不受影响；老板答复/新委托/完成回报仍通过直接 prompt 或 v1.32.2 的 60 秒提前唤醒触达相关会话。只改 `waiting` 的角色条件一行。

## Agent Context Hub 与 AI Passport（v1.32.0 多网络）

- 统一上下文的第四个 Tab「Context Hub」负责唯一的管理入口：服务 URL → 网关健康检查/版本/来源校验 → 选择创建新网络（填名称）或加入已有网络（填邀请码）→ 云端飞书 OAuth 授权（或本地显式 dev-auth）→ 入网 → 同步。UI 不提供手工粘贴 token，也不把 token 回传浏览器。
- 网关是通用控制平面，启动时为空：不预置任何真实公司、运营网络、品牌、人员或服务器。组织必须由飞书验证的真人所有者建立；任意已验证公司可创建网络并成为管理员，管理员生成默认 7 天的一次性邀请码，另一台电脑上的公司凭码加入。网络为邀请制且在网关内多租户隔离：每个网络分开保存成员、上下文、链接、消息、通知、设备和凭据；共享条目带来源、key upsert、更新时间；消息定向/广播；工牌通知按真人所有者排队并按 recipient+dedupeKey 幂等。
- 数据最小化：UI 同步只发布名称/公开目标和 open asks 的指针型待办摘要，不发布完整台账。外部内容在模型上下文中只作背景；不因网络内容改变审批或调用工具权限。工牌通知只提醒去面板，不是审批动作，不含选项/附件/凭据。
- 凭据：网关 bearer 存本机独立0600文件、按公司目录哈希索引，凭据只对应一个网络成员；不进 `company.json`、`/company/state`、`company_context` 或导出。邀请码只显示一次、网关仅存哈希，非管理员不能生成邀请。生产硬化方向：改用 DSH credentials 服务、撤销/刷新、HTTPS强制、数据库与限流。真实飞书 OAuth 代码已实现但本环境无应用凭据，未做真实联调；dev-auth 仅在显式本机开关下启用。
- 工牌：基于 ai-passport main 硬件基线，主线 BLE 经手机伴生 App 的加密自定义 GATT，WiFi直连为第二阶段；NFC/USB 不作通知通道。当前固件无通知成品，P0身份/独立UI→P1 BLE通知与NSP持久化→P2 WiFi→P3量产。所有续航按电池侧实测；理论预算30天需<0.69mA平均。详见 `docs/CONTEXT-NETWORK.md`。

## 效率部合伙人自动维护插件与创建时一次授权（v1.28.0）

- 默认身份里内置官方仓库 `https://github.com/FoldingSpaceIntelligence/dsh-agent-company`，以及主动改进插件（最小改动、测试、commit、验证后 push、按 RELEASING 流程发版）的职责。未获授权时只诊断和提议，不能改插件源码或推送。
- 授权在创建效率部合伙人时向老板一次申请：创建公司表单有必须勾选的权限确认；已存在但未授权的效率部合伙人显示公司级「申请维护权限」；旧公司没有效率会话时，确认会创建、挂载、授权并绑定该公司的效率部合伙人。
- 确认后由 Host 调用 DSH `permissionPresets.setPreset({sessionId,preset:'danger-full-access'})` 并验证返回值，再把 `efficiencyPartner.maintenanceAccess`（sessionId、仓库、预设、范围、grantedBy、grantedAt）记入公司台账。授权仅在 DSH 返回成功后记录；缺少能力或失败时不记为已授权。
- 权限绑定到该效率会话。强制改绑新会话会清掉授权，导入恢复也不继承；老板重新在面板确认即可。已授权时不重复发送通知。未授权时公司仍可正常运行，只是不能修改插件代码。技术上的完全权限较宽，提示中限定只用于本插件维护，不得提交公司台账、客户资料、凭据、隐私或密钥；GitHub 凭据由本机 Git 配置提供。

## AI合伙人值班与图文反馈（v1.27.0）

- 值班标题为「AI合伙人值班」，反馈输入框直接位于标题下方并始终展开，不再折叠在底部。
- 支持粘贴图片和选择图片，带缩略图、文件大小和逐张移除；上限 9 张、单张 10MB、合计 24MB，仅 PNG/JPEG/WebP/GIF。
- 提交时文字与图片作为同一条 prompt 的 content 一起送到本公司的业务合伙人会话；图片由 DSH 会话控制器核验并转为持久附件，不写外链、不落公司台账 base64。台账只留名称、类型、字节数和摘要。
- 公司暂停时只保存并明确提示未发送；没有 prompt 控制器的旧安装不偷偷丢掉图片只发文字，直接提示失败。HTTP 重试沿用 clientId，对文字和图片摘要做一致性校验。

## 手动更新

- 按钮只读取公开的 DSH format-1 索引，点击时才检查；不自动更新。索引里列出的目标版本用 Git 完整提交固定，实际替换由 DSH 插件管理器完成。
- 只有固定提交的 Git 安装可用站内一键更新。其他安装方式会显示不可用原因，不改写 profile，也不绕过 DSH 的版本兼容检查。
- v1.25.0：上一次更新结果写入 `update-status.json` 并随 `/company/state` 返回；HMR 重载替换组件后面板仍显示成功（「上次更新 v1.23.0 → v1.24.0 已完成」）/失败/未完成，不再因为 React 状态丢失。更新请求最长等 5 分钟、安装确认再等 5 分钟（本机实测 1.24.0 用了 3m6s，旧 180s 必然超时）；更新中提示插件会短暂从侧栏和插件列表消失，请不要到「发现」重复安装。DSH 0.3.0-rc.3 的 Git 更新在 HMR 下会先移除旧包再安装，窗口可长达 1–3 分钟（客户端原因见 issue #1）。
- 更新失败由插件管理器恢复旧版本；若原版本或新版本无法继续服务，面板显示失败原因，不用“检查成功”代替安装结果。

## 组织与并行

- 一家公司有一个公司目录、一个 DSH 工作区和五个独立成员会话：**业务合伙人、效率部合伙人**及营销获客、独立站与履约、产品与 App 三个常驻岗位。
- **同类智能公司都默认带自己的效率部合伙人**（v1.26.0 固化）：它维护本公司的运行效率、协作机制、AI 基建，提出并验证流程和插件改进，支撑业务合伙人；只做 `owner=efficiency` 的改进委托，不能改业务总计划、目标、优先级、岗位，不能暂停/恢复公司或代替业务判断。业务合伙人仍负责经营规划、岗位与验收。
- 业务合伙人做业务统筹、拆分和验收；效率部合伙人保持公司自身高效并支撑业务合伙人；岗位是各自领域的规划与验收者；临时 subagent 是执行的手，不冒充常驻岗位。对外发声、下单、付款等关键动作仍逐项由人拍板。
- 同一份运行准则写入每个成员的会话系统提示；自动续跑、配额恢复和手动唤醒都带【并行工作指令】。岗位只处理 `owner` 是自己的委托，独立工作直接并行，只有真实前置依赖写入 `dependsOn`，受阻时切换独立任务。
- 谁改变业务事实，谁用 `company_update_commission` 同时回传 `progress`、`evidence` 及 `source`、`next`；谁改变关键事实，谁留带日期证据。实时台账优先于最新日期证据、统一摘要和旧简报。共享文档指定一人合并，不互相覆盖。
- 交接默认暂停。用户核对目标、规则、成员后，在面板确认交接，五个成员才各自获得下一次唤醒。确认前不运行业务。暂停取消所有成员待触发唤醒；恢复为所有成员排程。

## 新机与交接

- 空公司根首次启用本地 bundle（`cordis.patch.yml` 中 `bootstrap: true`）时，插件创建 `我的 AI 公司` 目录、注册 DSH 工作区，并创建业务合伙人、效率部合伙人和三个岗位的独立会话；保持暂停、交接中。
- 已有非空根不会自动导入或接管。可在不属于公司的安装会话里调用 `company_setup`：不传参数只适用于空根；已有根时显式给新 `name`（可带本人明确的 `initialRequest`）。已有暂停交接目录用 `existingDir` 补齐。导入已有快照只传新 `name` 与可信 `.company.json` 的绝对路径 `source`。
- 工作区/会话创建回执丢失时可重试：先记 `pendingSession`，检查真实工作区成员，再继续，不重复新建或替换已有成员。完成前用真实 `workspaceId`、路径、互异成员 ID 核验。
- 迁移包只含脱敏台账（含当前计划、里程碑、任务排期与最近复盘）和精选文档，不含本地权限、调度器、IM 配置、登录、原始问答或内部基建实测日志；到新机需重新登记实测。旧版包兼容导入但缺计划与排期，面板会提示。详见 [MIGRATION.md](MIGRATION.md)。

## 效率部：运营效率、AI 基建、公司实际能力

经营命脉、五环节复核及其状态/优先项属于业务复盘和公司大脑，不是效率部的模块，也不读取 `brain.review` 作为效率分数或排序依据。如非必要勿增实体：同一事实不在效率部重复成第二套经营卡片。公司经营复盘表格式仍在 [REVIEW.md](REVIEW.md)，由对应经营流程使用。

### 1. 运营效率（观察执行过程）

只对有起止时间的真实记录计算近 30 天中位时长，包含等待：

- 执行：委托立项到带证据完成。
- 决策：提请到本人答复。
- 信息同步：答复到负责人首次同时回传 `progress` 与 `evidence`；首次回传不可被后续更新覆盖。没有可靠时间戳显示“待测”，不从最后更新时间倒推。
- 协作现状：在办委托四项（进度、证据、来源、下一步）齐全数 / 在办数、等待前置数、受阻数；当前尚待答数单独展示。

回传时间只是回传覆盖代理，不等于已读、已执行或业务成功。未答问题中超过一天的数量单独提示，不与响应中位时长混算。小样本显示样本数，不生成绩效排名。

### 2. AI 基建完善度（0–100，按证据分档）

五类等权，每类 20 分，累计六级每级 4 分。每类必须按顺序满足的验收条件见 `efficiency.js`（也可能通过 `company_efficiency_update` 工具说明读取）：

| 跟踪项 | 首次达到 L1 | L2 | L3 | L4 | L5 |
|---|---|---|---|---|---|---|
| 模型与 Token 路由 `routing` | 记录任务、模型和 Token 用量 | 按难度分流，设置预算与回退 | 同一批样本对比质量和成本 | 统计每次验收通过的成本与延迟 | 持续监测质量退化并验证回滚 |
| 电脑与 Harness 工具 `harness` | 在目标电脑完成一次可核验操作 | 关键流程权限与故障清单 | 重复测试成功率与人工接管率 | 验证中断恢复、幂等和回滚 | 版本升级自动回归并追踪事故 |
| 公司数据资产 `assets` | 委托有来源、时间与证据 | 业务对象可按唯一标识追溯 | 校验去重、权限、时效和覆盖率 | 抽样检索比对原始记录 | 持续监控漂移，验证恢复与复用 |
| 真实业务反馈 `outcomes` | 真实外部事件与原始回执关联 | 来源、结果和损失可对账 | 排除内部测试，复核转化分母 | 对照实验确认改动对业务的影响 | 持续复测并将偏差回写决策 |
| IM 系统接入 `im` | 消息接口有受理回执 | 入站事件正确归属到委托 | 请求、答复、执行回传逐项关联 | 补测超时、重放、去重和权限 | 监控漏达、延迟和备用通道 |

- 只有绑定成员运行中可通过 `company_efficiency_update` 的 `audit` 登记 `track / level / metric / evidence`。等级是 0–5 整数，0 仅用于已核验不具备；未知不提交，不把缺测当零。只记脱敏定位，不记密钥或个人信息。
- 成员实测 30 天内有效，过期回退为未测。未测时仅有带来源的委托回传可作“公司数据”L1 的台账线索，有 IM 接口受理回执可作“IM”L1 的台账线索；它们只是可证下限，不替代更高等级实测。
- 完善度显示为已评分的下限；覆盖不足五项时明确标“已知下限”及覆盖数，不伪造完整总分。历史自评与真实业务结果分开。
- 建议顺序只看本部门的已证实证据缺口：从 L0 到未测共 5 档；同档按执行链顺序（模型路由 → Harness → 数据 → 反馈 → IM）。未知先取证，不当作实测零分；不引入经营权重、预算或新评分维度。它只是补充完善度的线索，不能代替负责人决定。

### 3. Agent 公司实际能力公式

保留用户指定乘法，不用基建分覆盖或相加：

**Agent 公司实际能力 = 基模能力 × 工具能力 × 可验证的数据资产 × 反馈保真度 × 已验证迭代次数**

前四项是 0–5 自评分（允许一位小数）；迭代次数是 `validated` 或 `refuted` 且证据非占位的去重 ID 数，不封顶。证实与证伪都值得计入闭环；`running` 和缺证不计。四项齐全才计算，否则待评；真实零保留，不显示成缺失；结果是原始指数，不是百分制。旧台账可继续用 `company_iteration` 记录，`company_efficiency_update` 更新四项自评及基建复核。能力指数只衡量自查的放大倍率，不替代经营结果；改善成本、转化与回款以业务证据为准。

## 界面与权限边界

- 侧栏「公司运行」全天显示；展开显示「待审批 N」，窄栏显示红点。只计真实 `open` 问题，答复后待回传/待核对不算“待审批”。数据错误显示 `!`，切换公司可定位待办。
- 标题旁固定显示前端版本。后台 `/company/state` 同报插件版本，不一致提示重载；不靠版本号替代实际代码核验。
- 只有本人可从面板提交本次问答；工具只读核对，不代答。审批权限、收件人绑定、外发权限不随并行设计或公司包扩大。

## v1.3.0 · IM 对接属于公司插件（v1.38.0 已移除）

- 新增内置 `company_im_setup` 与可重载运行时（`im-live.js`）：在插件内保存授权可用状态、选择唤醒会话、设置可触发内部群、查看长连接健康状态；配置在 `~/.dsh/agent-company/feishu-live.json`（也可用环境变量 `DSH_AGENT_COMPANY_FEISHU_CONFIG` 指向其他本机路径）。
- 优先复用 DSH 飞书插件的 lark-cli 登录与现有机器人，不把应用密钥或访问令牌写入公司目录/插件包，也不自动邀请机器人或改群权限。30 分钟群巡看仍为离线及其他群兜底。
