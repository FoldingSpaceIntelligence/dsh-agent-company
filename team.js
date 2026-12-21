import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { reviewHeader, resourceHeader } from './operations.js'

export const templateName = '我的 AI 公司'
export const EFFICIENCY_OWNER = 'efficiency'
export const EFFICIENCY_PARTNER_NAME = '效率部合伙人'
export const PLUGIN_REPOSITORY_URL = 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company'
export const EFFICIENCY_MAINTENANCE_PRESET = 'danger-full-access'
export const EFFICIENCY_MAINTENANCE_SCOPES = ['repository:read', 'repository:write', 'git:commit', 'git:push', 'release:update']
export const EFFICIENCY_RESPONSIBILITY = `维护公司的运行效率、协作机制与 AI 基建，主动审查、修改、测试并提交智能公司插件代码（官方 GitHub 仓库：${PLUGIN_REPOSITORY_URL}），支撑业务合伙人；不代替业务合伙人做经营规划、业务决策或对外操作。`

export function hasEfficiencyMaintenanceAccess(c, sessionId = c?.efficiencyPartner?.sessionId) {
  const access = c?.efficiencyPartner?.maintenanceAccess
  return Boolean(sessionId && access?.sessionId === sessionId && access?.repository === PLUGIN_REPOSITORY_URL
    && access?.preset === EFFICIENCY_MAINTENANCE_PRESET && access?.grantedBy === 'owner' && access?.grantedAt)
}

export function efficiencyMaintenanceBrief(c, sessionId = c?.efficiencyPartner?.sessionId) {
  const common = `智能公司插件的官方 GitHub 仓库是 ${PLUGIN_REPOSITORY_URL}。你是该插件的内部维护者：先读仓库 README.md、docs/DETAIL.md、docs/DESIGN.md、docs/RELEASING.md 与近期提交，主动从本公司运行发现可复用的插件缺陷或体验改进，做最小必要修改并测试。不要把公司台账、客户资料、凭据、私人数据或密钥写进插件、提交或推送。`
  if (hasEfficiencyMaintenanceAccess(c, sessionId)) return `${common}\n老板已在本会话一次性确认并授予插件维护权限（DSH 当前会话权限预设 ${EFFICIENCY_MAINTENANCE_PRESET}，无需逐次审批；持久记录在该效率部合伙人的 maintenanceAccess）。你可以主动改代码、运行测试、git commit、在验证通过后 git push 到官方仓库并按仓库发布流程更新索引；不需要再向老板问 GitHub 地址，也不要为同一次已授权维护重复申请提权。若维护需要改绑会话或更换预设，先说明原因并让老板确认。`
  return `${common}\n本会话尚未获得插件代码维护授权：现在只做诊断和可执行建议，不修改插件仓库、不提交或推送。需要改代码时，请老板在「智能公司 → 团队 → 效率部合伙人」点一次「申请维护权限」；授权后本会话自动获得上述能力。`
}
const roles = [
  ['营销获客', '负责客户需求、获客与成交验证，不发布、不触达。', '整理现有需求证据与获客假设，交付可复核的验证表，缺样本明确标注。'],
  ['独立站与履约', '负责渠道、资金和履约路径，不下单、不付款。', '离线梳理从成交到交付的流程、成本缺口和验收点，不操作真实订单。'],
  ['产品与 App', '负责产品体验、实现与质量验证，不上线。', '定义核心使用场景、验收样例和本地可复测步骤，不改线上数据。'],
]

export function roleIdForSession(c, sessionId) {
  if (!c || !sessionId) return null
  if (c.partner?.sessionId === sessionId) return 'partner'
  if (c.efficiencyPartner?.sessionId === sessionId) return EFFICIENCY_OWNER
  return c.positions?.find(item => item.sessionId === sessionId)?.id || null
}

export function sessionIdForOwner(c, owner) {
  if (!c) return null
  if (owner === 'partner') return c.partner?.sessionId || null
  if (owner === EFFICIENCY_OWNER) return c.efficiencyPartner?.sessionId || null
  return c.positions?.find(item => item.id === owner)?.sessionId || null
}

export function seed(c, initial, addCommission, { includeEfficiency = true } = {}) {
  c.paused = c.needsHandoff = true
  c.autoContinue = false
  c.handoff = { pendingCount: 0 }
  c.teamSetup = 'template'
  if (!includeEfficiency) c.efficiencyPartner = null
  else if (!c.efficiencyPartner) c.efficiencyPartner = { name: EFFICIENCY_PARTNER_NAME, sessionId: null }
  if (initial) {
    c.initialRequest = initial
    c.initialSource = 'owner'
  }
  const goal = addCommission(c, '拆解并推进公司初始目标', 'partner', initial ? `老板提出的公司目标：${initial}` : '无目标时仅核对输入，先请老板明确方向，不虚构业务。')
  goal.source = initial ? '老板创建公司时提出的目标' : '公司创建模板'
  const efficiencyJob = includeEfficiency ? addCommission(c, '建立公司效率基线并巡检插件体验：检查协作、信息流、工具使用与智能公司插件，提出并验证首项改进', EFFICIENCY_OWNER, `只诊断和改进运行效率、协作机制、AI 基建与智能公司插件，不改业务目标、经营优先级或岗位。官方插件仓库：${PLUGIN_REPOSITORY_URL}；有已授予的维护权限时可直接改代码、测试、提交并推送，无授权时只提建议并请老板在面板一次授权。需业务决定的事项交业务合伙人。`) : null
  if (efficiencyJob) {
    efficiencyJob.source = '默认效率部合伙人的启动任务'
    efficiencyJob.next = '先读 company_status、company_context 与已有证据，记录基线和一项最小可验证改进。'
  }
  const entries = roles.map(([name, responsibility, task]) => {
    const p = { id: `pos-${randomUUID()}`, name, responsibility, sessionId: null, createdAt: c.createdAt }
    c.positions.push(p)
    const job = addCommission(c, task, p.id, '只对已确认目标开展工作；无目标时等待，不虚构数据。交付物放入各自岗位目录。')
    job.dependsOn = []
    job.source = '并行启动模板，须核对公司目标'
    job.next = `核对目标与现有证据，在 work/${p.id}/ 留下交付物和复测方式。`
    return `- ${name}（${p.id}）：${job.id} ${task}`
  })
  const t0 = Date.parse(c.createdAt) || Date.now()
  const iso = ms => new Date(t0 + ms).toISOString()
  c.plan = {
    summary: '先由合伙人完成全盘计划：目标 → 阶段里程碑 → 岗位委托链 → 负责人/验收；把工作拆成小时级检查点，建议最长3小时一个可验收节点，每个节点核对证据、卡点和下一步，及时复盘调整，不等自然日结束。',
    startAt: iso(0), endAt: iso(3 * 86400000), reviewEverySeconds: 600, updatedAt: iso(0),
    milestones: [
      { id: 'ms-kickoff', title: '合伙人完成全盘计划、时间线和首轮分派', owner: 'partner', dueAt: iso(2 * 3600000), status: 'planned', note: '调用 company_plan_update；写清每个里程碑的目标、负责人、截止时间（含时分）和验收；按不超过3小时拆检查点。' },
      { id: 'ms-first-review', title: '首个3小时检查点：验收首批回传并整理下一轮', owner: 'partner', dueAt: iso(3 * 3600000), status: 'planned', note: '3小时即可作为一个有效时间点，不等自然日24小时。按证据验收、整理卡点和下一步，更新计划与下一批委托；缺资源用 company_ask 向用户申请。' },
    ],
  }
  const table = h => `|${h}|\n|${h.split('|').map(()=>'---').join('|')}|\n`
  const put = (file, body) => fs.writeFileSync(path.join(c.dir, file), body, {flag:'wx',mode:0o600})
  const teamIntro = includeEfficiency
    ? `以面板最新目标为准。业务合伙人 ${goal.id} 统筹业务规划、岗位与验收；效率部合伙人 ${efficiencyJob.id} 维护本公司的运行效率、协作机制和 AI 基建并向业务合伙人提改进建议，不代替业务决策。以下是待办，不是实绩或授权。`
    : `以面板最新目标为准。业务合伙人 ${goal.id} 统筹业务规划、岗位与验收。本公司创建时未开启效率部，不设该角色，也不生成效率维护委托或申请插件权限。以下是待办，不是实绩或授权。`
  const noEfficiencyNote = '本公司创建时未开启效率部：不设效率部合伙人，不生成效率维护委托，也不申请或授予插件维护权限。业务合伙人按公司目标和运行效率自行推进。'
  const efficiencyContext = includeEfficiency ? [
    '## 效率部', `每个智能公司都有自己的效率部合伙人。它维护本公司的效率、协作机制与 AI 基建，记录信号、资源投入、结果反馈和下游验收，并向业务合伙人提出可验证的流程改进；一轮一个主要约束。业务规划、优先级、岗位和经营决策由业务合伙人负责，效率部不代替业务合伙人。基模、工具、数据资产、反馈闭环是能力诊断，不是经营成绩。实验记录基线、单一改变、复测与证据，有证据才能证实或证伪。\n\n### 插件维护\n官方智能公司插件 GitHub 仓库：${PLUGIN_REPOSITORY_URL}。主动改进这个插件是效率部合伙人的常驻职责：不用老板交底仓库，也不要只写建议就停；先读代码、README 和发布文档，做最小改动并测试。只有公司台账的 efficiencyPartner.maintenanceAccess 绑定当前会话且记录老板授权时，才可改源码、git commit / push 和更新发布索引；未授权时只诊断和提议，并请老板在「智能公司 → 团队 → 效率部合伙人」一次授权。授权只服务于插件维护，不延伸到经营决策、客户数据或无关文件。`,
    '只负责运营效率、AI 基建完善度和实际能力，不重复业务复盘。观察执行、决策、信息同步和前置等待，区分没有样本与实测为零。按已证实的证据缺口先选一项基建验证：模型与 Token 路由、电脑 Harness、公司数据、真实业务反馈、IM。用 company_efficiency_update 的 audit 填写实测等级与依据。实际能力 = 基模 × 工具 × 数据资产 × 反馈保真度 × 已验证迭代次数。',
  ] : ['## 效率部', noEfficiencyNote]
  put('UNIFIED-CONTEXT.md', ['# 公司大脑', '## 目标与分工', `${teamIntro}`, ...entries,
    '## 运行原则', '只守两条：第一性原则——从目标、事实、约束和证据推下一步；奥卡姆剃刀——同一目标选更简单、必要且足够的做法，不要多余岗位、流程、字段、汇报或提醒。公司最重要的能力是围绕目标自主持续运转；合伙人主动找差距、拆解、派工、验收和调整，不等老板催。委托要粒度适中：一个负责人能独立完成、交付、验收并结算；过大拆，太碎合并，每条写清唯一负责人、交付物、边界、截止时间和验收标准，完成须交真实证据。',
    '## 飞书接入（由 DSH 插件提供）', '入口统一在「智能公司 → 统一上下文 → 飞书通信」。用户授权在 DSH「插件 → 飞书」完成；机器人在「插件 → 机器人 → 添加机器人 → 飞书 / Lark → 扫码创建」。本插件只管理公司实时桥，不保存账号密码或机器人凭据。',
    '## 总计划与甘特时间线', '合伙人必须用 company_plan_update 维护总计划与里程碑（负责人、到期时间、状态、依据），按 reviewEverySeconds 节奏复盘。里程碑按小时安排，建议最长3小时一个可验收检查点，3小时就是一个有效时间点，不要用自然日24小时当最小单位；到点先核对证据、卡点和下一步，及时整理计划。任一委托/阶段完成后，合伙人要检查目标差距并分派下一项；缺资源或需决定用 company_ask 申请。岗位完成本岗事项后核对总计划中的下一交接点，继续做自己负责的下一步。',
    '## 并行交接', '合伙人统筹，岗位是各领域的规划与验收者，临时子代理是执行者，对外发声必须另行审批。每岗独立工作，实质变化用委托回传。共享文件指定一名汇总者。上游交付后由下游验收，失败记录原因和复测条件。',
    ...efficiencyContext,
    '## 经营命脉', '客户需求、产品交付、获客成交、资金与履约、组织协同。缺证据则不填成绩。按插件经营复核表填写真实委托、日期与依据。', table(reviewHeader)].join('\n\n'))
  put('RESOURCES.md', '# 本机资源库\n\n只记别名和权限状态，不记录凭据。\n\n'+table(resourceHeader))
}

export function parallel(c, sessionId) {
  const p = c.positions.find(r => r.sessionId === sessionId)
  const roleId = roleIdForSession(c, sessionId)
  if (!roleId) return '不是当前成员，停止执行。'
  if (roleId === EFFICIENCY_OWNER) return [
    `【并行工作指令】你是「${c.name}」的效率部合伙人，先查 company_status、company_context。只负责本公司的运营效率、协作机制、AI 基建以及智能公司插件的维护改进，不代替业务合伙人规划或推进业务。`,
    efficiencyMaintenanceBrief(c, sessionId),
    `只做 owner=${EFFICIENCY_OWNER} 的委托和效率诊断。产物写入 work/${EFFICIENCY_OWNER}/；从证据找最短板，一轮只验证一个主要约束；用 company_efficiency_update(audit) 与 company_iteration 记录基线、单项改动、复测和证据，未知不评分。`,
    '可以用 company_note 留记录，用 company_add_commission 新增 owner=efficiency 的改进委托。不能修改业务总计划、业务优先级、业务目标、岗位或对外发布/权限；需要业务决定时把可执行建议写清楚，交业务合伙人决定。',
    '不代业务合伙人回复客户或同事，不执行付款、授权、凭据、外链或发布。监督公司是否高效运转，但不以"效率"为由抢业务所有权。',
  ].join('\n')
  if (!p) return [
    '【并行工作指令】先查 company_status、company_context。暂停、交接、目标未确认或身份不符时停止相关执行；先查在途和历史，禁止单进程包办。',
    '按第一性原则和奥卡姆剃刀工作：从目标和证据出发，选最简单且足够的路径，删去不创造必要结果的步骤。委托必须是一个可独立完成、验收和结算的完整工作单元，粒度适中——过大拆，太碎合并；写清唯一负责人、交付物、边界、截止时间和验收标准，完成交真实证据。',
    '合伙人负责 owner=partner 的统筹与验收，是老板不在时的最高运营决策者：在已确认目标、现行规则和工具权限内直接决定计划和优先级、开新岗位或启动子代理/后台进程、分派与调整分工，不必逐项请示。按结果拆分，查重后用 company_add_commission 同轮分派给不同岗位，独立工作不要串行等待。为每项指定唯一 owner、输入、交付物、边界、验收人和证据要求；亲验再合并。任何目标或验收标准的修改，以及账号权限、付款、对外发布/外联、密钥隐私、法律承诺和不可逆或风险不明事项，仍按边界请老板决定。',
    '独立委托并行推进；只让真实前置写入 dependsOn。受阻只停依赖项，立即切换独立任务。允许委派时同批启动互不冲突的 subagent，限定读写范围和验收条件，收回结果亲自复测。共享文件指定一人合并，同一账号操作、订单或外发不得并抢或重试。',
    '实质变化用 company_update_commission 回传 source、progress、evidence、next；谁改变事实谁用 company_note 留日期与证据。实时台账优先于最新日期证据、统一摘要和旧简报，矛盾时复核。下游查证后再接手。外发等关键动作须逐项由人拍板。',
  ].join('\n')
  return [
    '【并行工作指令】先查 company_status、company_context。暂停、交接、目标未确认或身份不符时停止相关执行；先查在途和历史，禁止单进程包办。',
    '按第一性原则和奥卡姆剃刀工作：从目标和证据出发，选最简单且足够的路径，删去不创造必要结果的步骤。委托必须是一个可独立完成、验收和结算的完整工作单元，粒度适中——过大拆，太碎合并；写清唯一负责人、交付物、边界、截止时间和验收标准，完成交真实证据。',
    p ? `只做 owner=${p.id} 的委托。按职责自主规划、验证和交付，不等合伙人在线；产物写入 work/${p.id}/。跨岗事项交给对应 owner；优先级、资源、分工或计划取舍等日常运营事项交合伙人决定，不越级请示或代合伙人拍板。`
      : '合伙人负责 owner=partner 的统筹与验收，是老板不在时的最高运营决策者：在已确认目标、现行规则和工具权限内直接决定计划和优先级、开新岗位或启动子代理/后台进程、分派与调整分工，不必逐项请示。按结果拆分，查重后用 company_add_commission 同轮分派给不同岗位，独立工作不要串行等待。为每项指定唯一 owner、输入、交付物、边界、验收人和证据要求；亲验再合并。任何目标或验收标准的修改，以及账号权限、付款、对外发布/外联、密钥隐私、法律承诺和不可逆或风险不明事项，仍按边界请老板决定。',
    '独立委托并行推进；只让真实前置写入 dependsOn。受阻只停依赖项，立即切换独立任务。允许委派时同批启动互不冲突的 subagent，限定读写范围和验收条件，收回结果亲自复测。共享文件指定一人合并，同一账号操作、订单或外发不得并抢或重试。',
    `实质变化用 company_update_commission 回传 source、progress、evidence、next；谁改变事实谁用 company_note 留日期与证据。实时台账优先于最新日期证据、统一摘要和旧简报，矛盾时复核。下游查证后再接手。外发等关键动作须逐项由人拍板。${c.efficiencyPartner ? '效率部核对经营结果、运营效率和基建短板，一轮验证一个主要约束，不冻结其他岗位。' : ''}`,
  ].join('\n')
}

export function verifyTeam(c, ws) {
  const ids = [c.partner,c.efficiencyPartner,...c.positions].filter(Boolean).map(p => p.sessionId)
  if (!ws?.id || ws.path !== fs.realpathSync(c.dir) || ids.some(id => !id || !ws.sessionIds.includes(id)) || new Set(ids).size !== ids.length)
    throw new Error('工作区或独立成员会话尚未就绪，请在面板补齐工作区')
}

// Allocate only new ordinary sessions. The Host checks stored header.cwd at attach.
export async function provision(ctx, dir, read, write) {
  const registry = ctx.get('workspaceRegistry'), controller = ctx.get('sessionController')
  if (!registry?.create || !controller?.create) throw new Error('缺少工作区或会话创建服务，不能交接')
  const current = () => {
    const c = read(dir)
    if (!c?.needsHandoff || !c.paused) throw new Error('仅允许初始化暂停交接中的公司')
    if (c.positions.length > 32 || new Set(c.positions.map(p=>p.id)).size !== c.positions.length) throw new Error('岗位重复或超过 32 个，请先复核')
    return c
  }
  const ws = await registry.create(dir, current().name)
  if (!ws?.id || ws.path !== fs.realpathSync(dir)) throw new Error('工作区路径不匹配')
  // Checkpoint each allocation separately; retry even after a lost create receipt.
  const seatKeys = company => ['partner', ...(company.efficiencyPartner ? [EFFICIENCY_OWNER] : []), ...company.positions.map(p=>p.id)]
  for (const key of seatKeys(current())) {
    const role = c => key === 'partner' ? c.partner : key === EFFICIENCY_OWNER ? c.efficiencyPartner : c.positions.find(p=>p.id === key)
    let c = current(), r = role(c)
    if (r.sessionId) {
      if (!ws.sessionIds.includes(r.sessionId)) throw new Error('已有绑定不在本公司工作区，未替换任何已有成员')
      continue
    }
    const id = r.pendingSession || `session-${randomUUID()}`
    r.pendingSession = id
    write(dir,c)
    if (!ws.sessionIds.includes(id)) {
      const result = await controller.create({workspaceId:ws.id,sessionId:id})
      if (result?.sessionId !== id || !ws.sessionIds.includes(id)) throw new Error('新会话未正确挂载，保持暂停')
    }
    if (controller.rename) try { await controller.rename({ sessionId:id, title:`${c.name} · ${r.name}`.replace(/[\r\n\t]/g,' ').slice(0,80) }) }
    catch { ctx.logger?.warn?.('会话已挂载，标题服务不可用；请按成员绑定核对') }
    c = current(); r = role(c)
    if (r.sessionId || r.pendingSession !== id) throw new Error('绑定已变更，请重新核对')
    r.sessionId = id
    delete r.pendingSession
    write(dir,c)
  }
  const c = current()
  verifyTeam(c, await registry.resolveByPath(dir))
  return {ok:true, dir, workspaceId:ws.id, name:c.name, partner:c.partner.sessionId, efficiencyPartner:c.efficiencyPartner?.sessionId || null, members:1+(c.efficiencyPartner ? 1 : 0)+c.positions.length}
}
