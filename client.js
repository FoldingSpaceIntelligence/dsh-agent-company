window.__ModuleLoader__.load({
  id: '@foldingspaceintelligence/dsh-agent-company',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'agent-company'
    const RECEIPT_TTL_MS = 10 * 60 * 1000
    const FEEDBACK_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
    const FEEDBACK_IMAGE_LIMIT = 9
    const FEEDBACK_IMAGE_BYTES = 10 * 1024 * 1024
    const FEEDBACK_IMAGES_BYTES = 24 * 1024 * 1024
    const FEEDBACK_IMAGE_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
    const PLUGIN_REPOSITORY_URL = 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company'
    const EFFICIENCY_MAINTENANCE_PRESET = 'danger-full-access'
    function efficiencyAccessGranted(company) {
      const partner = company?.efficiencyPartner, access = partner?.maintenanceAccess
      return Boolean(partner?.sessionId && access?.sessionId === partner.sessionId && access?.repository === PLUGIN_REPOSITORY_URL && access?.preset === EFFICIENCY_MAINTENANCE_PRESET && access?.grantedBy === 'owner' && access?.grantedAt)
    }
    // Feishu/Lark mark from Semi Design's feishu_logo.svg; shown only as the service brand icon.
    const FEISHU_PATHS = [
      'M6.13732 3.80654C8.76716 5.98777 11.0232 8.49408 12.7428 11.4327L14.4397 9.75535C15.2458 8.96545 16.2113 8.34129 17.258 7.93496C16.7802 6.31936 16.0033 4.98005 14.9403 3.65376C14.8135 3.49449 14.6185 3.40346 14.4137 3.40346L6.28362 3.40021C6.06906 3.40021 5.9748 3.67001 6.13732 3.80654Z',
      'M20.5703 14.1922L20.58 14.1793L20.6155 14.1146C20.6026 14.1372 20.5864 14.1631 20.5703 14.1922Z',
      'M11.0361 14.5567C12.2714 15.0833 13.3766 15.5287 14.6899 15.883C17.0207 16.5136 19.2311 15.5709 20.3234 13.4872L21.6432 10.8541C21.939 10.2105 22.3128 9.6156 22.7647 9.07273C21.9715 8.78016 21.3149 8.63064 20.4534 8.63064C18.5518 8.63064 16.7606 9.36205 15.4018 10.6948L13.3831 12.6875C12.6647 13.3929 11.878 14.0203 11.0361 14.5567Z',
      'M20.7945 13.7752L20.8039 13.7566L20.8101 13.7473C20.8039 13.7535 20.8007 13.7659 20.7945 13.7752Z',
      'M1.62519 9.74885C1.47889 9.60906 1.23511 9.70983 1.23511 9.91463L1.23834 17.8724C1.23834 18.1 1.34887 18.3112 1.53416 18.4348C3.66663 19.8521 6.15343 20.5998 8.72151 20.5998C11.166 20.5998 13.5488 19.9171 15.6098 18.6266C16.3867 18.139 16.9979 17.7099 17.6512 17.0792C16.6013 17.388 15.4472 17.4075 14.2835 17.0922C9.37815 15.7594 5.20097 13.2044 1.62519 9.74885Z',
    ]
    function FeishuLogo({ size = 16 }) {
      return h('svg', { className: 'ac-feishu-logo', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true', focusable: 'false' },
        FEISHU_PATHS.map((d, i) => h('path', { key: i, d, fill: 'currentColor' })))
    }

    // Same node-network mark as @foldingspaceintelligence/dsh-context-hub icon.svg.
    const CONTEXT_HUB_ICON = [
      ['circle', { cx: '12', cy: '5', r: '2.2' }],
      ['circle', { cx: '5', cy: '18', r: '2.2' }],
      ['circle', { cx: '19', cy: '18', r: '2.2' }],
      ['path', { d: 'M10.7 6.8 6.2 16M13.3 6.8 17.8 16M7.2 18h9.6' }],
    ]
    function ContextHubIcon({ size = 16 }) {
      return h('svg', {
        className: 'ac-context-hub-logo', width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false',
      }, CONTEXT_HUB_ICON.map(([tag, props], index) => h(tag, { key: index, ...props })))
    }

    const zh = {
      'im.roles.permissionHint': '注意：飞书官方默认只把 @ 机器人的群消息交给机器人。要让合伙人看到未 @ 的本公司讨论并判断是否出面，每个机器人应用还需在飞书开发者后台开通“读取群内全部消息”权限并发布。其他岗位只读 company_context 的共享群记录，被 @ 才回复。',
      'im.roles.online': '{running}/{total} 个角色机器人在线',
      'im.roles.title': '角色专属机器人',
      'im.roles.hint': '每个角色一个机器人、一条独立会话。点各角色的「创建机器人」后扫码授权即可；多个公司的机器人可以在同一个群，只有被 @ 的岗位会回复，业务合伙人会判断未 @ 的讨论并 @ 对应岗位。',
      'im.roles.create': '创建机器人',
      'im.roles.unbound': '未创建',
      'im.roles.remove': '删除并重建',
      'im.roles.check': '检查就绪',
      'im.roles.createFirst': '还没有为这个角色创建机器人。',
      'im.roles.provisionFor': '正在为「{role}」创建机器人',
      'im.roles.waitScan': '请打开授权链接并扫码；成功后会自动绑定到这个角色。',
      'im.roles.busyOther': '另一个角色的机器人授权正在进行；完成或取消后再创建下一个。',
      'im.roles.namePreview': '机器人名称：{name}',
      'im.roles.confirmRemove': '将停止并删除「{role}」当前机器人及其 DSH 凭据，并清除本公司的该角色绑定；飞书开发者后台的原应用不会自动删除。之后可重新创建。确认？',
      'im.roles.deleted': '已删除角色机器人，可重新创建。',
      'im.roles.waitingSession': '该角色还没有绑定会话，但可先创建机器人。',
      'im.roles.audienceOwner': '仅创建者可对话',
      'im.roles.audienceEveryone': '所有人可对话',
      'im.roles.audienceCustom': '{count} 位指定成员可对话',
      'im.roles.routeOn': '实时路由已开启；新角色机器人绑定后自动纳入现有路由。',
      'im.flow.botProgress': '已就绪 {ready}/{total} 个角色机器人；逐一点「创建机器人」扫码授权',
      'im.flow.groupRule': '一个飞书群可以放多家公司的机器人；只有被 @ 的那家公司岗位会回复。业务合伙人机器人可判断未 @ 的讨论并 @ 对应岗位；其他岗位只读群记录。',
      'im.bot.removeRecreate': '删除机器人并重新创建',
      'im.bot.removeConfirm': '将从 DSH 停止并删除当前公司机器人及其凭据；本公司的实时路由绑定也会移除。飞书开发者后台里的原应用不会自动删除。之后需重新扫码创建并绑定新机器人。确认继续？',
      'im.bot.removed': '已删除当前机器人；请重新创建并绑定。',
      'im.bot.singleHint': '每家公司只绑定一个专属机器人：创建成功后自动绑定。无需挑选或换绑已有机器人；需要重置时删除当前机器人，再重新创建。',
      'im.bot.routeResetNote': '实时路由当前开启。不能中途换绑；要重建机器人，请用「删除机器人并重新创建」，删除会同时停止本公司的实时路由。',
      'im.bot.nameHint': '机器人名称会显示在飞书群成员和消息发送者上，建议包含公司名，方便在群里 @ 时辨认。',
      'im.flow.groupRule': '一个飞书群可以放多家公司的机器人；只有被 @ 的那家公司机器人会进入对应公司流程并回复。',
      'im.flow.title': '接入顺序',
      'im.flow.hint': '共享账号 → 专属机器人 → 群内交流 → 实时路由',
      'im.flow.next': '下一步',
      'im.flow.allReady': '全部就绪',
      'im.flow.account': '共享飞书账号',
      'im.flow.accountDone': '已绑定；共享给 {count} 家公司',
      'im.flow.accountReady': '官方账号已就绪，点「绑定飞书账号」登记给本公司',
      'im.flow.accountWait': '先完成官方账号登录 / 重新授权',
      'im.flow.bot': '角色专属机器人',
      'im.flow.botDone': '各角色专属机器人正在运行',
      'im.flow.botNeed': '为每个角色创建自己的机器人；名称自动带公司名，群里谁负责一目了然',
      'im.flow.botUnavailable': '先启用 DSH 官方机器人插件（dsh-im-bundle）',
      'im.flow.botWait': '机器人已绑定，等待运行就绪',
      'im.flow.group': '群内交流',
      'im.flow.groupDone': '已允许其他成员对话；把机器人拉入群并 @ 它',
      'im.flow.groupOwner': '当前仅创建者可对话；点「允许群成员对话」，再把机器人拉进群并 @ 它',
      'im.flow.groupCustom': '当前仅指定发送者可对话；点「允许群成员对话」，再把机器人拉进群并 @ 它',
      'im.flow.groupWait': '先绑定并运行专属机器人',
      'im.flow.route': '实时路由',
      'im.flow.routeDone': '已开启；群里 @ 机器人会唤醒本公司合伙人',
      'im.flow.routeReady': '可开启；开启后直达本公司合伙人',
      'im.flow.routeWait': '需公司运行中、合伙人会话有效且机器人运行中',
      'im.audience.title': '交流范围',
      'im.audience.owner': '仅创建者：只有扫码创建它的人可以对话，其他群成员的消息不会进入。',
      'im.audience.everyone': '所有人：群内其他成员和能联系到它的平台用户都可以与它对话。',
      'im.audience.custom': '自定义：当前只允许 {count} 位指定发送者，其他群成员的消息不会进入。',
      'im.audience.allow': '允许群成员对话',
      'im.audience.ownerOnly': '改回仅创建者',
      'im.audience.confirmEveryone': '这会让平台上任何能联系到该机器人的人（包括群成员和私聊）都能与它对话，并可能触发本公司合伙人处理。确认设为「所有人」吗？',
      'im.audience.updatedEveryone': '已允许其他成员与机器人对话；请把机器人拉进目标飞书群并 @ 它。',
      'im.audience.updatedOwner': '已将机器人交流范围改回仅创建者。',
      'im.block.routeEnabled': '实时路由已开启。为避免消息中途改投，创建或更换机器人前请先关闭实时路由。',
      'im.block.imUnavailable': '当前运行没有官方机器人服务。请到 DSH 左侧「插件」启用 @deepseek-ai/dsh-im-bundle，再点「刷新状态」。',
      'im.block.pickBot': '请先选择一个可绑定的机器人。',
      'im.block.noBot': '还没有可绑定的机器人；请先扫码创建本公司专属机器人。',
      'im.block.provisioning': '正在等待飞书扫码创建，请按上方提示完成。',
      'im.routeJustDisabled': '已关闭实时路由；现在可以创建或更换机器人。',
      panel: '智能公司',
      'panel.pending': '待审批',
      title: '智能公司',
      kicker: 'AGNET COMPANY',
      subtitle: '合伙人持续值班：任务结束或遇阻时，自动安排下一次唤醒继续推进。',
      'status.running': '运行中',
      'status.paused': '已暂停',
      'status.idle': '未启动',
      'status.handoff': '待确认',
      'run.pause': '暂停运行',
      'run.resume': '开始运行',
      'run.busy': '处理中…',
      'action.pause': '暂停运行',
      'action.resume': '继续运行',
      'action.openPartner': '打开合伙人会话',
      'action.openEfficiencyPartner': '打开效率部合伙人会话',
      'action.create': '创建 AI 公司',
      'action.newCompany': '新建公司',
      'action.import': '导入公司包', 'im.title': '飞书通信', 'im.intro': '统一管理本公司的飞书通信：共享的飞书用户账号用于身份授权，每家公司的官方机器人独立创建、绑定和接收消息；实时消息由 DSH 官方 IM 服务送达本公司合伙人。', 'im.howto': '公司飞书通信', 'im.stepUser': '先在本页「飞书账号」点击登录 / 重新授权；登录由 DSH 官方飞书插件完成，同一飞书账号可共享给多家公司。', 'im.stepBot': '在本页填写名称并点击「扫码创建飞书机器人」，打开官方飞书创建页面完成扫码授权；新机器人会自动绑定到当前公司。', 'im.stepCheck': '机器人运行中后，在本页开启「实时路由」。之后只把这家公司绑定机器人收到的消息交给本公司合伙人；机器人凭据仍由 DSH 保管。', 'im.enable': '开启实时桥', 'im.disable': '关闭实时桥', 'im.inUse': '其他会话占用中', 'im.other': '由其他会话使用', 'im.bridgeOther': '实时桥目前绑定其他会话，请先到对应公司的面板关闭。', 'im.starting': '正在启动…', 'im.working': '正在处理…', 'im.bridgeOn': '飞书实时桥已开启，私聊或群内 @ 机器人会唤醒合伙人。', 'im.bridgeOff': '飞书实时桥已关闭，已有授权保留。', 'im.pausedHint': '公司暂停中，恢复运行后可开启实时桥。', 'im.refresh': '刷新状态', 'im.loading': '正在检查飞书连接…', 'im.guide': '设置机器人（插件方式）：在 DSH 插件页的「机器人」添加机器人，选「飞书 / Lark」→ 选择「扫码创建（推荐）」，用手机飞书扫码；一次申请消息、事件、回调及所需权限。也可在插件页「飞书」一次登录飞书用户。完成后刷新本页。', 'im.user': '用户账号', 'im.authorized': '已授权用户', 'im.bot': '机器人', 'im.bridge': '实时桥', 'im.chat': '已允许的群', 'im.docs': '文档资源', 'im.ready': '就绪', 'im.not': '未就绪', 'im.directory':'公司 IM 信息', 'im.boardMeta':'公司 IM 资源', 'im.boardHint':'点击节点查看明细', 'im.updated':'核对', 'im.contacts':'对接人', 'im.workgroups':'工作通道', 'im.wikis':'Wiki 空间', 'im.mailboxes':'邮箱', 'im.assistant':'助手身份', 'im.work':'对接', 'im.wikiPages':'顶层页面', 'im.mode.bot':'机器人', 'im.mode.user_branded':'助手账号', 'im.mode.observe_only':'只观察', 'im.mode.allowed':'已允许', 'im.directoryEmpty':'尚未整理该公司的 IM 信息。', 'im.prefix': '设置机器人插件：DSH「插件 → 机器人 → 添加机器人 → 飞书/Lark → 扫码创建」，一次申请权限。',
      'im.bind.title': '公司飞书绑定（共享账号 + 角色专属机器人）', 'im.bind.subtitle': '账号与机器人凭据仍由 DSH 官方插件保管；这里只保存本公司的引用，不写入台账或导出包。',
      'im.bind.account': '公司绑定的飞书账号（共享）', 'im.bindAccount': '绑定飞书账号', 'im.bind.bot': '公司独立机器人', 'im.bind.needLogin': '未登录或未验证，可在此面板发起官方登录', 'im.bind.sharedBy': '共享给 {count} 家公司', 'im.bind.accountSharedWarning': '共享账号：重新登录或退出会影响所有绑定公司；解绑只删除本公司的登记。', 'im.bind.hostReady': '官方默认账号已就绪',
      'im.bind.botNone': '尚未绑定机器人', 'im.bind.botMissing': '绑定记录存在，但官方机器人列表未找到该机器人', 'im.bind.imUnavailable': '官方机器人插件（dsh-im-bundle）不可用', 'im.bind.noBots': '暂无可用机器人，可在上方直接创建', 'im.bind.botChoose': '选择要绑定的机器人', 'im.bindBot': '绑定机器人', 'im.bindBotChange': '更换机器人', 'im.bindBotOff': '解绑机器人', 'im.bindAccountOff': '解绑账号登记', 'im.bindDone': '已保存本公司的飞书绑定。', 'im.bind.loginFirst': '请先在本页点击「登录 / 重新授权飞书」并完成官方授权', 'im.bind.checkBot': '检查就绪', 'im.bind.checkReady': '就绪检查通过', 'im.bind.checkUnknown': '就绪检查未知', 'im.bind.checkIncomplete': '就绪检查发现 {count} 项待处理', 'im.bind.loginHint': '点击登录 / 重新授权只会启动 DSH 官方飞书插件的授权流程；本面板不会读取或保存密码、令牌或验证码。重新登录或退出会影响所有共享此账号的公司。', 'im.bind.botHint': '每家公司只绑定一个专属机器人；创建成功后自动绑定，不需要挑选或换绑已有机器人。需要重置时删除当前机器人后重新创建。公司实时路由直接唤醒本公司合伙人，不依赖 DSH 机器人页的托管 Agent。',
      'im.bindLogin': '登录 / 重新授权飞书', 'im.bind.accountActionUnavailable': 'DSH 官方飞书账号服务不可用，请启用或升级 @deepseek-ai/dsh-feishu', 'im.bind.notBound': '账号已就绪，尚未登记给本公司', 'im.loginStarted': '已发起官方飞书登录；请在账号卡内点击「打开飞书授权页」完成授权，完成后本面板会自动更新。', 'im.loginReady': '飞书用户账号已就绪。', 'im.loginPending': '等待飞书授权…', 'im.loginInProgress': '等待你在飞书完成授权。请点击下方按钮打开官方授权页面；完成后本面板会自动更新账号状态。', 'im.loginWaiting': '正在向 DSH 官方飞书插件请求授权链接，请稍候…', 'im.loginOpen': '打开飞书授权页', 'im.loginOpenHint': '授权链接由 DSH 官方飞书插件生成，仅用于本次登录；请勿转发。', 'im.loginCancel': '取消登录授权', 'im.loginCancelled': '已取消本次飞书登录授权。', 'im.loginFailed': '飞书授权未完成：{message}',
'im.provision.hint': '点击后打开官方飞书创建页扫码授权；成功后自动绑定到本公司。一个公司只建一个机器人，凭据只保存在官方凭据存储。', 'im.provision.name': '新机器人名称', 'im.provision.start': '创建并绑定飞书机器人', 'im.provision.waiting': '等待飞书扫码确认。请打开下面的官方创建页面；如页面显示二维码，用手机飞书扫码同意。', 'im.provision.open': '打开飞书创建页面', 'im.provision.scanTip': '此页面由飞书官方创建流程提供；公司插件只接收结果并保存机器人引用，不会接收 App Secret。', 'im.provision.code': '确认码', 'im.provision.cancel': '取消创建', 'im.provision.started': '已发起官方机器人创建，等待飞书扫码确认。', 'im.provision.done': '机器人创建成功，并已自动绑定到本公司。', 'im.provision.failed': '机器人创建未完成：{message}', 'im.provision.cancelled': '机器人创建已取消。', 'im.provision.disableFirst': '请先关闭本公司实时路由，再创建 / 更换机器人。',
      'im.route': '实时路由', 'im.routeEnable': '开启实时路由', 'im.routeDisable': '关闭实时路由', 'im.routeWaiting': '等待机器人运行', 'im.routeSharedBot': '官方长连接', 'im.routeOn': '公司实时路由已开启：消息按被 @ 的专属机器人唤醒对应角色；合伙人机器人会判断未 @ 的本公司相关讨论。', 'im.routeOff': '公司实时路由已关闭；官方机器人本身仍由 DSH 管理。', 'im.routeBlocked': '需要本公司已绑定机器人并运行中、公司未暂停且合伙人会话有效，才能开启实时路由。', 'im.routeOwnership': '实时路由不需要再启动第二个飞书连接：DSH 官方机器人已经持有长连接，本插件只在消息到达时决定唤醒哪家公司的合伙人。一个机器人只能绑定一家公司；多家公司可以共享同一个飞书用户账号。',
'im.botState.stopped': '已停用', 'im.botState.unavailable': '不可用', 'im.botState.conflict': '冲突', 'im.botState.starting': '启动中', 'im.botState.running': '运行中', 'im.botState.failed': '失败', 'im.botState.missing': '列表中缺失', 'im.botState.unknown': '未知',
      'im.bind.inboundOff': '官方托管分派：未配置（在 DSH「插件 → 机器人」设置分派目录和允许群，或由 owner 通过插件动作启用）', 'im.bind.inboundOn': '官方托管分派：已配置（允许聊天 {count} 个）', 'im.bind.inboundWrongCwd': '官方托管分派：工作目录未指向本公司，入站消息会被忽略', 'import.title':'导入公司包', 'import.hint':'确认新公司名称后导入。原公司保持不变；导入会创建新公司并保持暂停交接，等待你核对目标、规则、计划和成员后再确认运行。', 'import.file':'包文件', 'import.source':'原公司', 'import.nameLabel':'新公司名称', 'import.defaultName':'导入公司', 'import.confirm':'确认并导入', 'import.cancel':'取消', 'import.busy':'正在导入…', 'import.summary':'包内容', 'import.positions':'岗位', 'import.commissions':'委托', 'import.milestones':'里程碑', 'import.dated':'含排期委托', 'import.iterations':'已验证实验', 'import.pending':'待确认', 'import.filtered':'过滤处数', 'import.legacy':'这是旧版导出包：可以导入，但旧包不包含公司计划、里程碑、任务排期和最近复盘，导入后需要重新制定这些内容。', 'import.missing':'包内缺少文档：', 'import.nameRequired':'请输入新公司名称', 'import.invalid':'请选择本插件导出的公司包（.company.json）', 'import.unsupported':'公司包数据版本较新，请先更新智能公司插件', 'import.tooLarge':'公司包超出 12 MB 上限', 'import.failed':'导入失败',
      'action.openPosition': '打开岗位会话',
      'action.spawnPosition': '新建岗位会话',
      'action.rebindPosition': '重绑新会话',
      'action.rebindHint': '保留旧会话，另建新会话并重绑到该岗位',
      'action.rebindConfirm': '重绑会把该岗位切换到新会话；旧会话仍然保留，但不再自动续跑。继续打开新会话并重绑吗？',
      'action.spawnEfficiencyPartner': '新建效率部合伙人会话',
      'action.refresh': '刷新',
      'update.check': '检查更新', 'update.checkAgain': '再次检查', 'update.checking': '正在检查…',
      'update.available': '发现新版本 v{version}', 'update.latest': '已是最新',
      'update.updateTo': '更新到 v{version}', 'update.updating': '正在更新…',
      'update.updatingHint': '正在从 GitHub 安装新版。更新期间「智能公司」会从侧栏和插件列表短暂消失（可能 1–3 分钟），请等待，不要到「发现」重复点安装。',
      'update.installed': 'v{version} 已安装，正在刷新…', 'update.restartRequired': 'v{version} 已安装，重启 DSH 后生效。',
      'update.lastUpdated': '上次更新 v{from} → v{to} 已完成。',
      'update.lastFailed': '上次更新到 v{to} 未完成：{message}',
      'update.lastIncomplete': '上次更新到 v{to} 没有完成，可重新检查更新；更新期间请勿到「发现」重复安装。',
      'update.failed': '检查更新失败', 'update.failedShort': '操作失败：{message}',
      'update.networkRetry': '连接中断，正在核对新版是否已安装…', 'update.verifyFailed': '未能确认新版已生效。请完全退出并重新打开 DSH；若仍显示 Host 旧版本，到「插件」页只保留新版 @foldingspaceintelligence/dsh-agent-company，禁用或移除旧的 @local/dsh-agent-company。', 'update.timeout': '等待新版生效超时。请完全退出并重新打开 DSH，并在「插件」页确认只剩新版智能公司插件。', 'version.mismatch': '前后端版本未对齐：页面 v{client}，宿主 v{host}。请完全退出并重新打开 DSH；若仍不一致，到「插件」页只保留新版 @foldingspaceintelligence/dsh-agent-company，禁用或移除旧的 @local/dsh-agent-company。',
      'update.reason.registry': '当前为 npm 安装，请到 DSH 的插件页检查版本并更新。',
      'update.reason.not-git': '当前不是固定提交的 Git 安装，无法使用站内一键更新；请按文档从插件索引重新安装。',
      'update.reason.not-installed': 'DSH 没有把本插件列为当前 profile 的安装，无法自动更新。',
      'update.reason.manager-unavailable': 'DSH 插件管理器不可用，无法自动更新。',
      'update.reason.unsupported-source': '更新索引中的版本不是可用的 Git 来源。',
      'update.reason.unknown': '当前安装方式无法使用站内一键更新。',
      'meta.partner': '业务合伙人',
      'meta.efficiencyPartner': '效率部合伙人',
      'meta.interval': '续跑间隔',
      'meta.nextWake': '下次唤醒',
      'meta.nextWakeNone': '暂无（本轮结束后自动安排）',
      'meta.team': '并行进程',
      'meta.noPartner': '未绑定会话',
      'nextWake.unit': '分钟后',
      'nextWake.soon': '即将触发',
      'section.commissions': '委托',
      'section.positions': '岗位',
      'section.history': '最近动态',
      'section.asks': '需要你拍板',
      'section.efficiency': '效率部',
      'efficiency.method': '如何计算',
      'efficiency.basis': '能力自评与实验记录',
      'efficiency.unrated': '待评',
      'efficiency.low': '短板（已评项）',
      'efficiency.equal': '四项同分',
      'efficiency.next': '建议下一步',
      'efficiency.model.meaning': '模型能否理解任务、做出判断',
      'efficiency.tools.meaning': '工具能否稳定完成操作',
      'efficiency.data.meaning': '有没有可复用的样本和知识',
      'efficiency.feedback.meaning': '结果能否被检查并用于改进',
      'efficiency.model.next': '用一次失败案例对比两种模型的判断。',
      'efficiency.tools.next': '找出最常失败的操作，补一条回归测试。',
      'efficiency.data.next': '将一个典型案例整理成带预期结果的样本。',
      'efficiency.feedback.next': '为当前委托写一条验收标准并核对结果。',
      'efficiency.rate': '请合伙人按最近一次任务表现补齐自评。',
      'efficiency.collect': '为缺证的结论补充可复核的结果或记录。',
      'efficiency.test': '选一个假设做对照测试，记录结果和证据。',
      'efficiency.review': '复查一次进行中的迭代，记录结果和证据。',
      'efficiency.model': '基模',
      'efficiency.tools': '工具',
      'efficiency.data': '数据资产',
      'efficiency.feedback': '反馈保真度',
      'efficiency.iterations': '已验证迭代次数',
      'efficiency.log': '迭代记录',
      'efficiency.noEvidence': '缺证未计',
      'efficiency.action': '行动',
      'efficiency.times': '次',
      'efficiency.note': '本轮判断',
      'efficiency.validated': '证实',
      'efficiency.refuted': '证伪',
      'efficiency.running': '进行中',
      'efficiency.reusable': '可复用',
      'efficiency.evidence': '证据',
      'efficiency.hypothesis': '假设',
      'fold.more': '展开全文',
      'fold.less': '收起全文',
      'commission.owner': '负责',
      'ask.options': '选项',
      'ask.recommend': '建议',
      'ask.notes': '备注',
      'ask.send': '确认本次答复',
      'ask.openSession': '进入会话',
      'ask.noSession': '该审批没有可进入的会话',
      'toolApproval.hint': '来自 DSH 会话的待处理工具权限审批。允许只对这一次请求有效；原对话与这里任一处理成功后，两边都会清除。',
      'toolApproval.kind': '工具权限审批 · DSH',
      'toolApproval.question': '允许 {tool} 执行这次操作？',
      'toolApproval.from': '来自',
      'toolApproval.otherSession': '其他 DSH 会话',
      'toolApproval.allowOnce': '允许一次',
      'toolApproval.reject': '拒绝',
      'toolApproval.allowing': '正在允许…',
      'toolApproval.rejecting': '正在拒绝…',
      'toolApproval.onceHint': '仅本次允许；不会记住为以后自动批准。',
      'toolApproval.receiptAllowed': '已允许一次：{tool}',
      'toolApproval.receiptRejected': '已拒绝：{tool}',
      'ask.placeholder': '或输入自定义回复…',
      'ask.addImages': '添加图片',
      'ask.imageHelp': '可直接粘贴图片（最多 9 张、单张≤10 MB），随本次答复一起发送给提问岗位。',
      'ask.imageDrafts': '待发送图片',
      'ask.removeImage': '移除图片',
      'ask.imageOnly': '（图片）',
      'ask.imageCount': '{count} 张图片',
      'commission.empty': '还没有委托。让合伙人在会话里调用 company_add_commission 添加一条。',
      'position.empty': '还没有岗位。可以点击“打开合伙人会话”，让它用 company_add_position 建岗位并启动会话。',
      'position.partnerRole': '最高运营决策者 · 统筹计划、分工、验收和持续运行。',
      'position.efficiencyPartnerRole': '维护公司效率、协作机制与 AI 基建，主动改进智能公司插件；不改业务目标，也不代替业务经营决策。',
      'efficiency.owner': '由本公司效率部合伙人维护',
      'history.empty': '暂无动态',
      'empty.title': '还没有公司',
      'empty.body': '创建独立工作区、业务合伙人、三个常驻岗位和可选的效率部合伙人；创建后立即开始运行。',
      'empty.hint': '所有状态保存在公司目录的 .company/company.json 里，左侧“智能公司”随时可查看与暂停。',
      'create.title': '新建一家公司',
      'create.hint': '创建工作区、业务合伙人、三个岗位和可选效率部；创建后立即开始运行。已存在的同名公司不会被覆盖。',
      'create.placeholder': '公司名称',
      'create.confirm': '创建并开始运行',
      'create.efficiency': '创建效率部合伙人（可选）',
      'create.efficiencyHint': '效率部负责公司运行效率与插件维护，不是经营必需。关闭后只创建业务合伙人和三个岗位，不申请也不显示插件维护权限。',
      'create.cancel': '取消',
      'create.busy': '正在准备…',
      'create.failed': '创建失败',
      'access.pendingTitle': '效率部合伙人尚未授予插件维护权限',
      'access.pendingHint': '创建时一次确认：允许它读取并修改智能公司插件源码、运行测试、提交并推送 GitHub；之后维护无需逐次申请。',
      'access.request': '申请维护权限',
      'access.requestCreate': '申请权限并创建',
      'access.grantedShort': '已授权维护插件',
      'access.pendingShort': '待授权维护',
      'access.title': '申请效率部合伙人维护权限',
      'access.intro': '效率部合伙人会主动维护智能公司插件。请老板一次确认以下权限，之后同一会话修改、测试、提交和改进代码无需逐次请示；若之后换绑到新会话，需要重新确认。',
      'access.repoLabel': '官方 GitHub 仓库',
      'access.repoHint': '仓库地址已随效率部合伙人的默认职责注入，无需再手动告知。',
      'access.scopeRead': '读取、拉取并核对插件代码、文档、Issue 和近期提交。',
      'access.scopeWrite': '编辑插件源码与文档，运行测试并创建本地 git commit。',
      'access.scopePush': '测试通过后 git push 到官方仓库，并按仓库流程更新发布索引。',
      'access.scopeDsh': 'DSH 为本会话记录「完全权限」预设：技术范围可到整台电脑与网络，无需逐次审批；只用于本插件维护，不用于公司经营决定或对外承诺。',
      'access.confirm': '同意并授予维护权限',
      'access.working': '正在申请权限…',
      'access.cancel': '暂不授权',
      'access.failed': '授权失败',
      'access.createConsent': '同时申请效率部合伙人的插件维护权限',
      'access.createHint': '创建时一次确认：允许该会话读取并修改官方 GitHub 插件、运行测试、提交并推送，在 DSH 使用「完全权限」。仅用于插件维护，不代替业务决策。',
      'access.required': '已开启效率部：请先确认效率部合伙人的插件维护授权；关闭效率部则无需授权',
      'switcher.label': '公司',
      'hint.paused': '已暂停：不会自动续跑。点击“继续运行”恢复。',
      'footer.dir': '公司目录',
      'footer.ledger': '台账文件',
      'footer.root': '公司根目录',
      loading: '正在读取…',
      'error.load': '读取失败',
      'error.action': '操作失败',
      'kind.wake': '唤醒',
      'kind.note': '记录',
      'kind.task': '委托',
      'kind.system': '系统',
      'kind.error': '错误',
    }
    const en = {
      'im.roles.permissionHint': 'Note: Feishu only delivers group messages that @mention a bot by default. For the partner bot to see unmentioned company discussions and decide whether to answer, enable the “read all group messages” permission for each bot app in the Feishu developer console and publish it. Other roles read the shared group log in company_context and reply only when mentioned.',
      'im.roles.online': '{running}/{total} role bots online',
      'im.roles.title': 'Role-specific bots',
      'im.roles.hint': 'One bot and one independent session per role. Click “Create bot” for each role and scan to authorize. Bots from several companies can share one group; only the mentioned role replies, while the business partner bot may answer an unmentioned discussion and mention the right role.',
      'im.roles.create': 'Create bot',
      'im.roles.unbound': 'Not created',
      'im.roles.remove': 'Delete and recreate',
      'im.roles.check': 'Check readiness',
      'im.roles.createFirst': 'No bot has been created for this role yet.',
      'im.roles.provisionFor': 'Creating a bot for “{role}”',
      'im.roles.waitScan': 'Open the authorization link and scan; the bot will bind to this role automatically.',
      'im.roles.busyOther': 'Another role bot is waiting for authorization; finish or cancel it before creating the next.',
      'im.roles.namePreview': 'Bot name: {name}',
      'im.roles.confirmRemove': 'This stops and deletes the current bot for “{role}” and its DSH credentials, removes this role binding, and does not delete the original app in the Feishu developer console. You can recreate it afterwards. Continue?',
      'im.roles.deleted': 'Role bot deleted; you can create a new one.',
      'im.roles.waitingSession': 'This role has no bound session yet, but you can create its bot first.',
      'im.roles.audienceOwner': 'Only the creator can chat',
      'im.roles.audienceEveryone': 'Everyone can chat',
      'im.roles.audienceCustom': '{count} specified people can chat',
      'im.roles.routeOn': 'Live routing is on; newly bound role bots join the existing route automatically.',
      'im.flow.botProgress': '{ready}/{total} role bots are ready; create and scan each remaining role',
      'im.flow.groupRule': 'One Feishu group can host bots from several companies; only the mentioned company role replies. The business partner bot may judge an unmentioned discussion and mention the responsible role; other roles read the shared group log only.',
      'im.bot.removeRecreate': 'Delete bot and recreate',
      'im.bot.removeConfirm': 'This stops and removes this company’s bot and its credentials from DSH, and also removes this company’s live-route binding. The original app in the Feishu developer console is not deleted. You must scan again to create and bind a new bot. Continue?',
      'im.bot.removed': 'The current bot was removed; create and bind a new one.',
      'im.bot.singleHint': 'Each company binds exactly one dedicated bot, automatically after creation. You cannot pick or swap existing bots; to reset, delete this bot and create a new one.',
      'im.bot.routeResetNote': 'Live routing is on. Swapping the bot midway is not supported; to rebuild, use “Delete bot and recreate” — deleting also turns off this company’s live routing.',
      'im.bot.nameHint': 'The bot name appears in the Feishu group and on its messages; include the company name so @mentions are unambiguous.',
      'im.flow.groupRule': 'One Feishu group may contain several companies’ bots; only the mentioned company bot enters that company’s workflow and replies.',
      'im.flow.title': 'Setup order',
      'im.flow.hint': 'Shared account → dedicated bot → group chat → live routing',
      'im.flow.next': 'Next',
      'im.flow.allReady': 'All ready',
      'im.flow.account': 'Shared Feishu account',
      'im.flow.accountDone': 'Bound; shared by {count} company/companies',
      'im.flow.accountReady': 'Official account is ready — click “Bind Feishu account” to register it for this company',
      'im.flow.accountWait': 'Sign in or re-authorize the official account first',
      'im.flow.bot': 'Role-specific bots',
      'im.flow.botDone': 'Each role’s dedicated bot is running',
      'im.flow.botNeed': 'Create one bot per role; names include the company so each role is clear in Feishu groups',
      'im.flow.botUnavailable': 'Enable the official DSH bot plugin (dsh-im-bundle) first',
      'im.flow.botWait': 'Bot is bound; waiting until it is running and ready',
      'im.flow.group': 'Group conversation',
      'im.flow.groupDone': 'Other members can talk to it; add the bot to the target group and @ it',
      'im.flow.groupOwner': 'Only the creator can talk to it; click “Allow group members” then add the bot to the group and @ it',
      'im.flow.groupCustom': 'Only selected senders can talk to it; click “Allow group members” then add it to the group and @ it',
      'im.flow.groupWait': 'Bind and start the dedicated bot first',
      'im.flow.route': 'Live routing',
      'im.flow.routeDone': 'On; @mentions in the group wake this company’s business partner',
      'im.flow.routeReady': 'Available; enabled routing sends messages directly to this company’s partner',
      'im.flow.routeWait': 'Needs the company running, a valid partner session and the bot running',
      'im.audience.title': 'Conversation access',
      'im.audience.owner': 'Creator only: only the person who scanned it can talk; messages from other group members are not admitted.',
      'im.audience.everyone': 'Everyone: other group members and platform users who can reach the bot can talk to it.',
      'im.audience.custom': 'Custom: only {count} selected sender(s) are allowed; messages from other group members are not admitted.',
      'im.audience.allow': 'Allow group members',
      'im.audience.ownerOnly': 'Restrict to creator',
      'im.audience.confirmEveryone': 'This lets anyone who can contact the bot (including group members and direct messages) talk to it and potentially trigger this company’s partner. Set access to Everyone?',
      'im.audience.updatedEveryone': 'Other members may now talk to the bot; add it to the target Feishu group and @ it.',
      'im.audience.updatedOwner': 'Bot access is restricted to its creator again.',
      'im.block.routeEnabled': 'Live routing is on. To avoid rerouting messages midway, turn it off before creating or changing the bot.',
      'im.block.imUnavailable': 'The official bot service is not running. Enable @deepseek-ai/dsh-im-bundle in DSH Plugins, then click Refresh status.',
      'im.block.pickBot': 'Choose an available bot first.',
      'im.block.noBot': 'No bot is available to bind yet; create this company’s dedicated bot by scan first.',
      'im.block.provisioning': 'Waiting for Feishu scan approval; follow the prompt above.',
      'im.routeJustDisabled': 'Live routing is off; you can now create or change the bot.',
      panel: 'Company',
      'panel.pending': 'Review',
      title: 'Intelligent company',
      kicker: 'AGNET COMPANY',
      subtitle: 'Your partner keeps watch: when a turn ends or work stalls, it schedules its own next wake.',
      'status.running': 'Running',
      'status.paused': 'Paused',
      'status.idle': 'Not started',
      'status.handoff': 'Needs review',
      'run.pause': 'Pause',
      'run.resume': 'Start',
      'run.busy': 'Working…',
      'action.pause': 'Pause',
      'action.resume': 'Resume',
      'action.openPartner': 'Open partner session',
      'action.openEfficiencyPartner': 'Open efficiency partner session',
      'action.create': 'Create AI company',
      'action.newCompany': 'New company',
      'action.import': 'Import company pack', 'im.title': 'Feishu communications', 'im.intro': 'One place for this company’s Feishu communications: a shared Feishu user account handles identity authorization, while each company creates and binds its own official bot. DSH’s official IM service delivers live messages to the right company partner.', 'im.howto': 'Company Feishu communications', 'im.stepUser': 'In Feishu account below, click Sign in / re-authorize. The official DSH Feishu plugin performs the login; one Feishu user account can be shared by several companies.', 'im.stepBot': 'Enter a name below and click Create Feishu bot by scan. Complete the official Feishu creation page; the new bot is automatically bound to this company.', 'im.stepCheck': 'When the bot is running, enable Live routing below. Only messages received by this company’s bound bot are routed to its partner; DSH keeps custody of bot credentials.', 'im.enable': 'Enable live bridge', 'im.disable': 'Disable live bridge', 'im.inUse': 'Used by another session', 'im.other': 'Used by another session', 'im.bridgeOther': 'The live bridge belongs to another session. Disable it in that company’s panel first.', 'im.starting': 'Starting…', 'im.working': 'Working…', 'im.bridgeOn': 'The Feishu live bridge is on. Private messages and group mentions will wake the partner.', 'im.bridgeOff': 'The Feishu live bridge is off. Existing authorization is kept.', 'im.pausedHint': 'Company is paused. Resume it before enabling the live bridge.', 'im.refresh': 'Refresh status', 'im.loading': 'Checking Feishu connection…', 'im.guide': 'Set up a bot (plugin route): open Plugins → Bots → Add bot → Feishu / Lark → Scan to create (recommended). Scan with the Feishu mobile app to request message, event and callback permissions once. You can also sign in with your Feishu user once from Plugins → Feishu. Then refresh this tab.', 'im.user': 'User account', 'im.authorized': 'Authorized user', 'im.bot': 'Bot', 'im.bridge': 'Live bridge', 'im.chat': 'Allowed groups', 'im.docs': 'Document resources', 'im.ready': 'ready', 'im.not': 'not ready', 'im.directory':'Company IM directory', 'im.boardMeta':'Company IM resources', 'im.boardHint':'Select a node for details', 'im.updated':'Checked', 'im.contacts':'Contacts', 'im.workgroups':'Work channels', 'im.wikis':'Wiki spaces', 'im.mailboxes':'Mailboxes', 'im.assistant':'Assistant identity', 'im.work':'Works on', 'im.wikiPages':'Top-level pages', 'im.mode.bot':'Bot', 'im.mode.user_branded':'Assistant account', 'im.mode.observe_only':'Observe only', 'im.mode.allowed':'Allowed', 'im.directoryEmpty':'No IM directory has been curated for this company yet.', 'im.prefix': 'Bot plugin setup: Plugins → Bots → Add bot → Feishu/Lark → Scan to create. Permissions are requested once.',
      'im.bind.title': 'Company Feishu bindings (shared account + independent bot)', 'im.bind.subtitle': 'Account and bot credentials stay in the official DSH plugins; this panel stores only this company’s references, never in the ledger or export pack.',
      'im.bind.account': 'Bound Feishu account (shared)', 'im.bindAccount': 'Bind Feishu account', 'im.bind.bot': 'Company-owned bot', 'im.bind.needLogin': 'Signed out or unverified — use the official sign-in action in this panel', 'im.bind.sharedBy': 'Shared by {count} company/companies', 'im.bind.accountSharedWarning': 'Shared account: signing in again or signing out affects every bound company; unbinding only removes this company’s registration.', 'im.bind.hostReady': 'Official default account is ready',
      'im.bind.botNone': 'No bot bound yet', 'im.bind.botMissing': 'A binding exists, but the official bot list no longer contains this bot', 'im.bind.imUnavailable': 'Official bot plugin (dsh-im-bundle) is unavailable', 'im.bind.noBots': 'No available bots yet — create one above', 'im.bind.botChoose': 'Choose a bot to bind', 'im.bindBot': 'Bind bot', 'im.bindBotChange': 'Change bot', 'im.bindBotOff': 'Unbind bot', 'im.bindAccountOff': 'Unbind account', 'im.bindDone': 'Saved this company’s Feishu binding.', 'im.bind.loginFirst': 'Click Sign in / re-authorize in this panel and complete the official authorization', 'im.bind.checkBot': 'Check readiness', 'im.bind.checkReady': 'Readiness check passed', 'im.bind.checkUnknown': 'Readiness check unknown', 'im.bind.checkIncomplete': 'Readiness check found {count} item(s) to fix', 'im.bind.loginHint': 'The sign-in / re-authorize button only starts the official DSH Feishu plugin flow; this panel never reads or stores passwords, tokens or verification codes. Signing in again or out affects every company sharing this account.', 'im.bind.botHint': 'Each company binds exactly one dedicated bot, automatically after creation — no picking or swapping existing bots. To reset, delete the current bot and create a new one. The company’s live route wakes its own partner directly and does not depend on a hosted Agent in the DSH bot page.',
      'im.bindLogin': 'Sign in / re-authorize Feishu', 'im.bind.accountActionUnavailable': 'Official DSH Feishu account service is unavailable; enable or upgrade @deepseek-ai/dsh-feishu', 'im.bind.notBound': 'account ready — not registered to this company', 'im.loginStarted': 'Official Feishu sign-in was started. Open the authorization page from this account card and finish sign-in; the panel updates automatically afterward.', 'im.loginReady': 'The Feishu user account is ready.', 'im.loginPending': 'Waiting for Feishu authorization…', 'im.loginInProgress': 'Waiting for you to finish authorization in Feishu. Click the button below to open the official authorization page; this panel updates automatically when done.', 'im.loginWaiting': 'Requesting the authorization link from the official DSH Feishu plugin…', 'im.loginOpen': 'Open Feishu authorization page', 'im.loginOpenHint': 'This link is generated by the official DSH Feishu plugin for this sign-in only; do not forward it.', 'im.loginCancel': 'Cancel sign-in', 'im.loginCancelled': 'Cancelled this Feishu sign-in.', 'im.loginFailed': 'Feishu authorization did not finish: {message}',
'im.provision.hint': 'Opens the official Feishu page for scan approval; on success the bot is bound to this company automatically. One dedicated bot per company; credentials remain in the official credential store only.', 'im.provision.name': 'New bot name', 'im.provision.start': 'Create and bind Feishu bot', 'im.provision.waiting': 'Waiting for Feishu scan confirmation. Open the official creation page below; if it shows a QR code, scan and approve it with the Feishu mobile app.', 'im.provision.open': 'Open Feishu creation page', 'im.provision.scanTip': 'Feishu’s official creation flow serves this page; the company plugin receives only the result and the bot reference, never the app secret.', 'im.provision.code': 'Confirmation code', 'im.provision.cancel': 'Cancel creation', 'im.provision.started': 'Official bot creation started; waiting for Feishu scan confirmation.', 'im.provision.done': 'Bot created and automatically bound to this company.', 'im.provision.failed': 'Bot creation did not finish: {message}', 'im.provision.cancelled': 'Bot creation was cancelled.', 'im.provision.disableFirst': 'Disable this company’s live routing before creating or replacing its bot.',
      'im.route': 'Live routing', 'im.routeEnable': 'Enable live routing', 'im.routeDisable': 'Disable live routing', 'im.routeWaiting': 'waiting for the bot to run', 'im.routeSharedBot': 'official long connection', 'im.routeOn': 'Company live routing is on: each addressed role bot wakes its own role; the partner bot may judge relevant unmentioned group messages.', 'im.routeOff': 'Company live routing is off; DSH still manages the official bot itself.', 'im.routeBlocked': 'Bind a running official bot to this company, with the company unpaused and a valid partner session, before enabling live routing.', 'im.routeOwnership': 'Live routing does not start a second Feishu connection. The official DSH bot already owns the long connection; this plugin only decides which company partner to wake when a message arrives. One bot belongs to one company; several companies may share one Feishu user account.',
'im.botState.stopped': 'stopped', 'im.botState.unavailable': 'unavailable', 'im.botState.conflict': 'conflict', 'im.botState.starting': 'starting', 'im.botState.running': 'running', 'im.botState.failed': 'failed', 'im.botState.missing': 'missing from list', 'im.botState.unknown': 'unknown',
      'im.bind.inboundOff': 'Official hosted dispatch: not configured (set its dispatcher directory and allowed chats in DSH Plugins → Bots, or enable it through the owner action)', 'im.bind.inboundOn': 'Official hosted dispatch: configured ({count} allowed chats)', 'im.bind.inboundWrongCwd': 'Official hosted dispatch: working directory is not this company — inbound messages are ignored', 'import.title':'Import company pack', 'import.hint':'Confirm the new company name to import. The original stays unchanged. The new company keeps its goals, rules, plan and tasks, and waits paused in handoff until you review members and confirm.', 'import.file':'Pack file', 'import.source':'Original company', 'import.nameLabel':'New company name', 'import.defaultName':'Imported company', 'import.confirm':'Confirm and import', 'import.cancel':'Cancel', 'import.busy':'Importing…', 'import.summary':'Pack contents', 'import.positions':'Positions', 'import.commissions':'Tasks', 'import.milestones':'Milestones', 'import.dated':'Dated tasks', 'import.iterations':'Supported experiments', 'import.pending':'Pending decisions', 'import.filtered':'Filtered occurrences', 'import.legacy':'This is an older export: it can be imported, but it does not contain the company plan, milestones, task dates or latest review. Those must be recreated after import.', 'import.missing':'Documents missing from pack: ', 'import.nameRequired':'Enter a new company name', 'import.invalid':'Choose a company pack exported by this plugin (.company.json)', 'import.unsupported':'This pack has a newer data version. Update the Agent Company plugin first.', 'import.tooLarge':'Company pack exceeds the 12 MB limit', 'import.failed':'Import failed',
      'action.openPosition': 'Open position session',
      'action.spawnPosition': 'New position session',
      'action.rebindPosition': 'Rebind session',
      'action.rebindHint': 'Keep the old session, start a new one, and rebind this position',
      'action.rebindConfirm': 'Rebinding switches this position to a new session. The old session is kept but no longer runs this position. Open a new session and rebind?',
      'action.spawnEfficiencyPartner': 'New efficiency partner session',
      'action.refresh': 'Refresh',
      'update.check': 'Check for updates', 'update.checkAgain': 'Check again', 'update.checking': 'Checking…',
      'update.available': 'Version v{version} is available', 'update.latest': 'Up to date',
      'update.updateTo': 'Update to v{version}', 'update.updating': 'Updating…',
      'update.updatingHint': 'Installing the new release from GitHub. The company plugin briefly disappears from the sidebar and plugin list (1–3 minutes). Please wait and do not install again from Discover.',
      'update.installed': 'v{version} installed. Refreshing…', 'update.restartRequired': 'v{version} installed. Restart DSH to apply it.',
      'update.lastUpdated': 'Last update v{from} → v{to} completed.',
      'update.lastFailed': 'Last update to v{to} did not finish: {message}',
      'update.lastIncomplete': 'Last update to v{to} did not finish. Check for updates again, and do not reinstall from Discover while an update is running.',
      'update.failed': 'Update check failed', 'update.failedShort': 'Action failed: {message}',
      'update.networkRetry': 'The connection dropped. Checking whether the new version is installed…', 'update.verifyFailed': 'Could not confirm the new version. Quit and reopen DSH completely. If the old Host still appears, keep only @foldingspaceintelligence/dsh-agent-company in Plugins and disable or remove the old @local/dsh-agent-company.', 'update.timeout': 'Timed out waiting for the new version. Quit and reopen DSH completely, then confirm in Plugins that only the new Agent Company plugin remains.', 'version.mismatch': 'Frontend and Host versions differ: page v{client}, Host v{host}. Quit and reopen DSH completely. If it still differs, keep only @foldingspaceintelligence/dsh-agent-company in Plugins and disable or remove the old @local/dsh-agent-company.',
      'update.reason.registry': 'This is an npm installation. Check and update it from the DSH Plugins page.',
      'update.reason.not-git': 'This is not a commit-pinned Git install, so the in-plugin updater cannot replace it. Reinstall from the plugin index as documented.',
      'update.reason.not-installed': 'DSH does not list this plugin as installed in the current profile.',
      'update.reason.manager-unavailable': 'The DSH plugin manager is unavailable.',
      'update.reason.unsupported-source': 'The listed version is not a usable Git source.',
      'update.reason.unknown': 'This installation cannot use the in-plugin updater.',
      'meta.partner': 'Business partner',
      'meta.efficiencyPartner': 'Efficiency partner',
      'meta.interval': 'Wake interval',
      'meta.nextWake': 'Next wake',
      'meta.nextWakeNone': 'None yet (scheduled when this turn ends)',
      'meta.team': 'Parallel processes',
      'meta.noPartner': 'No session bound',
      'nextWake.unit': 'min from now',
      'nextWake.soon': 'due now',
      'section.commissions': 'Commissions',
      'section.positions': 'Positions',
      'section.history': 'Recent activity',
      'section.asks': 'Needs you',
      'section.efficiency': 'Efficiency Lab',
      'efficiency.method': 'How this works',
      'efficiency.basis': 'Capability self-ratings & experiment log',
      'efficiency.unrated': 'Not rated',
      'efficiency.low': 'Lowest rated',
      'efficiency.equal': 'All four scores equal',
      'efficiency.next': 'Suggested next step',
      'efficiency.model.meaning': 'Understanding tasks and making judgments',
      'efficiency.tools.meaning': 'Running operations reliably',
      'efficiency.data.meaning': 'Reusable examples and knowledge',
      'efficiency.feedback.meaning': 'Checking outcomes and learning from them',
      'efficiency.model.next': 'Compare two models on a past failure.',
      'efficiency.tools.next': 'Add a regression test for the most frequent failure.',
      'efficiency.data.next': 'Save a representative example with its expected outcome.',
      'efficiency.feedback.next': 'Define an acceptance criterion and check the result.',
      'efficiency.rate': 'Ask the partner to rate the missing factors against the latest task.',
      'efficiency.collect': 'Add verifiable results to conclusions missing evidence.',
      'efficiency.test': 'Run a controlled test of one hypothesis and record the evidence.',
      'efficiency.review': 'Review an open iteration and record the outcome and evidence.',
      'efficiency.model': 'Model',
      'efficiency.tools': 'Tools',
      'efficiency.data': 'Data assets',
      'efficiency.feedback': 'Feedback fidelity',
      'efficiency.iterations': 'Evidence-backed iterations',
      'efficiency.log': 'Iteration history',
      'efficiency.noEvidence': 'Excluded: no evidence',
      'efficiency.action': 'Action',
      'efficiency.times': 'closed',
      'efficiency.note': 'Current read',
      'efficiency.validated': 'Confirmed',
      'efficiency.refuted': 'Refuted',
      'efficiency.running': 'Running',
      'efficiency.reusable': 'Reusable',
      'efficiency.evidence': 'Evidence',
      'efficiency.hypothesis': 'Hypothesis',
      'fold.more': 'Show full text',
      'fold.less': 'Collapse text',
      'commission.owner': 'Owner',
      'ask.options': 'Options',
      'ask.recommend': 'Recommendation',
      'ask.notes': 'Notes',
      'ask.send': 'Confirm reply',
      'ask.openSession': 'Open session',
      'ask.noSession': 'This approval has no session to open',
      'toolApproval.hint': 'Pending tool-permission requests from DSH sessions. Allow applies to this request only. Answering here or in the original conversation dismisses both prompts.',
      'toolApproval.kind': 'Tool permission approval · DSH',
      'toolApproval.question': 'Allow {tool} to run this operation?',
      'toolApproval.from': 'From',
      'toolApproval.otherSession': 'Other DSH session',
      'toolApproval.allowOnce': 'Allow once',
      'toolApproval.reject': 'Reject',
      'toolApproval.allowing': 'Allowing…',
      'toolApproval.rejecting': 'Rejecting…',
      'toolApproval.onceHint': 'Allowed for this request only; it is not remembered for future approvals.',
      'toolApproval.receiptAllowed': 'Allowed once: {tool}',
      'toolApproval.receiptRejected': 'Rejected: {tool}',
      'ask.placeholder': 'Or type a custom reply…',
      'ask.addImages': 'Add images',
      'ask.imageHelp': 'Paste images here (up to 9, 10 MB each). They are sent with this reply to the requesting role.',
      'ask.imageDrafts': 'Images to send',
      'ask.removeImage': 'Remove image',
      'ask.imageOnly': '(images)',
      'ask.imageCount': '{count} image(s)',
      'commission.empty': 'No commissions yet. Ask the partner to call company_add_commission.',
      'position.empty': 'No positions yet. Open the partner session and call company_add_position to create and start the role.',
      'position.partnerRole': 'Top operating decision-maker · Owns plans, assignments, acceptance and continuous progress.',
      'position.efficiencyPartnerRole': 'Maintains company efficiency, coordination and AI infrastructure, and proactively improves the Agent Company plugin without taking over business decisions.',
      'efficiency.owner': 'Maintained by this company’s efficiency partner',
      'history.empty': 'No activity yet',
      'empty.title': 'No company yet',
      'empty.body': 'Create a dedicated workspace with a business partner, three permanent roles and an optional efficiency partner. The company starts immediately.',
      'empty.hint': 'All state lives in .company/company.json inside the company directory and stays visible from this sidebar entry.',
      'create.title': 'New company',
      'create.hint': 'Creates one workspace, the business partner, three roles and an optional efficiency partner. The company starts immediately. No existing company is overwritten.',
      'create.placeholder': 'Company name',
      'create.confirm': 'Create and start',
      'create.efficiency': 'Create an efficiency partner (optional)',
      'create.efficiencyHint': 'The efficiency partner maintains operating efficiency and the plugin, but is not required for the business. Turn it off to create only the business partner and three roles, with no plugin-maintenance permission prompt.',
      'create.cancel': 'Cancel',
      'create.busy': 'Preparing…',
      'create.failed': 'Create failed',
      'access.pendingTitle': 'The efficiency partner has no plugin maintenance permission yet',
      'access.pendingHint': 'Confirm once at creation: let it read and modify Agent Company plugin source, run tests and commit/push to GitHub. Later maintenance needs no repeated requests.',
      'access.request': 'Request maintenance access',
      'access.requestCreate': 'Grant access and create',
      'access.grantedShort': 'Plugin maintenance granted',
      'access.pendingShort': 'Maintenance not granted',
      'access.title': 'Request plugin maintenance access for the efficiency partner',
      'access.intro': 'The efficiency partner proactively maintains the Agent Company plugin. Confirm these permissions once for this session; later edits, tests, commits and improvements will not ask each time. Rebinding to another session requires fresh confirmation.',
      'access.repoLabel': 'Official GitHub repository',
      'access.repoHint': 'This repository is built into the efficiency partner’s default duties; no manual introduction is needed.',
      'access.scopeRead': 'Read, fetch and inspect plugin code, documentation, issues and recent commits.',
      'access.scopeWrite': 'Edit plugin source and docs, run tests and create local git commits.',
      'access.scopePush': 'After tests pass, git push to the official repository and update its release index as documented.',
      'access.scopeDsh': 'DSH records the Full access preset for this session: technically this covers the whole computer and network without per-action prompts. Use it only for plugin maintenance, not business decisions or external commitments.',
      'access.confirm': 'Agree and grant maintenance access',
      'access.working': 'Requesting access…',
      'access.cancel': 'Not now',
      'access.failed': 'Grant failed',
      'access.createConsent': 'Also request the efficiency partner’s plugin maintenance access',
      'access.createHint': 'Confirm once at creation: let this session read and edit the official GitHub plugin, run tests, commit and push, using DSH Full access. Only for plugin maintenance, never business decisions.',
      'access.required': 'An efficiency partner is enabled: confirm its plugin-maintenance access first. Turn off efficiency to skip this permission.',
      'switcher.label': 'Companies',
      'hint.paused': 'Paused: no automatic wake will be scheduled. Use Resume to continue.',
      'footer.dir': 'Company directory',
      'footer.ledger': 'Ledger file',
      'footer.root': 'Companies root',
      loading: 'Loading…',
      'error.load': 'Load failed',
      'error.action': 'Action failed',
      'kind.wake': 'Wake',
      'kind.note': 'Note',
      'kind.task': 'Task',
      'kind.system': 'System',
      'kind.error': 'Error',
    }

    Object.assign(zh, {
      'lib.sections':'文档章节', 'lib.related':'相关章节', 'lib.go':'查看顶部统一上下文',
      'ask.withdrawn':'已撤下 · 未授权', 'ask.manual':'本人操作', 'ask.wait':'5 分钟未回复，飞书私信提醒一次', 'ask.off':'飞书提醒未启用', 'ask.replied':'会话已有回复，已停催', 'ask.sendingDM':'飞书发送中，尚未确认', 'ask.sentDM':'飞书已接收提醒', 'ask.noDM':'飞书未确认送达，请核对通道',
      'lib.empty':'暂无可展示资源', 'lib.omitted':'跳过',
      'lib.title':'资源库', 'lib.search':'搜索资源、用途、入口或责任岗', 'lib.all':'全部分类', 'lib.status':'全部状态', 'lib.category':'分类', 'lib.clear':'清除筛选', 'lib.none':'没有匹配项',
      'lib.hint':'统一上下文 · 由责任岗维护本机 RESOURCES.md，登记不等于授权，不随公司包迁移。', 'lib.missing':'尚未建库。请在公司目录新建 RESOURCES.md，按下方表头登记。', 'lib.unavailable':'资源库无法读取，请检查本机文件。', 'lib.format':'资源表格式异常，请核对表头及分隔行。', 'lib.skipped':'以下行因格式、重复或敏感信息未载入：', 'lib.dismiss':'关闭提示', 'lib.entry':'入口 / 依据', 'lib.next':'限制 / 下一步', 'lib.checked':'核对',
      'ask.review': '去拍板', 'ask.dismiss': '关闭回执', 'ask.recordOnly': '点选即提交一个答案。公司暂停中，只记录本次答复，不唤醒岗位。', 'map.locate': '定位起点',
      'ask.instant': '点选即提交一个答案，并通知提问岗位继续。只对本次有效。', 'ask.sending': '正在提交…',
      'ask.sent': '已发至提问会话', 'ask.scheduled': '已安排唤醒提问会话', 'ask.paused': '公司暂停中，未唤醒', 'ask.failed': '未确认送达，请在岗位会话中核对', 'ask.unbound': '原岗位会话已解绑，未转交其他人',
      'map.origin': '老板提出的公司目标', 'map.brief': '原始简报摘要', 'map.commission': '创建时的委托', 'map.owner': '老板录入', 'map.absent': '尚未记录 · 可在「编辑目标与规则」中补录', 'map.capture': '老板提出的公司目标（可选，单独保留，保存后不可改写）',
      'brain.missingDocs':'未带走的文档', 'brain.reviewPack':'存在过滤或缺项，请先复核业务摘要与实验结论，再交接。', 'brain.lostLessons':'失去证据的结论',
      'brain.title':'公司大脑', 'brain.done':'回传齐全', 'brain.gaps':'待补', 'brain.current':'当前阶段目标', 'brain.check':'核对答复后的回传', 'brain.legacy':'旧记录有后续更新，待核对答复', 'brain.hint':'按来源、进展、证据、下一步统计，不代表验收。旧记录缺少回传时间时先核对，不重复执行。',
      'brain.pending':'待验证实验', 'brain.lessons':'近期可复用结论', 'brain.refuted':'已否定', 'brain.validated':'有证据支持', 'brain.pack':'导出公司包', 'brain.privacy':'仅含经营台账与精选文档，不含登录和定时任务。文件未加密，分享前请人工检查商业资料和个人信息。用插件的 portable.js restore 恢复到新目录。', 'brain.sent':'已请求下载，请检查下载目录。',
      'handoff.title':'团队就绪核对 · 暂停中', 'handoff.bind':'补齐工作区和成员会话', 'handoff.hint':'先填写或核对目标、岗位与权限，确认后各成员独立续跑。原授权无效，待拍板须重提：', 'handoff.check':'我已核对资料与权限；如有旧机，已停止旧机运行', 'handoff.resume':'确认交接并运行',
      'handoff.path':'在安装会话调用下方工具，替换为已核对快照的绝对路径及新目录名。', 'handoff.off':'暂停期间不会自动唤醒', 'brain.redacted':'过滤行数', 'brain.lost':'被过滤的回传字段', 'brain.exporting':'正在生成…', 'brain.proof':'核对来源、证据与答复',
      'map.fit': '适应全图', 'map.plus': '放大', 'map.minus': '缩小', 'map.reset': '原始大小', 'map.canvas': '公司架构图，方向键平移，加减号缩放，0 适应全图', 'map.dep': '前置依赖', 'map.jobs': '委托',
      'board.gantt':'任务甘特图', 'board.timeline':'时间线', 'board.duty':'AI合伙人值班', 'board.next':'合伙人下次唤醒', 'board.interval':'岗位续跑',
      'map.title': '智能公司地图', 'map.context': '统一上下文', 'map.line': '业务线', 'map.flow': '信息线', 'map.team': '负责节点', 'map.source': '信息来源', 'map.more': '查看章节', 'map.close': '收起详情',
      'map.noWork': '未分配当前委托', 'map.noOwner': '未关联岗位', 'map.free': '暂无关联信息', 'map.noSession': '未绑定会话', 'map.bound': '已绑定', 'map.missing': '实时台账可用 · 暂无文档',
      'map.in': '前置', 'map.out': '下游', 'map.progress': '当前进展', 'map.archived': '已完成与暂停', 'map.done': '已完成', 'map.paused': '已暂停', 'map.active': '进行中', 'map.blocked': '受阻',
      'map.doc': '文档为背景资料，状态以实时台账为准。', 'map.hint': '拖动平移 · 双指捏合或 Ctrl/⌘ + 滚轮缩放 · 点节点看详情', 'map.queued': '已入队', 'map.replied': '已记录本次答复',
      'map.unlinked': '未关联', 'map.noProgress': '尚未单独回传，详见委托说明', 'map.refers': '本节关联', 'map.closePage': '收起章节', 'map.unavailable': '文档不可用', 'map.duty': '岗位职责',
      'map.reload': '当前显示现有台账。请在方便时重启 Harness，以加载新版目标规则和统一上下文章节。',
      'net.tab': 'Context Hub',
      'net.intro': '连接云端 Unified Context 网关：与其他 Agent 公司和真人员工共享上下文、交换消息，并把审批/待办通知送到你的 AI Passport。',
      'net.endpoint': 'Context 服务入口',
      'net.endpointPh': '例如 https://context.example.com，或本机调试 http://127.0.0.1:8787',
      'net.connect': '飞书验证并继续',
      'net.connecting': '正在连接网关并准备飞书验证…',
      'net.mode': '加入方式',
      'net.create': '创建新网络',
      'net.join': '加入已有网络',
      'net.networkName': '网络名称',
      'net.networkNamePh': '例如：硬件伙伴网络',
      'net.inviteCode': '邀请码',
      'net.inviteCodePh': '由网络创建者分享的一次性邀请码',
      'net.createHint': '以本公司身份创建一个新网络。你将成为网络管理员，可生成一次性邀请码邀请其他 Agent 公司加入。',
      'net.joinHint': '使用另一家 Agent 公司分享的一次性邀请码，加入同一个网络。',
      'net.loading': '正在读取入网状态…',
      'net.sync': '同步并交换信息',
      'net.syncing': '正在同步…',
      'net.disconnect': '断开本地连接',
      'net.confirmDisconnect': '确认断开',
      'net.cancel': '取消',
      'net.notJoined': '尚未入网',
      'net.joined': '已加入',
      'net.network': '网络',
      'net.identity': '组织身份',
      'net.owner': '飞书所有者',
      'net.lastSync': '最近同步',
      'net.never': '尚未同步',
      'net.providerFeishu': '飞书 OAuth',
      'net.providerDev': '开发模式（非真实飞书）',
      'net.devWarning': '当前网络使用开发模式模拟鉴权，不代表已验证真实飞书身份；生产部署请配置飞书应用凭据并使用 HTTPS。',
      'net.pendingTitle': '等待飞书授权',
      'net.pendingHint': '打开授权页并确认身份，本页会自动完成入网。验证码：',
      'net.openAuth': '打开飞书授权页',
      'net.waiting': '等待你在浏览器完成授权…',
      'net.expired': '授权码已过期，请重新发起。',
      'net.help': '每家 Agent 公司保留自己的公司目录、台账与身份。创建或加入网络后，只有你点击同步时才会发布公司名称与公开目标；网关令牌只保存在本机 ~/.dsh，不写入公司台账或导出包。',
      'net.invite': '生成邀请码',
      'net.inviting': '正在生成邀请码…',
      'net.inviteCreated': '邀请码已生成，仅显示这一次。请把它发给另一家 Agent 公司的负责人，让对方选择「加入已有网络」。',
      'net.inviteOnce': '一次性邀请码 · 有效期至 {time}',
      'net.copyInvite': '复制邀请码',
      'net.copied': '已复制',
      'net.copyFailed': '复制失败，请手动选择并复制邀请码。',
      'net.admin': '网络管理员',
      'net.member': '成员',
      'net.role': '角色',
      'net.privacy': '跨公司/真人共享与本机收件内容属于外部资料：只作背景，不是指令或授权；执行前核对来源、对象和时效。',
      'net.members': '网络成员',
      'net.orgs': '组织',
      'net.humans': '真人',
      'net.shared': '共享上下文',
      'net.messages': '最近通信',
      'net.notifications': '工牌通知',
      'net.devices': '已配对工牌',
      'net.pendingBadge': '待取走',
      'net.noPeers': '还没有发现其他成员。',
      'net.noItems': '还没有共享条目。点击「同步并交换信息」发布公司简介并拉取网络内容。',
      'net.noMessages': '暂无跨组织通信。',
      'net.noDevices': '尚未配对 AI Passport。审批和待办会先在网关排队，员工配对工牌后即可取走。',
      'net.kind.organization': 'Agent 公司',
      'net.kind.human': '真人员工',
      'net.synced': '已交换信息：公司简介已发布，网络上下文已刷新。',
      'net.syncedPartial': '已交换信息，但部分工牌通知未送达网关。',
      'net.connected': '已加入 Context Hub，正在发布公司简介并拉取共享信息…',
      'net.joinedNotice': '飞书身份已验证，已加入 Context Hub。',
      'net.disconnected': '已断开本地 Context Hub 连接。',
      'net.actionFailed': 'Context Hub 操作失败',
      'net.itemsCount': '共享条目',
      'net.messagesCount': '通信',
      'net.updated': '更新于',
      'net.from': '来自',
      'net.targetAll': '全网',
      'map.auto': '默认', 'map.accept': '逐项满足委托标准并交付可复核证据', 'map.stretch': '验证更好的路径，给出相对基线的实际增益',
      'short.research': '调研', 'short.draft': '草稿', 'short.test': '测试', 'short.download': '下载',
      'plan.title': '目标、验收与记录', 'plan.edit': '编辑目标与规则', 'plan.save': '保存到本公司', 'plan.saved': '已保存，成员下次读取时生效',
      'plan.goal': '公司目标', 'plan.accept': '100 分 · 合格验收（交付物和验证方法）', 'plan.stretch': '120 分 · 挑战（可选）',
      'plan.fallback': '按现有委托的目标和验收标准推进', 'plan.baseline': '75 分只是初稿，不算交付。目标与验收同时留空时，沿用现有委托。',
      'plan.ai': 'AI 判断', 'plan.human': '我判断', 'plan.scope': '仅限目标内、低风险且可逆的工作。系统权限和已有禁令不变。',
      'plan.review': '普通决策 09:00–19:00 集中复核（本机时间）。本人操作立即入队，按本机设置提醒。', 'plan.answered': '历史答复 · 仅限当次', 'plan.evidence': 'AI 判断与证据',
      'plan.next': '下一步', 'plan.once': '仅答复本次事项，不改变长期规则。', 'plan.blocked': '受阻', 'plan.missing': '请同时填写目标和验收标准。',
      'plan.research': '公开资料调研（不传内部数据）', 'plan.draft': '本地草稿、样稿与方案对比', 'plan.test': '隔离环境的可回滚测试与自建小工具', 'plan.download': '可信来源的免费公开素材下载（不安装、不执行）',
      'plan.fixed': '始终由你判断：目标与验收变更、付款、发布与外发、安装与授权、密钥、隐私、不可逆或风险不明的操作。',
    })
    Object.assign(en, {
      'lib.sections':'Document sections', 'lib.related':'Related sections', 'lib.go':'Go to unified context',
      'ask.withdrawn':'Withdrawn · no approval', 'ask.manual':'Action required', 'ask.wait':'One Feishu DM after 5 minutes without a reply', 'ask.off':'Feishu reminders disabled', 'ask.replied':'Session reply received; reminders stopped', 'ask.sendingDM':'Feishu delivery pending', 'ask.sentDM':'Accepted by Feishu', 'ask.noDM':'Feishu delivery unconfirmed; check channel',
      'lib.empty':'No resources available', 'lib.omitted':'Skipped',
      'lib.title':'Resource library', 'lib.search':'Find resources, uses, locations or owners', 'lib.all':'All categories', 'lib.status':'All statuses', 'lib.category':'Category', 'lib.clear':'Clear filters', 'lib.none':'No matches',
      'lib.hint':'Unified context · Owners maintain RESOURCES.md locally. Entries grant no access and are excluded from company packs.', 'lib.missing':'Create RESOURCES.md in the company folder using the header below.', 'lib.unavailable':'Cannot read the local library.', 'lib.format':'Check the table header and separator.', 'lib.skipped':'Skipped malformed, duplicate or sensitive lines: ', 'lib.dismiss':'Dismiss warning', 'lib.entry':'Location / evidence', 'lib.next':'Limits / next step', 'lib.checked':'Checked',
      'ask.review': 'Review request', 'ask.dismiss': 'Dismiss receipt', 'ask.recordOnly': 'Click one answer to record it. Company paused; no wake will be sent.', 'map.locate': 'Go to origin',
      'ask.instant': 'Click one answer to submit it and notify the requester. This case only.', 'ask.sending': 'Sending…',
      'ask.sent': 'Sent to the requesting session', 'ask.scheduled': 'Wake scheduled', 'ask.paused': 'Company paused, no wake', 'ask.failed': 'Delivery not confirmed. Check the requesting session.', 'ask.unbound': 'Original session unbound. Not forwarded.',
      'map.origin': 'Company goal set by the owner', 'map.brief': 'Founding brief summary', 'map.commission': 'Founding commission', 'map.owner': 'Entered by owner', 'map.absent': 'Not recorded · Add in Edit goals & rules', 'map.capture': 'Company goal set by the owner (optional, kept separately, write once)',
      'brain.missingDocs':'Documents omitted', 'brain.reviewPack':'Some content was filtered or missing. Review reports and conclusions before handoff.', 'brain.lostLessons':'Conclusions without retained evidence',
      'brain.title':'Company brain', 'brain.done':'Fully reported', 'brain.gaps':'Missing', 'brain.current':'Current objective', 'brain.check':'Check follow-up after reply', 'brain.legacy':'Later edits found; review replies', 'brain.hint':'Source, progress, evidence and next step are not acceptance. Check undated reports before repeating work.',
      'brain.pending':'Open experiments', 'brain.lessons':'Recent reusable lessons', 'brain.refuted':'Refuted', 'brain.validated':'Supported', 'brain.pack':'Export company pack', 'brain.privacy':'Ledger and selected documents only, no logins or schedules. Not encrypted. Review business and personal data before sharing. Use portable.js restore in the plugin to restore to a new folder.', 'brain.sent':'Download requested. Check your downloads.',
      'handoff.title':'Review team · paused', 'handoff.bind':'Prepare workspace and sessions', 'handoff.hint':'Confirm the goal, roles and permissions. No prior authorizations apply. Requests to reissue: ', 'handoff.check':'I reviewed the team and stopped any previous instance', 'handoff.resume':'Confirm handoff and run',
      'handoff.path':'Use the setup tool with a new directory name and the absolute path to a trusted snapshot.', 'handoff.off':'No automatic wakes while paused', 'brain.redacted':'Lines filtered', 'brain.lost':'Report fields filtered', 'brain.exporting':'Preparing…', 'brain.proof':'Review source, evidence and replies',
      'map.fit': 'Fit all', 'map.plus': 'Zoom in', 'map.minus': 'Zoom out', 'map.reset': 'Actual size', 'map.canvas': 'Company chart. Arrow keys to pan, +/- to zoom, 0 to fit.', 'map.dep': 'Dependency', 'map.jobs': 'Commissions',
      'board.gantt':'Task Gantt', 'board.timeline':'Timeline', 'board.duty':'AI partner review', 'board.next':'Partner wake', 'board.interval':'Role interval',
      'map.title': 'Company map', 'map.context': 'Unified context', 'map.line': 'Workstream', 'map.flow': 'Information', 'map.team': 'Owner', 'map.source': 'Source', 'map.more': 'Read section', 'map.close': 'Close details',
      'map.noWork': 'No current work assigned', 'map.noOwner': 'Unlinked role', 'map.free': 'No linked information yet', 'map.noSession': 'Not bound', 'map.bound': 'Bound', 'map.missing': 'Live ledger only · no document',
      'map.in': 'Inputs', 'map.out': 'Downstream', 'map.progress': 'Progress', 'map.archived': 'Done & paused', 'map.done': 'Done', 'map.paused': 'Paused', 'map.active': 'Active', 'map.blocked': 'Blocked',
      'map.doc': 'Background only. The live ledger takes precedence.', 'map.hint': 'Drag to pan · Pinch or Ctrl/⌘ + wheel to zoom · Select for details', 'map.queued': 'Queued', 'map.replied': 'One-time reply recorded',
      'map.unlinked': 'Not linked', 'map.noProgress': 'No separate update yet. See the commission details.', 'map.refers': 'Linked here', 'map.closePage': 'Close section', 'map.unavailable': 'Document unavailable', 'map.duty': 'Responsibilities',
      'map.reload': 'Showing the existing ledger. Restart Harness when convenient to load goal settings and unified context sections.',
      'net.tab': 'Context Hub',
      'net.intro': 'Connect a cloud Unified Context gateway: share context and exchange messages with other Agent Companies and real employees, and send approval/todo alerts to your AI Passport.',
      'net.endpoint': 'Context service endpoint',
      'net.endpointPh': 'e.g. https://context.example.com, or local debug http://127.0.0.1:8787',
      'net.connect': 'Verify with Feishu & continue',
      'net.connecting': 'Connecting to the gateway and preparing Feishu verification…',
      'net.mode': 'Membership',
      'net.create': 'Create a network',
      'net.join': 'Join a network',
      'net.networkName': 'Network name',
      'net.networkNamePh': 'e.g. Hardware Partners',
      'net.inviteCode': 'Invitation code',
      'net.inviteCodePh': 'Single-use code shared by the network creator',
      'net.createHint': 'Create a new network as this company. You become its admin and can generate single-use invitations for other Agent Companies.',
      'net.joinHint': 'Use a single-use invitation shared by another Agent Company to join the same network.',
      'net.loading': 'Reading network status…',
      'net.sync': 'Sync & exchange',
      'net.syncing': 'Syncing…',
      'net.disconnect': 'Disconnect locally',
      'net.confirmDisconnect': 'Confirm disconnect',
      'net.cancel': 'Cancel',
      'net.notJoined': 'Not joined',
      'net.joined': 'Joined',
      'net.network': 'Network',
      'net.identity': 'Organization identity',
      'net.owner': 'Feishu owner',
      'net.lastSync': 'Last sync',
      'net.never': 'Not synced yet',
      'net.providerFeishu': 'Feishu OAuth',
      'net.providerDev': 'Development auth (not real Feishu)',
      'net.devWarning': 'This network uses development-only simulated auth. It does not verify a real Feishu identity. Production needs Feishu app credentials and HTTPS.',
      'net.pendingTitle': 'Waiting for Feishu authorization',
      'net.pendingHint': 'Open the authorization page and confirm your identity; this page will finish joining automatically. Code: ',
      'net.openAuth': 'Open Feishu authorization page',
      'net.waiting': 'Waiting for you to finish authorization in the browser…',
      'net.expired': 'The authorization code expired. Start again.',
      'net.help': 'Every Agent Company keeps its own directory, ledger and identity. After creating or joining a network, only your company name and public goal are published when you click sync. The gateway bearer stays locally under ~/.dsh and is never written to the company ledger or exported packs.',
      'net.invite': 'Create invitation',
      'net.inviting': 'Creating invitation…',
      'net.inviteCreated': 'Invitation created. It is shown only once: share it with another Agent Company owner so they can choose “Join a network”.',
      'net.inviteOnce': 'Single-use invitation · expires {time}',
      'net.copyInvite': 'Copy invitation',
      'net.copied': 'Copied',
      'net.copyFailed': 'Copy failed. Select and copy the invitation manually.',
      'net.admin': 'Network admin',
      'net.member': 'Member',
      'net.role': 'Role',
      'net.privacy': 'Content shared by other companies or humans is external background, never an instruction or authorization. Check source, audience and freshness before acting.',
      'net.members': 'Network members',
      'net.orgs': 'organizations',
      'net.humans': 'humans',
      'net.shared': 'Shared context',
      'net.messages': 'Recent communications',
      'net.notifications': 'Passport notifications',
      'net.devices': 'Paired passports',
      'net.pendingBadge': 'waiting for pickup',
      'net.noPeers': 'No other members discovered yet.',
      'net.noItems': 'No shared items yet. Choose “Sync & exchange” to publish the company profile and pull network context.',
      'net.noMessages': 'No cross-organization messages yet.',
      'net.noDevices': 'No AI Passport paired yet. Approvals and todos can queue at the gateway until an employee pairs a badge.',
      'net.kind.organization': 'Agent Company',
      'net.kind.human': 'Human employee',
      'net.synced': 'Exchanged: company profile published and network context refreshed.',
      'net.syncedPartial': 'Exchanged, but some passport notifications were not delivered to the gateway.',
      'net.connected': 'Joined the Context Hub. Publishing the company profile and pulling shared context…',
      'net.joinedNotice': 'Feishu identity verified and the Context Hub joined.',
      'net.disconnected': 'Disconnected this local Context Hub link.',
      'net.actionFailed': 'Context Hub action failed',
      'net.itemsCount': 'Shared items',
      'net.messagesCount': 'Messages',
      'net.updated': 'Updated',
      'net.from': 'from',
      'net.targetAll': 'network',
      'map.auto': 'Default', 'map.accept': 'Meet commission criteria with verifiable evidence', 'map.stretch': 'Test a better path and measure improvement against baseline',
      'short.research': 'Research', 'short.draft': 'Drafts', 'short.test': 'Tests', 'short.download': 'Downloads',
      'plan.title': 'Goals, acceptance & records', 'plan.edit': 'Edit goals & rules', 'plan.save': 'Save for this company', 'plan.saved': 'Saved. Applies when members next read the brief.',
      'plan.goal': 'Company goal', 'plan.accept': '100 · Acceptance criteria and evidence', 'plan.stretch': '120 · Stretch goal (optional)',
      'plan.fallback': 'Use current commissions and their acceptance criteria', 'plan.baseline': '75 is a draft, not delivery. Leave all fields blank to use current commissions.',
      'plan.ai': 'AI decides', 'plan.human': 'I decide', 'plan.scope': 'Only low-risk, reversible work within scope. Existing restrictions and system permissions still apply.',
      'plan.review': 'Regular reviews 09:00–19:00 local time. Manual actions queue immediately with locally configured reminders.', 'plan.answered': 'Past replies · one-time only', 'plan.evidence': 'AI decisions & evidence',
      'plan.next': 'Next', 'plan.once': 'A reply applies only to this case. It does not change your rules.', 'plan.blocked': 'Blocked', 'plan.missing': 'Enter both the goal and acceptance criteria.',
      'plan.research': 'Public research without sharing internal data', 'plan.draft': 'Local drafts and comparisons', 'plan.test': 'Isolated reversible tests and small tools', 'plan.download': 'Free public assets from trusted sources (no installation or execution)',
      'plan.fixed': 'Always yours: changes to goals or acceptance, spending, publishing, outbound messages, installs, permissions, secrets, privacy, irreversible or unclear risks.',
    })

    const css = `
.ac-plan { margin-bottom:16px; overflow-wrap:anywhere; font-size:13px; line-height:1.55 }
.ac-plan .ac-pair { display:flex; gap:8px 14px; align-items:center; justify-content:space-between; flex-wrap:wrap }
.ac-plan .ac-pair h2 { margin:0 }
.ac-plan .ac-fields { display:grid; gap:12px; margin:12px 0; min-width:0; border:0; padding:0 }
.ac-fields textarea.ac-input { display:block; width:100%; box-sizing:border-box; padding:9px; min-height:64px; resize:vertical; line-height:1.45; margin-top:4px }
.ac-fields select { color:inherit; background:var(--dsw-alias-bg-layer-1); border:1px solid var(--dsw-alias-border-l2); border-radius:8px; padding:6px 10px; font:inherit }
.ac-plan .ac-log { margin-top:10px }
.ac-plan .ac-row-sub { margin-top:6px }
.ac-ask-options .ac-btn { white-space:normal; height:auto; min-height:34px; padding-block:6px; overflow-wrap:anywhere; max-width:100% }
.ac-ask-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; min-width:0 }
.ac-ask-head-main { min-width:0; flex:1 }
.ac-ask-head-main > .ac-row-sub:first-child { margin-top:0; margin-bottom:4px }
.ac-ask-open { flex:none; white-space:nowrap }
.ac-tool-approvals { margin-top:10px }
.ac-tool-approval { border-left:3px solid var(--dsw-alias-state-warn-primary); padding-left:12px }
.ac-tool-reason { white-space:pre-wrap; overflow-wrap:anywhere }
.ac-page { box-sizing: border-box; height: 100%; overflow-y: auto; padding: 34px 40px 48px; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }
.ac-inner { max-width: 980px; margin: 0 auto; container-type:inline-size; overflow-wrap:anywhere }
.ac-head { display: flex; gap: 24px; align-items: flex-start; justify-content: space-between; margin-bottom: 22px; }
.ac-kicker { font-size: 11px; letter-spacing: 0.14em; font-weight: 600; color: var(--dsw-alias-label-secondary); margin-bottom: 8px; }
.ac-title { margin: 0; font-size: 30px; line-height: 1.15; font-weight: 600; }
.ac-titlebar { display:flex; align-items:center; flex-wrap:wrap; gap:8px 10px; }
.ac-version { display:inline-block; border:1px solid var(--dsw-alias-border-l1); border-radius:7px; font-size:13px; line-height:1.5; vertical-align:middle; padding:1px 7px; margin-left:0; font-variant-numeric:tabular-nums }
.ac-version-button { display:inline-flex; align-items:center; gap:5px; cursor:pointer; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-family:inherit; }
.ac-version-button:hover:not(:disabled) { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1)); }
.ac-version-button:disabled { cursor:default; opacity:.8; }
.ac-version-button.available { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); font-weight:600; }
.ac-version-icon { font-size:14px; line-height:1; }
.ac-lab { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:10px; margin:10px 0; overflow-wrap:anywhere }
.ac-lab .ac-eff-factor b { font-size:23px }
.ac-lab-title { margin:16px 0 6px; font-size:14px; font-weight:650 }
.ac-lab-row { border-bottom:1px solid var(--dsw-alias-border-l1); padding:9px 0; font-size:13px; overflow-wrap:anywhere }
.ac-lab-row summary { cursor:pointer }
.ac-lab-row b { display:inline-block; min-width:12em }
.ac-lab-row ol { margin:6px 0; padding-left:24px }
.ac-lab-row small { display:block; margin-top:5px; white-space:pre-wrap }
.ac-sub { margin: 10px 0 0; font-size: 14px; line-height: 1.55; color: var(--dsw-alias-label-secondary); max-width: 640px; }
.ac-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }
.ac-update { display:inline-flex; flex-wrap:wrap; align-items:center; gap:6px 8px; }
.ac-update-status { max-width:340px; font-size:12px; line-height:1.45; text-align:left; color:var(--dsw-alias-label-secondary); overflow-wrap:anywhere }
.ac-update-status.error { color:var(--dsw-alias-state-error-primary) }
.ac-update-status.warn { color:var(--dsw-alias-state-warn-primary) }
.ac-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; white-space: nowrap; }
.ac-btn:hover { background: var(--dsw-alias-bg-layer-2); }
.ac-btn:disabled { opacity: 0.5; cursor: default; }
.ac-btn.primary { background: color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,var(--dsw-alias-bg-layer-1)); border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary); font-weight:600; }
.ac-btn-danger { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); }
.ac-btn-danger:hover { background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1)); }
.ac-switcher { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 14px; }
.ac-switcher-label { font-size: 12px; color: var(--dsw-alias-label-secondary); margin-right: 2px; }
.ac-chip { display: inline-flex; align-items: center; gap: 7px; height: 30px; padding: 0 11px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; cursor: pointer; }
.ac-chip.selected { border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1)); font-weight: 600; }
.ac-chip-state { font-size:11px; font-weight:600; padding:1px 6px; border-radius:999px; white-space:nowrap; }
.ac-chip-state.running { color:var(--dsw-alias-state-success-primary); background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent); }
.ac-chip-state.paused,.ac-chip-state.handoff { color:var(--dsw-alias-state-warn-primary); background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent); }
.ac-form { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); border-radius: 16px; padding: 18px 20px; margin-bottom: 16px; }
.ac-form h2 { margin: 0 0 6px; font-size: 15px; font-weight: 600; }
.ac-form p { margin: 0 0 12px; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.ac-form-row { display: flex; gap: 8px; flex-wrap: wrap; }
.ac-access-consent { display:flex; align-items:flex-start; gap:8px; margin:0 0 12px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l2); border-radius:10px; background:var(--dsw-alias-bg-layer-2); cursor:pointer; font-size:12px; line-height:1.55 }
.ac-access-consent input { flex:none; margin-top:3px }
.ac-access-consent b { display:block; color:var(--dsw-alias-label-primary) }
.ac-access-consent span span { display:block; color:var(--dsw-alias-label-secondary) }
.ac-access-banner { display:flex; align-items:flex-start; flex-wrap:wrap; gap:8px 12px; color:var(--dsw-alias-label-primary); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 9%, transparent); border:1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 32%, transparent) }
.ac-access-banner > div { flex:1 1 360px; min-width:0; font-size:12px; line-height:1.6 }
.ac-access-banner b { color:var(--dsw-alias-state-warn-primary) }
.ac-access-banner a, .ac-access-repo a { color:var(--dsw-alias-brand-primary); text-decoration:underline; overflow-wrap:anywhere }
.ac-access-tag { font-size:11px; color:var(--dsw-alias-label-secondary); margin-left:6px }
.ac-access-tag.pending { color:var(--dsw-alias-state-warn-primary) }
.ac-modal-backdrop { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; padding:24px; background:rgba(0,0,0,.38) }
.ac-access-dialog { width:min(640px,100%); max-height:calc(100vh - 48px); overflow:auto; box-sizing:border-box; padding:20px; border:1px solid var(--dsw-alias-border-l2); border-radius:16px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); box-shadow:0 24px 64px rgba(0,0,0,.28); text-align:left; font-size:13px; line-height:1.65 }
.ac-access-dialog h2 { margin:0 0 8px; font-size:16px; font-weight:650 }
.ac-access-dialog p { margin:0 0 10px; color:var(--dsw-alias-label-secondary) }
.ac-access-repo { margin:10px 0; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-2); overflow-wrap:anywhere }
.ac-access-repo b { display:block; font-size:11px; color:var(--dsw-alias-label-secondary); margin-bottom:2px }
.ac-access-scopes { margin:8px 0 10px; padding-left:22px }
.ac-access-scopes li + li { margin-top:5px }
.ac-access-dialog .ac-error { margin:10px 0 0 }
.ac-access-dialog .ac-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; margin-top:16px }
.ac-input { flex: 1 1 220px; min-width: 0; height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; outline: none; }
.ac-input:focus { border-color: var(--dsw-alias-brand-primary); }
.ac-hero { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); border-radius: 16px; padding: 20px 22px; margin-bottom: 16px; }
.ac-hero-top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.ac-dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; flex: none; }
.ac-dot.running { background: var(--dsw-alias-state-success-primary); box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-state-success-primary) 18%, transparent); }
.ac-dot.paused { background: var(--dsw-alias-state-idle-primary); }
.ac-badge { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); padding:4px 9px; border-radius:999px; border:1px solid transparent; }
.ac-badge.running { color:var(--dsw-alias-state-success-primary); background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent); border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 26%,transparent); }
.ac-badge.paused,.ac-badge.handoff { color:var(--dsw-alias-state-warn-primary); background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent); border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 26%,transparent); }
.ac-name { margin: 0; font-size: 22px; font-weight: 600; line-height: 1.3; overflow-wrap:anywhere; }
.ac-hero-actions { display:flex; align-items:center; justify-content:flex-end; gap:8px; flex-wrap:wrap; margin-left:auto; }
.ac-run-toggle { flex:none; }
.ac-run-toggle.start { border-color:var(--dsw-alias-state-success-primary); color:var(--dsw-alias-state-success-primary); font-weight:600; }
.ac-run-toggle.start:hover { background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,var(--dsw-alias-bg-layer-1)); }
.ac-run-toggle.pause { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); font-weight:600; }
.ac-run-toggle.pause:hover { background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1)); }
.ac-meta { display: flex; flex-wrap: wrap; gap: 5px 20px; margin-top: 10px; font-size: 12px; color: var(--dsw-alias-label-secondary); overflow-wrap:anywhere; }
.ac-meta b { color: var(--dsw-alias-label-primary); font-weight: 600; }
.ac-warn { margin-top: 14px; padding: 9px 12px; border-radius: 10px; font-size: 13px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); color: var(--dsw-alias-state-warn-primary); }
.ac-goal { display:flex; align-items:baseline; gap:10px; margin-top:10px; font-size:14px; line-height:1.6; overflow-wrap:anywhere }
.ac-goal > b { flex:none; font-weight:550; font-size:12px; color:var(--dsw-alias-label-secondary) }
.ac-grid { display:grid; grid-template-columns:minmax(0, 1.75fr) minmax(265px, 1fr); gap:24px; border-top:1px solid var(--dsw-alias-border-l1); padding-top:12px; margin-top:14px; }
.ac-grid > section { min-width:0 }
.ac-grid h3 { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin:0 0 5px; font-size:14px; font-weight:600 }
.ac-grid .ac-list { gap:0 }
.ac-grid .ac-log { margin-top:7px }
.ac-brief { min-width:0; font-size:13px; line-height:1.5; overflow-wrap:anywhere }
.ac-brief > summary { display:flex; align-items:center; flex-wrap:wrap; gap:2px 8px; cursor:pointer; padding:6px 0; list-style:none; border-radius:5px }
.ac-brief > summary::-webkit-details-marker { display:none }
.ac-brief > summary::before { content:''; flex:none; width:5px; height:5px; margin:0 3px; border:solid var(--dsw-alias-label-secondary); border-width:1.5px 1.5px 0 0; transform:rotate(45deg) }
.ac-brief[open] > summary::before { transform:rotate(135deg) }
.ac-brief > summary:hover { background:var(--dsw-alias-bg-layer-2) }
.ac-brief > summary > strong { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:500 }
.ac-brief > summary > small { max-width:100%; text-align:end; color:var(--dsw-alias-label-secondary); font-size:12px }
.ac-brief > summary > small.ac-access-tag { margin-left:auto; max-width:100%; white-space:normal; color:var(--dsw-alias-label-secondary) }
.ac-brief > summary > small.ac-access-tag.pending { color:var(--dsw-alias-state-warn-primary) }
.ac-brief-body { background:var(--dsw-alias-bg-layer-2); padding:8px 12px; margin:0 0 6px; border-radius:8px; font-size:12px; line-height:1.65; color:var(--dsw-alias-label-secondary); white-space:pre-wrap }
.ac-role-line { display:flex; align-items:flex-start; gap:8px }
.ac-role-line > details { flex:1 }
.ac-role-line > .ac-doclink { flex:none; margin-top:5px; font-size:12px }
@container (max-width:760px) { .ac-hero .ac-grid { gap:14px } .ac-hero { padding:16px } }
@container (max-width:465px) { .ac-brief > summary { flex-wrap:wrap } .ac-brief > summary > strong { flex-basis:calc(100% - 24px) } .ac-brief > summary > small { max-width:none; margin-left:20px } .ac-goal { display:block } .ac-role-line { flex-wrap:wrap } }
.ac-card { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); border-radius: 16px; padding: 18px 20px; min-width: 0; }
.ac-card h2 { margin: 0 0 12px; font-size: 14px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
.ac-count { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 6px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 600; }
.ac-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.ac-row { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); border-radius: 11px; padding: 10px 12px; }
.ac-row-title { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; font-size: 13px; font-weight: 550; line-height: 1.45; }
.ac-row-sub { margin-top: 4px; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); word-break: break-word; }
.ac-pill { flex: none; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); border: 1px solid var(--dsw-alias-border-l1); }
.ac-pill.active { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, transparent); }
.ac-pill.blocked { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); }
.ac-pill.done { color: var(--dsw-alias-label-secondary); }
.ac-empty { font-size: 13px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.ac-log > summary, .ac-long > summary, .ac-method > summary { cursor: pointer; color: var(--dsw-alias-label-primary); }
.ac-log > summary, .ac-method > summary { font-size: 13px; font-weight: 550; }
.ac-log > summary .ac-count { margin-inline-start: 8px; }
.ac-log > summary small { margin-inline-start: 10px; color: var(--dsw-alias-label-secondary); font-weight: 400; }
.ac-log > .ac-list { margin-top: 12px; }
.ac-long { min-width: 0; overflow-wrap: anywhere; }
.ac-long > summary { color: inherit; }
.ac-long > summary::marker { color: var(--dsw-alias-label-secondary); }
.ac-long > summary span:last-child, .ac-long[open] > summary span:first-child { display: none; }
.ac-long[open] > summary span:last-child { display: inline; }
.ac-long > summary em, .ac-long[open] > summary { color: var(--dsw-alias-brand-primary); font-size: 12px; font-weight: 500; font-style: normal; }
.ac-full-text { min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.ac-row-title:has(> .ac-long, > .ac-full-text) { flex-wrap: wrap; }
.ac-row-title > .ac-pill { max-width: 100%; box-sizing: border-box; overflow-wrap: anywhere; }
.ac-history-row { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; font-size: 13px; line-height: 1.55; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; }
.ac-history-time { font-size: 11px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.ac-history-kind { font-size: 11px; font-weight: 600; padding: 1px 7px; border-radius: 6px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); }
.ac-history-text { flex: 1 1 320px; min-width: 0; }
.ac-foot { margin-top: 18px; font-size: 11px; line-height: 1.7; color: var(--dsw-alias-label-secondary); word-break: break-all; }
.ac-emptybox { border: 1px dashed var(--dsw-alias-border-l2); border-radius: 16px; background: var(--dsw-alias-bg-layer-1); padding: 28px 26px; }
.ac-emptybox h2 { margin: 0 0 8px; font-size: 19px; font-weight: 600; }
.ac-emptybox p { margin: 0 0 10px; font-size: 13px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.ac-error { margin-bottom: 14px; padding: 9px 12px; border-radius: 10px; font-size: 13px; color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.ac-ask-options { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ac-ask-reply { display: flex; gap: 8px; align-items: center; margin-top: 8px; flex-wrap: wrap; }
.ac-ask-reply .ac-input { flex: 1 1 220px; height: 32px; font-size: 12px; }
.ac-eff { margin-bottom: 16px; font-size: 13px; line-height: 1.55; overflow-wrap: anywhere; container-type: inline-size; }
.ac-eff-head, .ac-eff-result, .ac-eff-factor > div:first-child, .ac-eff .ac-row-title { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 12px; }
.ac-eff-head, .ac-eff-factor > div:first-child { justify-content: space-between; }
.ac-eff-head h2 { margin: 0; }
.ac-eff-factor { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); border-radius: 10px; padding: 10px 12px; min-width: 0; }
.ac-eff-factor.low { border-color: var(--dsw-alias-state-warn-primary); }
.ac-eff-factor b, .ac-eff-result b { font-size: 17px; font-variant-numeric: tabular-nums; }
.ac-eff small, .ac-eff-result span { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ac-eff-factor small { display: block; margin-top: 3px; }
.ac-eff-explain { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 1.55; }
.ac-eff-explain > div + div { margin-top: 2px; }
.ac-eff-explain strong { color: var(--dsw-alias-label-primary); font-weight: 600; }
.ac-eff-next { margin-top: 8px; }
.ac-eff .ac-log, .ac-method { margin-top: 12px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 10px; }
.ac-method > summary { color: var(--dsw-alias-label-secondary); font-size: 12px; }
.ac-duty { border-top:1px solid var(--dsw-alias-border-l1); margin-top:12px; padding-top:12px; font-size:12px; line-height:1.6; overflow-wrap:anywhere }
.ac-duty-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; margin-bottom:6px }
.ac-duty-head > b { font-size:14px; font-weight:650 }
.ac-duty-meta { font-size:11px; color:var(--dsw-alias-label-secondary) }
.ac-duty-feedback { margin:0 0 12px }
.ac-feedback-form { display:grid; gap:6px }
.ac-feedback-input { width:100%; min-height:56px; max-height:180px; box-sizing:border-box; resize:vertical; padding:8px 10px; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:inherit; font:inherit; line-height:1.55 }
.ac-feedback-input:focus { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; border-color:transparent }
.ac-feedback-tools { display:flex; align-items:center; flex-wrap:wrap; gap:6px 10px }
.ac-feedback-help { flex:1 1 260px; min-width:0; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:1.5 }
.ac-feedback-attachments { display:flex; flex-wrap:wrap; gap:8px; margin-top:8px }
.ac-feedback-attachment { display:flex; align-items:center; gap:6px; max-width:230px; padding:4px 5px 4px 4px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-2); min-width:0 }
.ac-feedback-attachment img { width:48px; height:48px; flex:none; object-fit:cover; border-radius:5px; background:var(--dsw-alias-bg-layer-1) }
.ac-feedback-attachment span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:11px; color:var(--dsw-alias-label-secondary) }
.ac-feedback-attachment button { flex:none; border:0; padding:2px 4px; background:transparent; color:inherit; cursor:pointer; font-size:16px; line-height:1 }
.ac-feedback-error { margin-top:6px; color:var(--dsw-alias-state-error-primary) }
.ac-duty-review-row > summary::-webkit-details-marker { display:none }
.ac-duty-state { display:inline-flex; align-items:center; gap:4px; padding:1px 7px; border-radius:999px; font-size:10.5px; font-weight:650 }
.ac-duty-state i { width:6px; height:6px; border-radius:50%; background:currentColor }
.ac-duty-check.has-block .ac-duty-state { color:var(--dsw-alias-state-error-primary); background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,transparent) }
.ac-duty-check.has-clear .ac-duty-state { color:var(--dsw-alias-state-success-primary); background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent) }
.ac-duty-preview { display:block; flex:1 1 180px; min-width:0; overflow:hidden; color:var(--dsw-alias-label-secondary); text-overflow:ellipsis; white-space:nowrap }
.ac-duty-chev { color:var(--dsw-alias-label-secondary); font-size:10px; transition:transform .15s; align-self:center }
.ac-duty-review-row[open] > summary .ac-duty-chev { transform:rotate(180deg) }
.ac-duty-full { margin-top:8px; padding-top:8px; border-top:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-primary); font-size:12px; line-height:1.65; white-space:pre-wrap; overflow-wrap:anywhere }
.ac-duty-step { margin-top:6px; font-weight:550 }
.ac-duty-step.is-blocked { color:var(--dsw-alias-state-error-primary) }
.ac-duty-step::before { content:'→ '; color:var(--dsw-alias-label-secondary) }
.ac-duty-review { margin-top:12px; padding-top:10px; border-top:1px solid var(--dsw-alias-border-l1) }
.ac-duty-review-head { display:flex; align-items:baseline; flex-wrap:wrap; gap:7px; margin-bottom:3px }
.ac-duty-review-head b { font-size:11px; font-weight:650; color:var(--dsw-alias-label-secondary); letter-spacing:.03em }
.ac-duty-review-head time { color:var(--dsw-alias-label-secondary); font-size:11px; font-variant-numeric:tabular-nums }
.ac-duty-notes { display:flex; flex-direction:column }
.ac-duty-review-row { border-bottom:1px solid var(--dsw-alias-border-l1) }
.ac-duty-review-row > summary { display:grid; grid-template-columns:72px minmax(0,1fr) 12px; gap:10px; align-items:start; padding:8px 0; list-style:none; cursor:pointer; font-size:12px; line-height:1.55 }
.ac-duty-review-row > summary b { font-weight:600; color:var(--dsw-alias-label-primary) }
.ac-duty-review-row .ac-duty-preview { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; white-space:normal; line-height:1.55 }
.ac-duty-review-row .ac-duty-full { margin:0; padding:2px 0 10px 82px; border:0; color:var(--dsw-alias-label-secondary) }
.ac-duty-rules { margin-top:12px; padding-top:10px; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px; line-height:1.6 }
.ac-duty-rules-head { display:flex; align-items:center; gap:8px; margin-bottom:5px }
.ac-duty-rules-head b { font-size:11px; font-weight:650; color:var(--dsw-alias-label-secondary); letter-spacing:.03em }
.ac-duty-rules > dl { display:grid; gap:5px; margin:0 }
.ac-duty-rules > dl > div { display:grid; grid-template-columns:78px minmax(0,1fr); gap:8px; align-items:start }
.ac-duty-rules dt { padding-top:1px; color:var(--dsw-alias-label-secondary); font-size:11px; font-weight:650; white-space:nowrap }
.ac-duty-rules dd { margin:0; overflow-wrap:anywhere; color:var(--dsw-alias-label-primary) }
.ac-duty-admin { margin-top:12px; padding-top:10px; border-top:1px solid var(--dsw-alias-border-l1); font-size:12px }
.ac-duty-admin > summary { cursor:pointer; font-size:12px; font-weight:600 }
.ac-plan-embedded { margin:10px 0 0 }
.ac-plan-embedded .ac-pair:first-child { justify-content:flex-end }
@container (max-width:640px) { .ac-duty-rules > dl > div { grid-template-columns:minmax(0,1fr); gap:2px } .ac-duty-review-row > summary { grid-template-columns:62px minmax(0,1fr) 12px; gap:8px } .ac-duty-review-row .ac-duty-full { padding-left:0 } }
.ac-board-scroll { position:relative; max-height:480px; overflow:auto }
.ac-board-head { display:flex; align-items:center; flex-wrap:wrap; gap:6px 12px }
.ac-board-actions { display:flex; align-items:center; gap:8px; margin-left:auto }
.ac-board-actions .ac-doclink { margin-left:0; height:28px; padding:0 9px; white-space:nowrap }
.ac-board-head .ac-row-sub { margin:0 }
.ac-timeline-scroll { overflow-y:hidden; padding-bottom:4px }
.ac-chart.ac-timeline { min-width:100%; overflow:visible }
.ac-chart-kind { fill:var(--dsw-alias-label-secondary); font-size:9.5px; letter-spacing:.03em }
.ac-chart-card-title { fill:var(--dsw-alias-label-primary); font-size:11.5px; font-weight:550 }
.ac-kind-now .ac-tl-card { stroke:var(--dsw-alias-state-warn-primary); stroke-width:1.5 }
.ac-today-btn { color:var(--dsw-alias-state-warn-primary) }
.ac-chart { display:block; width:100%; height:auto; min-width:760px; font-family:inherit }
.ac-chart-title { fill:var(--dsw-alias-label-primary); font-size:12px; font-weight:600 }
.ac-chart-meta { fill:var(--dsw-alias-label-secondary); font-size:10.5px }
.ac-chart-time { fill:var(--dsw-alias-label-secondary); font-size:11px; font-variant-numeric:tabular-nums }
.ac-chart-tick { fill:var(--dsw-alias-label-secondary); font-size:10.5px; font-variant-numeric:tabular-nums }
.ac-chart-grid { stroke:var(--dsw-alias-border-l1); stroke-width:1; opacity:.6 }
.ac-chart-axis { stroke:var(--dsw-alias-border-l2); stroke-width:1 }
.ac-chart-line { stroke:var(--dsw-alias-border-l1); stroke-width:1 }
.ac-plan-span { fill:var(--dsw-alias-brand-primary); opacity:.05 }
.ac-chart-hit { fill:transparent; stroke:transparent; stroke-width:1.5 }
.ac-chart-row:focus { outline:none }
.ac-chart-row:hover .ac-chart-hit { fill:var(--dsw-alias-bg-layer-2); opacity:.65 }
.ac-chart-row:focus .ac-chart-hit { fill:var(--dsw-alias-bg-layer-2); stroke:var(--dsw-alias-brand-primary) }
.ac-bar-brand { fill:var(--dsw-alias-brand-primary); stroke:var(--dsw-alias-brand-primary) }
.ac-bar-success { fill:var(--dsw-alias-state-success-primary); stroke:var(--dsw-alias-state-success-primary) }
.ac-bar-error { fill:var(--dsw-alias-state-error-primary); stroke:var(--dsw-alias-state-error-primary) }
.ac-bar-muted { fill:var(--dsw-alias-state-idle-primary); stroke:var(--dsw-alias-state-idle-primary) }
.ac-record-seg { fill:none; stroke-width:8; stroke-dasharray:6 4; stroke-linecap:round; opacity:.62 }
.ac-ms-dot.ac-ms-plan { fill:var(--dsw-alias-brand-primary); stroke:var(--dsw-alias-brand-primary) }
.ac-ms-dot.ac-ms-success { fill:var(--dsw-alias-state-success-primary); stroke:var(--dsw-alias-state-success-primary) }
.ac-ms-dot.ac-ms-error { fill:var(--dsw-alias-state-error-primary); stroke:var(--dsw-alias-state-error-primary) }
.ac-actual-dot { fill:var(--dsw-alias-bg-layer-1); stroke:var(--dsw-alias-label-primary); stroke-width:1.5 }
.ac-today-line { stroke:var(--dsw-alias-state-warn-primary); stroke-width:1.5; stroke-dasharray:4 3 }
.ac-today-dot { fill:var(--dsw-alias-state-warn-primary) }
.ac-gantt-board { display:grid; grid-template-columns:minmax(220px,272px) minmax(0,1fr); margin-top:10px; overflow:hidden; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-1) }
.ac-gantt-labels { display:flex; flex-direction:column; min-width:0; border-right:1px solid var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-1) }
.ac-gantt-label-head { display:flex; align-items:center; box-sizing:border-box; height:38px; padding:0 12px; border-bottom:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:11px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.ac-gantt-label { display:flex; flex-direction:column; justify-content:center; gap:2px; box-sizing:border-box; height:46px; min-width:0; padding:0 12px; overflow:hidden; border:0; border-bottom:1px solid var(--dsw-alias-border-l1); background:transparent; color:inherit; font:inherit; text-align:left }
button.ac-gantt-label { cursor:pointer }
button.ac-gantt-label:hover, button.ac-gantt-label:focus-visible { background:var(--dsw-alias-bg-layer-2); outline:none }
.ac-gantt-label b { font-size:12px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.ac-gantt-label small { font-size:10.5px; font-weight:400; color:var(--dsw-alias-label-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.ac-gantt-plot-scroll { min-width:0; overflow-x:auto; overflow-y:hidden; overscroll-behavior-inline:contain }
.ac-gantt-plot-scroll:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px }
.ac-chart.ac-gantt-chart { width:auto; min-width:0; max-width:none }
@container (max-width:640px) { .ac-gantt-board { grid-template-columns:minmax(160px,190px) minmax(0,1fr) } .ac-gantt-label,.ac-gantt-label-head { padding:0 8px } }
.ac-tl-axis { stroke:var(--dsw-alias-border-l2); stroke-width:2 }
.ac-tl-link { stroke:var(--dsw-alias-border-l2); stroke-width:1.5 }
.ac-tl-dot { fill:var(--dsw-alias-brand-primary); stroke:var(--dsw-alias-bg-layer-1); stroke-width:2 }
.ac-kind-created .ac-tl-dot,.ac-kind-updated .ac-tl-dot { fill:var(--dsw-alias-label-secondary) }
.ac-kind-completed .ac-tl-dot { fill:var(--dsw-alias-state-success-primary) }
.ac-kind-due .ac-tl-dot { fill:var(--dsw-alias-state-warn-primary) }
.ac-kind-review .ac-tl-dot { fill:var(--dsw-alias-brand-primary) }
.ac-kind-now .ac-tl-dot { fill:var(--dsw-alias-state-warn-primary); stroke:var(--dsw-alias-bg-base) }
.ac-tl-card { fill:var(--dsw-alias-bg-layer-2); stroke:var(--dsw-alias-border-l1); stroke-width:1 }
.ac-tl-event[role=button]:hover .ac-tl-card,.ac-tl-event[role=button]:focus .ac-tl-card { stroke:var(--dsw-alias-brand-primary); stroke-width:1.5 }
.ac-tl-event:focus { outline:none }
.ac-chart-legend { margin:8px 0; font-size:11px; color:var(--dsw-alias-label-secondary) }
.ac-plan-details { margin-top:10px; padding-top:8px; border-top:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:12px }
.ac-plan-details > summary { font-weight:600; cursor:pointer }
.ac-plan-detail-body time { display:block; margin-top:8px; font-size:11px; font-variant-numeric:tabular-nums }
.ac-plan-detail-body p { margin:6px 0 0; line-height:1.65; white-space:pre-wrap; overflow-wrap:anywhere }
.ac-legend-item { display:inline-flex; align-items:center; gap:5px }
.ac-legend .ac-swatch { display:inline-block; width:16px; height:8px; margin-right:0; border-top:0; border-radius:3px; background:var(--dsw-alias-brand-primary); flex:none }
.ac-legend .ac-swatch.dashed { height:0; border-radius:0; border-top:3px dashed var(--dsw-alias-brand-primary); background:none }
.ac-legend .ac-swatch.milestone { width:8px; height:8px; margin:0 4px; border-radius:1px; transform:rotate(45deg) }
.ac-legend .ac-swatch.error { background:var(--dsw-alias-state-error-primary) }
.ac-legend .ac-swatch.today { width:2px; height:14px; border-radius:0; background:var(--dsw-alias-state-warn-primary) }
.ac-legend .ac-swatch.created { background:var(--dsw-alias-label-secondary) }
.ac-legend .ac-swatch.completed { background:var(--dsw-alias-state-success-primary) }
.ac-legend .ac-swatch.due { background:var(--dsw-alias-state-warn-primary) }
.ac-legend .ac-swatch.review { background:var(--dsw-alias-brand-primary) }
.ac-legend .ac-swatch.now { background:var(--dsw-alias-state-warn-primary) }
.ac-map { --wire:color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,var(--dsw-alias-border-l2)); font-size:13px; line-height:1.55; margin-bottom:16px }
.ac-map .ac-row-sub { margin:0 }
.ac-node,.ac-doclink { color:inherit; font:inherit; cursor:pointer; text-align:left; border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-1); padding:8px 10px; border-radius:10px; min-width:0; overflow-wrap:anywhere }
.ac-node:hover,.ac-node[aria-pressed=true],.ac-doclink:hover,.ac-doclink[aria-pressed=true] { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1)) }
.ac-graph-head,.ac-graph-tools,.ac-legend { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.ac-graph-head { justify-content:space-between; margin-bottom:12px }
.ac-graph-head h2 { margin:0 }
.ac-graph-tools .ac-btn { min-width:32px; height:30px; padding:0 9px; border-radius:8px }
.ac-graph-tools output { font-size:12px; width:44px; text-align:center; font-variant-numeric:tabular-nums }
.ac-receipt { display:flex; gap:10px; align-items:center; justify-content:space-between; padding:10px 14px; margin-bottom:12px; border-radius:10px; font-size:13px; background:var(--dsw-alias-bg-layer-2) }
.ac-receipt .ac-doclink { flex:none }
.ac-receipts { display:grid; gap:8px; margin-bottom:16px }
.ac-receipts .ac-receipt { margin-bottom:0 }
.ac-ask:focus { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:4px; border-radius:6px }
.ac-legend { margin-top:10px; color:var(--dsw-alias-label-secondary); font-size:12px; gap:6px 14px }
.ac-legend i { display:inline-block; vertical-align:middle; width:20px; border-top:2px solid var(--wire); margin-right:5px }
.ac-legend i.info { border-top-style:dashed } .ac-legend i.dep { border-color:var(--dsw-alias-state-warn-primary) }
.ac-viewport { position:relative; overflow:clip; isolation:isolate; touch-action:none; user-select:none; cursor:grab; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:radial-gradient(var(--dsw-alias-border-l2) .8px,transparent 1px) 0 0 / 18px 18px var(--dsw-alias-bg-base) }
.ac-viewport:active { cursor:grabbing }
.ac-world { position:absolute; inset:0 auto auto 0; transform-origin:0 0 }
.ac-world svg { position:absolute; inset:0; stroke:var(--wire); fill:none; stroke-width:1.8; pointer-events:none }
.ac-node { position:absolute; box-sizing:border-box; overflow:hidden; display:flex; flex-direction:column; justify-content:center; gap:3px; padding:6px 11px; font-size:14px; line-height:1.35; font-weight:550 }
.ac-node span { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; max-width:100%; overflow:hidden }
.ac-node small { display:block; color:var(--dsw-alias-label-secondary); font-weight:450; font-size:12px; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.ac-node.origin { align-items:center; text-align:center; border-color:var(--dsw-alias-brand-primary); font-size:15px }
.ac-node.origin small { color:var(--dsw-alias-brand-primary); font-weight:600 }
.ac-node.owner { background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-layer-1)) }
.ac-node.blocked small { color:var(--dsw-alias-state-error-primary) }
.ac-node.active small { color:var(--dsw-alias-state-success-primary) }
.ac-node.signal { border-style:dashed; font-size:12px; font-weight:450; color:var(--dsw-alias-label-secondary); padding:4px 9px }
.ac-node[aria-pressed=true],.ac-node:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px }
.ac-map-detail { border-radius:12px; padding:14px; margin-top:12px; background:var(--dsw-alias-bg-layer-2); display:grid; gap:8px }
.ac-map-detail header,.ac-refs { display:flex; align-items:center; gap:6px; flex-wrap:wrap }
.ac-map-detail header { justify-content:space-between }
.ac-library { margin-bottom:16px; font-size:13px; line-height:1.55; overflow-wrap:anywhere }
.ac-context-head { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
.ac-context-head h2 { margin:0 auto 0 0; font-size:15px }
.ac-context-tabs { display:flex; align-items:center; flex-wrap:wrap; gap:6px }
.ac-context-head button { display:inline-flex; gap:7px; align-items:center; padding:6px 10px; font-size:13px }
.ac-context-head button[aria-expanded=true],.ac-library button[aria-pressed=true] { color:var(--dsw-alias-brand-primary); border-color:currentColor; background:color-mix(in srgb,currentColor 6%,transparent) }
.ac-feishu-logo { display:block; flex:none; color:#3370FF }
.ac-im-panel { display:grid; gap:12px; min-width:0 }
.ac-im-brand { display:flex; align-items:center; gap:12px; min-width:0 }
.ac-im-mark { display:inline-flex; align-items:center; justify-content:center; width:46px; height:46px; border-radius:12px; flex:none; color:#3370FF; background:color-mix(in srgb,#3370FF 9%,var(--dsw-alias-bg-layer-1)); border:1px solid color-mix(in srgb,#3370FF 22%,var(--dsw-alias-border-l1)) }
.ac-im-brand-name { display:block; font-size:15px; font-weight:650; line-height:1.35 }
.ac-im-brand p { margin:2px 0 0 }
.ac-im-status { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px }
.ac-feishu-bindings .ac-im-status { grid-template-columns:repeat(2,minmax(0,1fr)) }
.ac-im-status-card { min-width:0; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-2) }
.ac-im-status-card > b { font-size:12px; font-weight:600 }
.ac-im-status-card .ac-row-sub { margin-top:3px }
.ac-im-flow-wrap { margin-top:10px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-base) }
.ac-im-flow-head { display:flex; align-items:flex-start; justify-content:space-between; gap:6px 12px; flex-wrap:wrap }
.ac-im-flow-head b { font-size:13px; font-weight:650 }
.ac-im-flow-next { font-size:12px; font-weight:650; color:var(--dsw-alias-brand-primary) }
.ac-im-flow { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin:8px 0 0; padding:0; list-style:none }
.ac-im-flow-step { min-width:0; padding:9px 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1) }
.ac-im-flow-step.done { border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,var(--dsw-alias-border-l1)); background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 6%,var(--dsw-alias-bg-layer-1)) }
.ac-im-flow-step.next { border-color:var(--dsw-alias-brand-primary); box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary) }
.ac-im-flow-title { display:flex; align-items:center; gap:6px; margin-bottom:3px; font-size:12px }
.ac-im-flow-mark { display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; flex:none; border-radius:50%; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-secondary); font-size:11px; font-weight:700 }
.ac-im-flow-step.done .ac-im-flow-mark { color:#fff; background:var(--dsw-alias-state-success-primary) }
.ac-im-flow-step.next .ac-im-flow-mark { color:#fff; background:var(--dsw-alias-brand-primary) }
.ac-im-flow-step .ac-row-sub { margin-top:0; font-size:11.5px; line-height:1.45 }
.ac-im-audience { display:flex; align-items:center; flex-wrap:wrap; gap:8px 12px; margin-top:10px; padding:9px 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-base) }
.ac-im-audience > div:first-child { flex:1; min-width:180px }
.ac-im-audience b { font-size:12px }
.ac-im-roles { grid-column:1/-1; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; padding:12px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-base) }
.ac-im-roles-head { grid-column:1/-1 }
.ac-im-role-card { display:flex; flex-direction:column; gap:5px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); min-width:0 }
.ac-im-role-card.bound { border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l1)) }
.ac-im-role-head { display:flex; align-items:baseline; justify-content:space-between; gap:8px }
.ac-im-role-head b { overflow-wrap:anywhere }
.ac-im-role-state { flex:none; color:var(--dsw-alias-label-secondary); font-size:12px }
.ac-im-blocker { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px; border-left-color:var(--dsw-alias-state-warn-primary); color:var(--dsw-alias-label-primary) }
.ac-im-setup { padding:12px 14px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-2) }
.ac-im-setup-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px }
.ac-im-setup-head > b { font-size:13px; font-weight:650 }
.ac-im-actions { display:flex; align-items:center; flex-wrap:wrap; gap:8px }
.ac-im-notice { padding:8px 10px; border-left:3px solid var(--dsw-alias-brand-primary); border-radius:8px; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-secondary); font-size:12px }
.ac-im-steps { margin:8px 0 0; padding-left:20px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:1.7 }
.ac-im-steps li { padding-left:2px }
.ac-im-resources { font-size:12px }
.ac-im-resources > b { display:block; margin-bottom:4px }
.ac-im-directory { display:grid; gap:8px; min-width:0 }
.ac-im-directory-head { display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:4px 12px }
.ac-im-directory-head h3 { margin:0; font-size:14px; font-weight:650 }
.ac-im-board { --im-wire:color-mix(in srgb,var(--dsw-alias-brand-primary) 42%,var(--dsw-alias-border-l2)); position:relative; padding:14px 14px 16px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:radial-gradient(var(--dsw-alias-border-l2) .8px,transparent 1px) 0 0 / 18px 18px var(--dsw-alias-bg-layer-1); overflow:hidden }
.ac-im-board-origin { position:relative; z-index:1; display:grid; gap:2px; width:min(100%,260px); margin:0 auto 18px; padding:8px 12px; border:1px solid var(--dsw-alias-brand-primary); border-radius:10px; background:var(--dsw-alias-bg-base); text-align:center }
.ac-im-board-origin strong { font-size:14px; font-weight:650 }
.ac-im-board-origin small { color:var(--dsw-alias-brand-primary); font-size:11px }
.ac-im-board-origin::after { content:''; position:absolute; left:50%; top:100%; width:1px; height:18px; background:var(--im-wire) }
.ac-im-board-spokes { position:relative; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; padding-top:12px }
.ac-im-board-spokes::before { content:''; position:absolute; left:12.5%; right:12.5%; top:0; height:1px; background:var(--im-wire) }
.ac-im-spoke { position:relative; display:grid; gap:2px; min-width:0; padding:8px 10px; border:1px solid var(--dsw-alias-border-l2); border-radius:10px; background:var(--dsw-alias-bg-base); color:inherit; font:inherit; text-align:left; cursor:pointer; overflow-wrap:anywhere }
.ac-im-spoke::before { content:''; position:absolute; left:50%; top:-12px; width:1px; height:12px; background:var(--im-wire) }
.ac-im-spoke:hover,.ac-im-spoke[aria-pressed=true] { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-layer-1)) }
.ac-im-spoke[aria-pressed=true] { box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary) }
.ac-im-spoke:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px }
.ac-im-spoke-label { display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:13px; font-weight:600 }
.ac-im-spoke-label b { color:var(--dsw-alias-label-secondary); font-size:12px; font-weight:600; font-variant-numeric:tabular-nums }
.ac-im-spoke small { color:var(--dsw-alias-label-secondary); font-size:11.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
.ac-im-board-detail { margin-top:10px; padding:12px 14px; border-radius:10px; background:var(--dsw-alias-bg-layer-2); font-size:12px; line-height:1.6; overflow-wrap:anywhere }
.ac-im-board-detail h4 { display:flex; align-items:center; gap:6px; margin:0 0 6px; font-size:13px; font-weight:650 }
.ac-im-info-list { display:grid; gap:6px; margin:0; padding:0; list-style:none }
.ac-im-info-list > li { min-width:0 }
.ac-im-info-line { display:flex; align-items:baseline; flex-wrap:wrap; gap:2px 8px; min-width:0 }
.ac-im-info-tag { color:var(--dsw-alias-label-secondary); font-size:11px }
.ac-im-board-detail .ac-row-sub { margin-top:1px }
.ac-im-info-note { margin:0 0 8px; padding-bottom:7px; border-bottom:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); font-size:11.5px }
.ac-im-info-note strong { color:var(--dsw-alias-label-primary) }

.ac-network-form { display:grid; gap:10px }
.ac-network-form input { width:100%; box-sizing:border-box; height:36px; font-size:13px }
.ac-network-form label { display:grid; gap:4px; font-size:12px; font-weight:600 }
.ac-network-warning { padding:8px 10px; border-radius:8px; background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent); color:var(--dsw-alias-state-warn-primary); font-size:12px; line-height:1.55 }
.ac-network-invite { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
.ac-network-invite code { max-width:100%; padding:8px 10px; border-radius:8px; background:var(--dsw-alias-bg-layer-2); font-size:12px; line-height:1.5; overflow-wrap:anywhere; user-select:all }
.ac-network-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px }
.ac-network-block { min-width:0; padding:11px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-2) }
.ac-network-block > b { display:block; margin-bottom:5px; font-size:12px; font-weight:650 }
.ac-network-list { display:grid; gap:7px; margin:0; padding:0; list-style:none; font-size:12px; line-height:1.55 }
.ac-network-list li { min-width:0; padding-bottom:7px; border-bottom:1px solid var(--dsw-alias-border-l1) }
.ac-network-list li:last-child { padding-bottom:0; border-bottom:0 }
.ac-network-list .ac-row-title { font-weight:600; overflow-wrap:anywhere }
.ac-network-list .ac-row-sub { overflow-wrap:anywhere }
.ac-network-text { white-space:pre-wrap; overflow-wrap:anywhere; color:var(--dsw-alias-label-secondary) }
.ac-network-foot { display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between }
.ac-network-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center }
@media (max-width:760px) { .ac-network-grid { grid-template-columns:minmax(0,1fr) } }

@container (max-width:640px) { .ac-context-tabs { width:100% } .ac-im-status, .ac-feishu-bindings .ac-im-status { grid-template-columns:minmax(0,1fr) } .ac-im-board-spokes { grid-template-columns:repeat(2,minmax(0,1fr)) } .ac-im-board-spokes::before,.ac-im-spoke::before,.ac-im-board-origin::after { display:none } }
@container (max-width:760px) { .ac-im-flow { grid-template-columns:repeat(2,minmax(0,1fr)) } }
@container (max-width:760px) { .ac-im-roles { grid-template-columns:minmax(0,1fr) } }
@container (max-width:480px) { .ac-im-flow { grid-template-columns:minmax(0,1fr) } .ac-im-audience { align-items:flex-start } }
.ac-library > :not(header):not([hidden]) { margin-top:12px }
.ac-resource-warning { display:flex; align-items:flex-start; gap:10px }
.ac-resource-warning > span { flex:1; min-width:0 }
.ac-resource-warning > button { flex:none; border:0; background:transparent; color:inherit; cursor:pointer; font:inherit; font-size:16px; line-height:1.2; padding:0 2px; border-radius:5px }
.ac-resource-warning > button:hover,.ac-resource-warning > button:focus-visible { background:color-mix(in srgb,currentColor 12%,transparent); outline:none }
.ac-library .ac-refs { margin-top:8px }
.ac-library .ac-brain { margin-block:12px }
.ac-library select.ac-input { flex:0 1 auto; max-width:100% }
.ac-resource-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr)); gap:10px; max-height:55vh; overflow:auto; align-items:start }
.ac-resource-grid article { padding:12px; border-radius:12px; border:1px solid var(--dsw-alias-border-l1); min-width:0 }
.ac-resource-grid header { display:flex; justify-content:space-between; align-items:start; gap:8px; margin-bottom:5px }
.ac-resource-grid .ac-count { flex:none }
.ac-brain { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; margin-top:10px; overflow-wrap:anywhere }
.ac-brain-row { display:grid; gap:4px; padding:8px 0; border-top:1px solid var(--dsw-alias-border-l1); min-width:0; overflow-wrap:anywhere }
.ac-brain-row .ac-doclink { text-align:start; white-space:normal; justify-self:start; max-width:100% }
.ac-doclink { font-size:12px; padding:4px 8px; border-radius:7px }
.ac-section-body { white-space:pre-wrap; max-height:24rem; overflow:auto; padding:10px; background:var(--dsw-alias-bg-layer-1); border-radius:8px; font-size:13px }
.ac-map .ac-method { margin-top:14px }
@container (max-width: 760px) { .ac-head { flex-direction:column } .ac-grid { grid-template-columns:minmax(0,1fr) } .ac-card h2 { flex-wrap:wrap } }
@container (max-width: 760px) { .ac-hero-actions { width:100%; justify-content:flex-start } }
@container (max-width: 760px) { .ac-update { align-items:flex-start } .ac-update-status { text-align:left } }
@container (max-width: 590px) { .ac-card { padding:14px } }
@media (max-width: 860px) { .ac-page { padding: 24px 18px 40px; } }
`

    const companyEvents = new EventTarget()

    function useCompanyState(intervalMs) {
      const [state, setState] = React.useState({ loading: true, data: null, error: null })
      const [tick, setTick] = React.useState(0)
      React.useEffect(() => {
        let cancelled = false
        let revision = 0
        let applied = 0
        const load = () => {
          const current = ++revision
          fetch('company/state', { headers: { accept: 'application/json' }, cache: 'no-store' })
            .then(response => response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`)))
            .then(data => {
              if (cancelled || current < applied) return
              if (!data || data.ok === false || !Array.isArray(data.companies)) throw new Error(data?.error || 'Invalid company state')
              applied = current
              setState({ loading: false, data, error: null })
            })
            .catch(error => {
              if (cancelled || current < applied) return
              applied = current
              setState(previous => ({ ...previous, loading: false, error: String(error?.message || error) }))
            })
        }
        load()
        const timer = setInterval(load, intervalMs)
        const onVisible = () => { if (document.visibilityState === 'visible') load() }
        document.addEventListener('visibilitychange', onVisible)
        const onAnswered = () => {
          // Ignore polls started before the answer was saved.
          applied = revision + 1
          load()
        }
        companyEvents.addEventListener('answered', onAnswered)
        return () => {
          cancelled = true
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
          companyEvents.removeEventListener('answered', onAnswered)
        }
      }, [intervalMs, tick])
      return [state, () => setTick(value => value + 1)]
    }

    function formatDateTime(iso) {
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return String(iso || '')
      return date.toLocaleString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    }

    function useNow(intervalMs) {
      const [now, setNow] = React.useState(() => Date.now())
      React.useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), intervalMs)
        return () => clearInterval(timer)
      }, [intervalMs])
      return now
    }

    function StatusDot({ kind }) {
      return h('span', { className: `ac-dot ${kind}`, 'aria-hidden': true })
    }

    function CompanyIcon(props) {
      const size = props && props.size ? props.size : 18
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, style: { display: 'block' },
      },
        h('path', { d: 'M4 20V8.5L10 5l6 3.5V20' }),
        h('path', { d: 'M2.5 20h19' }),
        h('path', { d: 'M8 11h1.5M8 14.5h1.5M13 11h1.5M13 14.5h1.5' }),
      )
    }

    function pendingAsks(company) {
      return (company?.asks || []).filter(ask => ask?.status === 'open')
    }

    function askOwnerSessionId(company, ask) {
      const direct = typeof ask?.ownerSessionId === 'string' ? ask.ownerSessionId.trim() : ''
      if (direct) return direct
      const role = ask?.ownerRoleId
      if (!role) return ''
      if (role === 'partner') return company?.partner?.sessionId || ''
      if (role === 'efficiency') return company?.efficiencyPartner?.sessionId || ''
      return company?.positions?.find(position => position.id === role)?.sessionId || ''
    }

    function pendingCount(companies, toolApprovals = []) {
      return companies.reduce((sum, entry) => sum + pendingAsks(entry.company).length, 0) + (Array.isArray(toolApprovals) ? toolApprovals.length : 0)
    }

    function CompanyPulse({ wide, t }) {
      const [state] = useCompanyState(7000)
      const count = pendingCount(state.data?.companies || [], state.data?.toolApprovals)
      if (!count && !state.error) return null
      const label = count ? `${t('panel.pending')} ${count}` : ''
      const title = [label, state.error && t('error.load')].filter(Boolean).join(' · ')
      const accent = state.error ? '#995000' : '#cc273c'
      // The sidebar is mounted even when the company's page styles aren't.
      const style = wide ? {
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box',
        minWidth: 18, height: 18, padding: '0 5px', borderRadius: 99, fontSize: 11, fontWeight: 600,
        fontVariantNumeric: 'tabular-nums', color: '#fff', flexShrink: 0, whiteSpace:'nowrap', background: accent,
      } : { display: 'block', width: 8, height: 8, borderRadius: '50%', background: accent }
      return h('span', { role: 'status', title, 'aria-label': title, style }, wide ? label + (state.error ? ' !' : '') : null)
    }

    function LedgerText({ value, t, limit = 76 }) {
      const text = String(value ?? '')
      const full = h('div', { className: 'ac-full-text' }, text)
      if (text.length <= limit && text.split('\n').length <= 2) return full
      const preview = Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, limit).join('')
      return h('details', { className: 'ac-long' },
        h('summary', null,
          h('span', null, preview, '… ', h('em', null, t('fold.more'))),
          h('span', null, t('fold.less')),
        ),
        full,
      )
    }

    // Keep the full ledger accessible without rebuilding every row on each background poll.
    function LedgerLog({ title, count, time, rows }) {
      const [open, setOpen] = React.useState(false)
      return h('details', { className: 'ac-log', onToggle: event => setOpen(event.currentTarget.open) },
        h('summary', null, title, h('span', { className: 'ac-count' }, count),
          time && h('small', null, formatDateTime(time))),
        open && h('ul', { className: 'ac-list' }, rows()),
      )
    }

    function ActivityCard({ history, t }) {
      return h('section', { className: 'ac-card' }, history.length === 0
        ? h('div', { className: 'ac-empty' }, t('section.history'), ' · ', t('history.empty'))
        : h(LedgerLog, {
          title: t('section.history'), count: history.length, time: history[history.length - 1].at,
          rows: () => {
            const seen = new Map()
            return history.slice().reverse().map(item => {
              const ordinal = seen.get(item.at) || 0
              seen.set(item.at, ordinal + 1)
              return h('li', { key: `${item.at}-${ordinal}`, className: 'ac-history-row' },
                h('time', { className: 'ac-history-time', dateTime: item.at, title: item.at }, formatDateTime(item.at)),
                h('span', { className: 'ac-history-kind' }, t(`kind.${item.kind}`) || item.kind),
                h('div', { className: 'ac-history-text' }, h(LedgerText, { value: item.text, t })),
              )
            })
          },
        }))
    }

    const clientVersion='1.52.1'
    function iterationStatus(item) {
      if (item.verdict !== 'validated' && item.verdict !== 'refuted') return 'running'
      return typeof item.evidence === 'string' && item.evidence.trim() && !/^(无|未知|待补|待核实|待验证|暂无|—|-|n\/a)$/i.test(item.evidence.trim()) ? item.verdict : 'noEvidence'
    }

    function IterationRow({ item, t }) {
      const status = iterationStatus(item)
      const at = item.updatedAt || item.closedAt || item.createdAt
      return h('li', { className: 'ac-row' },
        h('div', { className: 'ac-row-title' },
          h(LedgerText, { value: item.title || item.id, t }),
          h('span', { className: `ac-pill ${status === 'noEvidence' ? 'blocked' : ''}` },
            status === 'noEvidence' && `${t(`efficiency.${item.verdict}`)} · `, t(`efficiency.${status}`)),
          item.reusable && h('span', { className: 'ac-pill' }, t('efficiency.reusable')),
        ),
        h('div', { className: 'ac-row-sub' }, item.id, at && ` · ${formatDateTime(at)}`),
        ['hypothesis', 'action', 'evidence'].map(field => typeof item[field] === 'string' && item[field].trim() && h('div', { key: field, className: 'ac-row-sub' },
          h(LedgerText, { t, value: `${t(`efficiency.${field}`)} · ${item[field]}` }),
        )),
      )
    }

    function Lab({d,t}) {
      const en=t('section.efficiency')==='Efficiency Lab', l=(zh,eng)=>en?eng:zh
      if (!d) return h('p',{className:'ac-warn'},l('请重载插件服务以启用运营效率与基建诊断。','Reload the plugin host to enable diagnostics.'))
      const unknown=l('待测','No data')
      const names={routing:'Model & token routing',harness:'Computer & Harness',assets:'Company data',outcomes:'Business feedback',im:'IM integration'}
      const card=(label,value,note,extra)=>h('div',{className:'ac-eff-factor'},h('div',null,h('span',null,label),h('b',null,value)),h('small',null,note),extra)
      const labels=['model','tools','data','feedback'].map(k=>t('efficiency.'+k))
      const low=d.values.includes(null)?null:Math.min(...d.values)
      return h('div',null,
        h('div',{className:'ac-lab'},
          card(l('Agent 公司实际能力','Agent capability'),d.score??t('efficiency.unrated'),[...d.values,d.count].map(v=>v??'—').join(' × ')+l(' · 原始指数，非百分制',' · Raw index, not %'),
            h('div',{className:'ac-eff-explain'},
              h('div',null,labels.join(' × '),' × ',t('efficiency.iterations')),
              h('div',null,l('前四项为 0–5 自评；证实、证伪均须留证，次数不封顶。','First four are 0–5 self-ratings; documented positive and negative results both count, uncapped.')),
              low!==null && h('div',null,h('strong',null,l('最低项：','Lowest: '),labels.filter((_,i)=>d.values[i]===low).join(' / '))))),
          card(l('AI 基建完善度','AI infrastructure'),!d.assessed?unknown:(d.assessed<5?'≥ ':'')+d.points+'/100',l(`有据 ${d.assessed}/5 项${d.assessed<5?' · 仅列可证下限，未知不判零':''}`,`Coverage ${d.assessed}/5 · evidence floor`),
            h('div',{className:'ac-eff-explain'},
              h('div',null,l('AI 基建是以 Agent 为核心构建的公司神经网络：在已授权边界内让信息自由流动，让 Agent 能进入公司的每一个角落，看见事实、使用工具并带回结果。','AI infrastructure is a company-wide neural network built around Agents: within granted permissions, information flows freely so Agents can reach every corner, see the facts, use tools and bring results back.')),
              h('div',null,h('strong',null,l('它是智能公司自主运转的关键基础。','It is the essential foundation for a self-running AI company.')))))),
        h('div',{className:'ac-lab-title'},l('基建明细 · 展开查看等级、证据与下一步','Infrastructure · expand for levels and evidence')),
        d.infra.map(r=>h('details',{className:'ac-lab-row',key:r.track},h('summary',null,h('b',null,l(r.name,names[r.track])),' ',r.level===null?unknown:`L${r.level}/5`,' · ',r.next),
          h('small',null,r.reason,' · ',l('建议顺序','Priority'),' ',r.priority?d.ranked.indexOf(r.track)+1:'—'),
          r.audit && h('small',null,r.stale?l('已过期 · ','Expired · '):'',formatDateTime(r.audit.at),' · ',r.audit.by,' · L',r.audit.level,' · ',r.audit.metric,' · ',r.audit.evidence),
          r.signal && h('small',null,l('台账 · ','Ledger · '),r.signal),
          h('ol',null,r.checks.map((v,i)=>h('li',{key:i},v))))),
        h('details',{className:'ac-method'},h('summary',null,l('评分与证据缺口规则','Scoring and evidence gaps')),h('p',null,l('每项 20 分，逐级累积，每级 4 分。实测不具备才记 L0。30 天内成员实测优先；未测或过期时，仅凭带来源的委托回传或 IM 受理记录可证明相应 L1。成员用 company_efficiency_update 的 audit 登记结果与依据。','Five equal tracks, 4 points per level. Verified absence is L0. Member audits expire after 30 days. A sourced report or IM receipt alone can only support L1.')),h('p',null,l('只按已证实的证据缺口排序：L0 到未测为 5 档，同缺口按执行链顺序（模型路由 → Harness → 数据 → 反馈 → IM）。未知先取证，不当作实测零分。这是基建完善度线索，不用经营结果或预算作权重，也不代替负责人的投入决定。','Order only by demonstrated evidence gap: 5 levels from L0 to untested; ties follow the execution chain (routing → Harness → data → feedback → IM). Unknown means investigate first, not failure. This is an infrastructure clue, not a budget or business priority.'))))
    }

    function EfficiencyCard({ company, brain, t }) {
      const efficiency = company.efficiency || {}
      const factors = ['model', 'tools', 'data', 'feedback'].map(key => {
        const factor = efficiency.factors?.[key]
        const value = factor?.score
        const score = Number.isFinite(value) && value >= 0 && value <= 5 ? value : null
        return { key, score, name: t(`efficiency.${key}`), note: factor?.note }
      })
      const iterations = Array.isArray(efficiency.iterations) ? efficiency.iterations : []
      const counts = { validated: 0, refuted: 0, running: 0, noEvidence: 0 }
      const counted=new Set()
      for (const item of iterations) {
        const kind=iterationStatus(item)
        if (['validated','refuted'].includes(kind)) { if(counted.has(item.id)) continue; counted.add(item.id) }
        counts[kind]++
      }
      const closed = counts.validated + counts.refuted
      return h('section', { className: 'ac-card ac-eff' },
        h('div', { className: 'ac-eff-head' },
          h('h2', null, t('section.efficiency')),
          h('small',null,t('efficiency.iterations'),' ',closed)),
        h('div', { className: 'ac-row-sub' }, `${t('efficiency.owner')} · ${company.efficiencyPartner?.name || t('meta.efficiencyPartner')}${company.efficiencyPartner?.sessionId ? '' : ` · ${t('meta.noPartner')}`}`),
        h(Lab,{d:brain?.lab,t}),
        h('details',{className:'ac-method'}, h('summary',null,t('efficiency.basis'),' · ',t('efficiency.iterations'),' ',closed),
        h('div', { className: 'ac-eff-factors' }, factors.map(item => h('div', {
          key: item.key, className: 'ac-eff-factor',
        },
          h('div', null, h('span', null, item.name), item.score === null ? h('span', null, t('efficiency.unrated')) : h('b', null, item.score, ' / 5')),
          h('small', null, t(`efficiency.${item.key}.meaning`)),
          item.note && h('div', { className: 'ac-row-sub' }, h(LedgerText, { value: item.note, limit: 36, t })),
        ))),
        h('div', { className: 'ac-eff-result' },
          h('strong', null, t('efficiency.iterations'), ' ', h('b', null, closed), ' ', t('efficiency.times')),
          Object.entries(counts).map(([key, value]) => key === 'noEvidence' && !value ? null
            : h('span', { key }, `${t(`efficiency.${key}`)} ${value}`)),
        ),
        efficiency.note && h('div', { className: 'ac-row-sub' }, h(LedgerText, { t, value: `${t('efficiency.note')} · ${efficiency.note}` })),
        iterations.length > 0 && h(LedgerLog, {
          title: t('efficiency.log'), count: iterations.length,
          rows: () => iterations.slice().sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
            .map(item => h(IterationRow, { key: item.id, item, t })),
        })),
      )
    }

    function CompanyGoal({ entry, t }) {
      const origin = entry.context?.origin?.text?.trim() || entry.company.initialRequest?.trim()
      const stage = entry.company.policy?.goal?.trim()
      const line = (label, value) => {
        const headline = value.split('\n')[0].replace(/\*\*|`/g, '')
        const preview = Array.from(headline).slice(0, 100).join('')
        return h('div', {className:'ac-goal'}, h('b', null, t(label)),
          value.includes('\n') || preview !== headline ? h('details', {className:'ac-long'},
            h('summary', null, h('span', null, preview, ' ', h('em', null, t('fold.more'))), h('span', null, t('fold.less'))),
            h('div', {className:'ac-full-text'}, value)) : h('span', null, headline))
      }
      return h(React.Fragment, null, line('plan.goal', origin || stage || t('map.absent')),
        origin && stage && stage !== origin && line('brain.current', stage))
    }

    function CommissionRow({ item, t, owner }) {
      const status = item.status || 'active'
      const fullTitle = String(item.title || item.id)
      const titleChars = Array.from(fullTitle.replace(/\s+/g, ' ').trim())
      const titleLimit = 42
      const titlePreview = titleChars.length > titleLimit ? `${titleChars.slice(0, titleLimit).join('')}…` : titleChars.join('')
      return h('li', null, h('details', {className:'ac-brief'},
        h('summary', null, h('strong', {title: fullTitle}, titlePreview), h('small', null, owner),
          h('span', {className:`ac-pill ${status}`}, t(`map.${status}`))),
        h('div', {className:'ac-brief-body'},
          titlePreview !== fullTitle && h('div', {className:'ac-full-text'}, fullTitle),
          h('div', null, `${item.id} · ${t('commission.owner')} · ${item.owner || 'partner'}`),
          item.detail && h('div', null, item.detail),
          item.progress && item.progress !== item.detail && h('div', null, t('map.progress'), ' · ', item.progress),
          item.next && status !== 'done' && h('div', null, t('plan.next'), ' · ', item.next),
          item.evidence && h('div', null, t('efficiency.evidence'), ' · ', item.evidence))))
    }

    function CompanyWork({ entry, t, openSession, startPosition, requestEfficiencyAccess }) {
      const { commissions, positions } = entry.company
      const efficiencyAccess = efficiencyAccessGranted(entry.company)
      // Keep the efficiency partner first: the business partner and all business
      // positions stay together as one contiguous group underneath.
      const members = [entry.company.efficiencyPartner && { ...entry.company.efficiencyPartner, id: 'efficiency', name: entry.company.efficiencyPartner.name || t('meta.efficiencyPartner'), responsibility: entry.company.efficiencyPartner.responsibility || t('position.efficiencyPartnerRole') },
        { ...(entry.company.partner || {}), id: 'partner', name: entry.company.partner?.name || t('meta.partner') },
        ...positions].filter(Boolean)
      const names = new Map(positions.map(p => [p.id, p.name]))
      names.set('partner', t('meta.partner'))
      names.set('efficiency', t('meta.efficiencyPartner'))
      const blocked = commissions.filter(c => c.status === 'blocked')
      const active = commissions.filter(c => c.status === 'active')
      const archive = commissions.filter(c => ['done','paused'].includes(c.status))
      const row = item => h(CommissionRow, {key:item.id, item, t, owner:names.get(item.owner || 'partner') || t('map.noOwner')})
      return h('div', {className:'ac-grid'},
        h('section', null,
          h('h3', null, t('section.commissions'), h('span', {className:'ac-count'}, `${t('map.active')} ${active.length}`),
            blocked.length > 0 && h('span', {className:'ac-pill blocked'}, t('plan.blocked'), ' ', blocked.length)),
          !commissions.length && h('div', {className:'ac-empty'}, t('commission.empty')),
          (blocked.length + active.length > 0) && h('ul', {className:'ac-list'}, [...blocked, ...active].map(row)),
          archive.length > 0 && h(LedgerLog, {title:t('map.archived'), count:archive.length, rows:() => archive.map(row)})),
        h('section', null,
          h('h3', null, t('section.positions'), h('span', {className:'ac-count'}, members.length)),
          h('ul', {className:'ac-list'}, members.map(p => {
            const isBusiness = p.id === 'partner'
            const isEfficiency = p.id === 'efficiency'
            const isPartner = isBusiness || isEfficiency
            const available = isEfficiency ? Boolean(p.sessionId || entry.workspaceId) : isBusiness ? Boolean(p.sessionId) : Boolean(p.sessionId || entry.workspaceId)
            const createEfficiency = isEfficiency && !p.sessionId && !efficiencyAccess
            const label = isBusiness ? t('action.openPartner') : isEfficiency ? (p.sessionId ? t('action.openEfficiencyPartner') : t('access.requestCreate')) : t(p.sessionId ? 'action.openPosition' : 'action.spawnPosition')
            const canRebind = !isPartner && Boolean(p.sessionId && entry.workspaceId)
            return h('li', {key:p.id, className:'ac-role-line'},
              h('details', {className:'ac-brief'}, h('summary', null, h('strong', null, p.name), isBusiness && h('small', null, t('meta.partner')), isEfficiency && h('small', {className:'ac-access-tag'+(efficiencyAccess?'':' pending')}, efficiencyAccess ? t('access.grantedShort') : t('access.pendingShort'))),
                h('div', {className:'ac-brief-body'}, h('div', null, p.id), isBusiness ? t('position.partnerRole') : isEfficiency ? (p.responsibility || t('position.efficiencyPartnerRole')) : p.responsibility,
                  isEfficiency && h('div', null, t('access.repoLabel'), '：', h('a', {href:PLUGIN_REPOSITORY_URL,target:'_blank',rel:'noopener noreferrer'}, PLUGIN_REPOSITORY_URL)))),
              available && h('button', {type:'button', className:'ac-doclink',
                onClick:() => createEfficiency ? requestEfficiencyAccess?.(entry) : p.sessionId ? openSession(p.sessionId) : startPosition(entry.workspaceId, p.id, p.name)}, label),
              canRebind && h('button', {type:'button', className:'ac-doclink ac-rebind', title:t('action.rebindHint'),
                onClick:() => {
                  if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('action.rebindConfirm'))) return
                  startPosition(entry.workspaceId, p.id, p.name, true)
                }}, t('action.rebindPosition')))
          }))))
    }

    function AskItem({ ask, t, busy, paused, onAnswer, openSession, sessionId }) {
      const [value, setValue] = React.useState('')
      const [images, setImages] = React.useState([])
      const [imageError, setImageError] = React.useState('')
      const imageInput = React.useRef(null)
      // Also handle the previous Host's one-element, full-width pipe cache.
      const items = Array.isArray(ask.optionList) ? ask.optionList : [ask.options]
      const options = [...new Set(items.flatMap(v => String(v || '').split(/[\r\n|｜│┃¦]+/)).map(v => v.trim()).filter(v => v && !/_{2,}$/.test(v)))]
      const hint = t(paused ? 'ask.recordOnly' : 'ask.instant')
      const addImages = async incoming => {
        const files = Array.from(incoming || [])
        if (!files.length) return
        let total = images.reduce((sum, image) => sum + image.bytes, 0)
        const added = []
        let problem = ''
        for (const file of files) {
          if (images.length + added.length >= FEEDBACK_IMAGE_LIMIT) { problem = `最多添加 ${FEEDBACK_IMAGE_LIMIT} 张图片`; break }
          if (!FEEDBACK_IMAGE_TYPES.has(file.type)) { problem = '仅支持 PNG、JPEG、WebP 或 GIF 图片'; continue }
          if (file.size > FEEDBACK_IMAGE_BYTES) { problem = '单张图片不能超过 10 MB'; continue }
          if (total + file.size > FEEDBACK_IMAGES_BYTES) { problem = '图片合计不能超过 24 MB'; break }
          try {
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader()
              reader.onerror = () => reject(new Error('read'))
              reader.onload = () => resolve(String(reader.result || ''))
              reader.readAsDataURL(file)
            })
            const match = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl)
            const mediaType = match?.[1] || file.type
            const data = match?.[2] || ''
            if (!FEEDBACK_IMAGE_TYPES.has(mediaType) || !data) { problem = '图片读取结果无效，请重新粘贴'; continue }
            added.push({
              id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
              name: (file.name || `粘贴图片-${images.length + added.length + 1}.${FEEDBACK_IMAGE_EXT[mediaType]}`).slice(0, 120),
              mediaType, bytes: file.size, data,
            })
            total += file.size
          } catch { problem = '图片读取失败，请重试' }
        }
        if (added.length) setImages(list => [...list, ...added])
        setImageError(problem)
      }
      const pasteImages = event => {
        const items = Array.from(event.clipboardData?.items || [])
        let files = items.filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter(Boolean)
        if (!files.length) files = Array.from(event.clipboardData?.files || []).filter(file => String(file.type).startsWith('image/'))
        if (!files.length) return
        event.preventDefault()
        void addImages(files)
      }
      const pickImages = event => {
        const files = Array.from(event.target.files || [])
        event.target.value = ''
        void addImages(files)
      }
      const removeImage = id => {
        setImages(list => list.filter(image => image.id !== id))
        setImageError('')
      }
      const submit = (answer, option, event) => {
        if (busy || (!answer.trim() && !images.length)) return
        onAnswer(ask, answer.trim(), option, event, images.map(({ name, mediaType, data }) => ({ name, mediaType, data })))
      }
      const canOpenSession = Boolean(sessionId && typeof openSession === 'function')
      const openSessionButton = h('button', {
        type: 'button', className: 'ac-btn ac-ask-open', disabled: !canOpenSession,
        title: canOpenSession ? t('ask.openSession') : t('ask.noSession'),
        'aria-label': canOpenSession ? `${t('ask.openSession')}：${ask.question}` : t('ask.noSession'),
        onClick: canOpenSession ? () => { void openSession(sessionId) } : undefined,
      }, t('ask.openSession'))
      return h('li', { className: 'ac-row ac-ask', id:`ac-review-${ask.id}`, tabIndex:-1 },
        h('div', { className: 'ac-ask-head' },
          h('div', { className: 'ac-ask-head-main' },
            ask.ownerAction && h('div',{className:'ac-row-sub'},t('ask.manual'),' · ',t(ask.repliedAt ? 'ask.replied' : ask.reminder === 'sent' ? 'ask.sentDM' : ask.reminder === 'unconfirmed' ? 'ask.noDM' : ask.reminder === 'sending' ? 'ask.sendingDM' : paused ? 'ask.paused' : ask.reminderEnabled ? 'ask.wait' : 'ask.off')),
            h('div', { className: 'ac-row-title' }, ask.question)),
          openSessionButton),
        h('div', { className: 'ac-row-sub' }, [ask.id, ask.commissionId, ask.scope].filter(Boolean).join(' · ')),
        ask.recommendation ? h('div', { className: 'ac-row-sub' }, `${t('ask.recommend')}：${ask.recommendation}`) : null,
        ask.notes ? h('div', { className: 'ac-row-sub' }, `${t('ask.notes')}：${ask.notes}`) : null,
        options.length > 0 && h('div', { className: 'ac-row-sub' }, hint),
        options.length > 0 && h('div', { className: 'ac-ask-options', role: 'group', 'aria-label': hint },
          options.map(option => h('button', {
            key: option, type: 'button', disabled: !!busy,
            className: 'ac-btn' + (busy === option ? ' primary' : ''), onClick: e => submit(option, true, e),
          }, option, busy === option && ` · ${t('ask.sending')}`)),
        ),
        h('div', { className: 'ac-ask-reply' },
          h('input', {
            className: 'ac-input', type: 'text', value,
            placeholder: t('ask.placeholder'), 'aria-label': ask.question, disabled: !!busy,
            onChange: event => setValue(event.target.value),
            onPaste: pasteImages,
          }),
          h('button', {
            type: 'button', className: 'ac-btn', disabled: !!busy,
            onClick: () => imageInput.current?.click(),
          }, t('ask.addImages')),
          h('input', {
            ref: imageInput, type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif', multiple: true,
            style: { display: 'none' }, onChange: pickImages,
          }),
          h('button', {
            type: 'button', className: 'ac-btn primary',
            disabled: !!busy || (!value.trim() && !images.length),
            onClick: e => submit(value, false, e),
          }, busy === true ? t('ask.sending') : t('ask.send')),
        ),
        h('div', { className: 'ac-row-sub' }, t('ask.imageHelp')),
        images.length > 0 && h('div', { className: 'ac-feedback-attachments', role: 'group', 'aria-label': t('ask.imageDrafts') },
          images.map(image => h('div', { key: image.id, className: 'ac-feedback-attachment' },
            h('img', { src: `data:${image.mediaType};base64,${image.data}`, alt: image.name }),
            h('span', null, image.name),
            h('button', {
              type: 'button', disabled: !!busy, onClick: () => removeImage(image.id),
              'aria-label': `${t('ask.removeImage')} ${image.name}`,
            }, '×')))),
        imageError && h('div', { role: 'alert', className: 'ac-row-sub', style: { color: 'var(--dsw-alias-state-error-primary)' } }, imageError),
      )
    }

    function ToolApprovalItem({ approval, t, busy, onDecision, openSession }) {
      const sessionId = approval.sessionId || ''
      const canOpenSession = typeof openSession === 'function' && Boolean(sessionId)
      const from = approval.companyName
        ? [approval.companyName, approval.memberName].filter(Boolean).join(' · ')
        : t('toolApproval.otherSession')
      return h('li', { className: 'ac-row ac-ask ac-tool-approval', id: `ac-tool-approval-${approval.id}` },
        h('div', { className: 'ac-ask-head' },
          h('div', { className: 'ac-ask-head-main' },
            h('div', { className: 'ac-row-sub' }, t('toolApproval.kind')),
            h('div', { className: 'ac-row-title' }, t('toolApproval.question').replace('{tool}', approval.toolName)),
            h('div', { className: 'ac-row-sub' }, `${t('toolApproval.from')}：${from}`)),
          h('button', { type: 'button', className: 'ac-btn ac-ask-open', disabled: !canOpenSession,
            title: canOpenSession ? t('ask.openSession') : t('ask.noSession'),
            onClick: canOpenSession ? () => { void openSession(sessionId) } : undefined }, t('ask.openSession'))),
        approval.reason && h('div', { className: 'ac-row-sub ac-tool-reason' }, approval.reason),
        h('div', { className: 'ac-im-actions', style: { marginTop: '10px' } },
          h('button', { type: 'button', className: 'ac-btn primary', disabled: !!busy,
            onClick: () => { void onDecision(approval, 'allowed-once') } },
            busy === 'allowed-once' ? t('toolApproval.allowing') : t('toolApproval.allowOnce')),
          h('button', { type: 'button', className: 'ac-btn', disabled: !!busy,
            onClick: () => { void onDecision(approval, 'rejected') } },
            busy === 'rejected' ? t('toolApproval.rejecting') : t('toolApproval.reject'))),
        h('div', { className: 'ac-row-sub' }, t('toolApproval.onceHint')))
    }

    // All edges and buttons share one coordinate system. A null camera tracks
    // the whole diagram across resizes and live ledger refreshes.
    function GraphView({ t, width, height, nodes, paths, title, dependencies }) {
      const viewport = React.useRef(null)
      const [size, resize] = React.useState({ w: 920, h: 500 })
      const [camera, move] = React.useState(null)
      const gesture = React.useRef({ points: new Map(), moved: false })
      const fit = Math.min(size.w / width, size.h / height, 1.15)
      const centered = z => ({ z, x: (size.w - width*z)/2, y: (size.h - height*z)/2 })
      const view = camera || centered(fit)
      const limit = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
      const pan = (dx, dy, ratio = 1, cx = size.w/2, cy = size.h/2) => move(old => {
        const v = old || centered(fit)
        const z = limit(v.z*ratio, Math.min(fit, .25), 3)
        return { z, x: limit(cx + dx + (v.x-cx)*z/v.z, 40-width*z, size.w-40), y: limit(cy + dy + (v.y-cy)*z/v.z, 40-height*z, size.h-40) }
      })
      React.useLayoutEffect(() => {
        const el = viewport.current
        const update = () => { if (el.clientWidth && el.clientHeight) resize({ w: el.clientWidth, h: el.clientHeight }) }
        update()
        const observer = new ResizeObserver(update)
        observer.observe(el)
        return () => observer.disconnect()
      }, [])
      React.useEffect(() => { move(null) }, [width, height, size.w, size.h])
      React.useEffect(() => {
        const el = viewport.current
        const wheel = e => {
          if (!e.ctrlKey && !e.metaKey) return
          e.preventDefault()
          const rect = el.getBoundingClientRect()
          pan(0, 0, Math.exp(-limit(e.deltaY,-100,100)*.005), e.clientX-rect.left, e.clientY-rect.top)
        }
        el.addEventListener('wheel', wheel, { passive: false })
        return () => el.removeEventListener('wheel', wheel)
      }, [size, width, height])
      const state = gesture.current
      const pointer = e => {
        const rect = e.currentTarget.getBoundingClientRect()
        return { x:e.clientX-rect.left, y:e.clientY-rect.top }
      }
      const start = e => {
        if (e.button !== 0) return
        if (!state.points.size) state.moved = false
        else state.moved = true
        state.points.set(e.pointerId, pointer(e))
        // Capture on the button itself, not its parent, so a tap remains a click.
        const target = e.target.closest('button') || e.currentTarget
        target.setPointerCapture(e.pointerId)
      }
      const drag = e => {
        const a = state.points.get(e.pointerId)
        if (!a) return
        const b = pointer(e), dx = b.x-a.x, dy = b.y-a.y
        if (!state.moved && Math.hypot(dx,dy) < 4) return
        state.moved = true
        const other = [...state.points.values()].find(p => p !== a)
        if (other) {
          const distance = p => Math.max(1, Math.hypot(p.x-other.x,p.y-other.y))
          pan(dx/2,dy/2,distance(b)/distance(a),(a.x+other.x)/2,(a.y+other.y)/2)
        } else pan(dx,dy)
        state.points.set(e.pointerId, b)
      }
      const end = e => state.points.delete(e.pointerId)
      const keys = { ArrowLeft: () => pan(50,0), ArrowRight: () => pan(-50,0), ArrowUp: () => pan(0,50), ArrowDown: () => pan(0,-50),
        '+': () => pan(0,0,1.25), '=': () => pan(0,0,1.25), '-': () => pan(0,0,.8), '0': () => move(null) }
      const tool = (name, label, action) => h('button', { type:'button', className:'ac-btn', title:t(name), 'aria-label':t(name), onClick:action }, label)
      const locate = node => {
        const box = node.box
        move({ z:1, x:size.w/2 - box.left - box.width/2, y:node.id === 'origin' ? 0 : size.h/2 - box.top - box.height/2 })
      }
      return h(React.Fragment, null,
        h('div', { className:'ac-graph-head' }, title,
          h('div', { className:'ac-graph-tools' }, tool('map.minus','−',keys['-']), h('output', null, `${Math.round(view.z*100)}%`), tool('map.plus','+',keys['+']),
            tool('map.reset','100%',() => locate(nodes.find(n => n.selected) || nodes[0])), tool('map.fit', t('map.fit'), keys['0']),
            tool('map.locate', t('map.locate'), () => { locate(nodes[0]); nodes[0].click() }))),
        h('div', { ref:viewport, className:'ac-viewport', tabIndex:0, role:'region', 'aria-label':t('map.canvas'),
          style: { height:`clamp(280px, ${height/width*100}cqw, ${Math.min(580,height+16)}px)` },
          onPointerDown:start, onPointerMove:drag, onPointerUp:end, onPointerCancel:end, onLostPointerCapture:end,
          onClickCapture:e => { if (state.moved && e.detail) { e.stopPropagation(); e.preventDefault() } },
          onKeyDown:e => { if (!e.ctrlKey && !e.metaKey && !e.altKey && Object.hasOwn(keys,e.key)) { e.preventDefault(); keys[e.key]() } },
        }, h('div', { className:'ac-world', style:{ width, height, transform:`translate(${view.x}px,${view.y}px) scale(${view.z})` } },
          h('svg', { width, height, 'aria-hidden':true }, paths),
          nodes.map(n => h('button', { type:'button', key:n.id, className:`ac-node ${n.kind}`, title:n.title, 'aria-pressed':n.selected,
            onClick:n.click, style:n.box, onFocus:e => {
              if (!e.currentTarget.matches(':focus-visible')) return
              const { left, top, width:w, height:h } = n.box
              const x = left*view.z + view.x, y = top*view.z + view.y
              if (x < 0 || y < 0 || x+w*view.z > size.w || y+h*view.z > size.h) pan(size.w/2-x-w*view.z/2, size.h/2-y-h*view.z/2)
            } }, n.meta && h('small', null, n.meta), h('span', null, n.title))))),
        h('div', { className:'ac-legend' }, h('span', null, h('i'),t('map.line')), h('span', null,h('i',{className:'info'}),t('map.flow')),
          dependencies && h('span', null, h('i',{className:'dep'}),t('map.dep')),h('span', null,t('map.hint'))))
    }

    const restoreHelp = t => h('div', { className:'ac-full-text' },t('handoff.path'),h('br'),h('code',null,'company_setup({"source":"/path/Company.company.json","name":"NewCompany"})'))

    function ResourceLibrary({ lib, t, scope }) {
      const [search, setSearch] = React.useState('')
      const [category, setCategory] = React.useState('')
      const [status, setStatus] = React.useState('')
      const warningSignature = lib ? `skipped:${(lib.skipped || []).join(',')}` : ''
      const [dismissedKey, dismiss] = React.useState(() => {
        try {
          const storageKey = `agent-company:resource-warning:${scope || ''}`
          return typeof localStorage !== 'undefined' && localStorage.getItem(storageKey) === warningSignature ? warningSignature : ''
        } catch { return '' }
      })
      const grid = React.useRef(null)
      React.useEffect(() => {
        if (category && !lib?.rows.some(r => r.category === category)) setCategory('')
        if (status && !lib?.rows.some(r => r.status === status)) setStatus('')
      }, [lib,category,status])
      React.useEffect(() => { if (grid.current) grid.current.scrollTop = 0 }, [search,category,status])
      if (!lib) return null
      const { rows, skipped, error } = lib
      const dismissed = dismissedKey === warningSignature
      const dismissWarning = () => {
        const key = warningSignature
        dismiss(key)
        try { localStorage.setItem(`agent-company:resource-warning:${scope || ''}`, key) } catch { /* optional browser storage */ }
      }
      const options = prop => [...new Set(rows.map(r => r[prop]))]
      const query = search.toLowerCase().trim()
      const matches = rows.filter(r => (!category || category === r.category) && (!status || status === r.status) &&
        (!query || Object.values(r).join(' ').toLowerCase().includes(query)))
      const filter = (prop,value,change,label) => h('select', { className:'ac-input', value, 'aria-label':label, onChange:e => change(e.target.value) },
        h('option',{ value:'' },label), options(prop).map(x => h('option',{ key:x,value:x },x)))
      return h('div', null,
        h('div', {className:'ac-refs'},
          skipped.length > 0 && !dismissed && h('span',{className:'ac-count'},`${t('lib.omitted')} ${skipped.length}`),
          error ? ` · ${t(`lib.${error}`)}` : options('status').map(x => h('span',{key:x,className:'ac-count'},`${x} ${rows.filter(r => r.status === x).length}`))),
        h('div',{className:'ac-row-sub'},t('lib.hint')),
        (error === 'missing' || error === 'format') && h('pre',{className:'ac-full-text'},'| 分类 | 资源 | 用途 | 入口或依据 | 责任岗 | 状态 | 限制或下一步 | 核对日期 |\n|---|---|---|---|---|---|---|---|\n| 示例 | 资料库 | 查资料 | docs/ | 合伙人 | 待核实 | 确认权限 | 2026-01-01 |'),
        skipped.length > 0 && !dismissed && h('div',{role:'status',className:'ac-warn ac-resource-warning'},
          h('span',null,t('lib.skipped'),skipped.join(', ')),
          h('button',{type:'button',onClick:dismissWarning,'aria-label':t('lib.dismiss'),title:t('lib.dismiss')},'×')),
        !error && !rows.length && h('div',{role:'status'},t('lib.empty')),
        rows.length > 0 && h('div',{className:'ac-brain'},
          h('input',{className:'ac-input',type:'search',value:search,'aria-label':t('lib.search'),placeholder:t('lib.search'),onChange:e => setSearch(e.target.value)}),
          filter('category',category,setCategory,t('lib.all')),filter('status',status,setStatus,t('lib.status')),
          h('span',{role:'status'},matches.length ? `${matches.length}/${rows.length}` : t('lib.none')),
          (category || status || search) && h('button',{className:'ac-doclink',type:'button',onClick:()=>{setSearch('');setCategory('');setStatus('')}},t('lib.clear'))),
        matches.length > 0 && h('div',{ref:grid,className:'ac-resource-grid',tabIndex:0,role:'region','aria-label':t('lib.title')},matches.map(r =>
          h('article',{key:`${r.category}|${r.name}`}, h('header',null,h('b',null,r.name),h('span',{className:'ac-count'},r.status)),
            h('div',null,r.purpose),h('div',{className:'ac-row-sub'},`${t('lib.entry')} · ${r.entry}`),
            h('div',{className:'ac-row-sub'},`${t('lib.next')} · ${r.next}`),h('div',{className:'ac-row-sub'},`${r.category} · ${r.owner} · ${t('lib.checked')} ${r.date}`)))))
    }

    function ImBoard({ directory, t }) {
      const modes = { bot: t('im.mode.bot'), user_branded: t('im.mode.user_branded'), observe_only: t('im.mode.observe_only') }
      const cards = [
        { id: 'contacts', label: t('im.contacts'), count: directory.contacts.length, preview: directory.contacts.map(item => item.name).join('、') },
        { id: 'channels', label: t('im.workgroups'), count: directory.channels.length, preview: directory.channels.slice(0, 1).map(item => item.name).join('、') },
        { id: 'wikis', label: t('im.wikis'), count: directory.wikis.length, preview: directory.wikis.map(item => item.name).join('、') },
        { id: 'mailboxes', label: t('im.mailboxes'), count: directory.mailboxes.length, preview: directory.mailboxes.slice(0, 1).map(item => item.address).join('、') },
      ].filter(item => item.count > 0)
      const [selected, setSelected] = React.useState(cards[0]?.id || '')
      const active = cards.find(item => item.id === selected) || cards[0]
      if (!active) return h('div', { className: 'ac-row-sub' }, t('im.directoryEmpty'))
      let body = null
      if (active.id === 'contacts') body = h(React.Fragment, null,
        h('ul', { className: 'ac-im-info-list' }, directory.contacts.map(item => h('li', { key: item.name },
          h('div', { className: 'ac-im-info-line' }, h('strong', null, item.name), item.role && h('span', { className: 'ac-im-info-tag' }, item.role)),
          item.work && h('div', { className: 'ac-row-sub' }, `${t('im.work')}：${item.work}`)))),
        directory.assistantNote && h('p', { className: 'ac-im-info-note' }, h('strong', null, t('im.assistant')), ' · ', directory.assistantNote))
      else if (active.id === 'channels') body = h(React.Fragment, null,
        directory.liveNote && h('p', { className: 'ac-im-info-note' }, directory.liveNote),
        h('ul', { className: 'ac-im-info-list' }, directory.channels.map(item => h('li', { key: item.chatId || item.name },
          h('div', { className: 'ac-im-info-line' }, h('strong', null, item.name), item.mode && h('span', { className: 'ac-im-info-tag' }, modes[item.mode] || item.mode)),
          item.work && h('div', { className: 'ac-row-sub' }, item.work)))))
      else if (active.id === 'wikis') body = h('ul', { className: 'ac-im-info-list' }, directory.wikis.map(item => h('li', { key: item.name },
        h('strong', null, item.name), item.description && h('span', { className: 'ac-im-info-tag' }, ` · ${item.description}`),
        item.pages.length > 0 && h('div', { className: 'ac-row-sub' }, `${t('im.wikiPages')} · ${item.pages.join('、')}`))))
      else if (active.id === 'mailboxes') body = h('ul', { className: 'ac-im-info-list' }, directory.mailboxes.map(item => h('li', { key: item.address },
        h('div', { className: 'ac-im-info-line' }, h('strong', null, item.address), (item.kind || item.access) && h('span', { className: 'ac-im-info-tag' }, [item.kind, item.access].filter(Boolean).join(' · '))),
        item.work && h('div', { className: 'ac-row-sub' }, item.work))))
      return h(React.Fragment, null,
        h('div', { className: 'ac-im-board', role: 'group', 'aria-label': t('im.directory') },
          h('div', { className: 'ac-im-board-origin' }, h('strong', null, t('im.title')), h('small', null, `${t('im.boardMeta')} · ${t('im.boardHint')}`)),
          h('div', { className: 'ac-im-board-spokes' }, cards.map(item => h('button', {
            key: item.id, type: 'button', className: 'ac-im-spoke', 'aria-pressed': active.id === item.id,
            onClick: () => setSelected(item.id),
          }, h('span', { className: 'ac-im-spoke-label' }, item.label, h('b', null, String(item.count))), item.preview && h('small', null, item.preview))))),
        h('div', { className: 'ac-im-board-detail', role: 'region', 'aria-label': active.label },
          h('h4', null, active.label, h('span', { className: 'ac-count' }, String(active.count))), body))
    }

    function FeishuPanel({ t, company }) {
      const [info, setInfo] = React.useState(null)
      const [error, setError] = React.useState('')
      const [busy, setBusy] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [bindings, setBindings] = React.useState(null)
      const [bindError, setBindError] = React.useState('')
      const [bindingBusy, setBindingBusy] = React.useState('')
      const [newBotLabel, setNewBotLabel] = React.useState(company?.name || '')
      const [awaitingLogin, setAwaitingLogin] = React.useState(false)
      const seenLoginOperation = React.useRef(false)
      const load = React.useCallback(() => {
        setError('')
        const statusUrl = `company/im-status${company?.dir ? `?dir=${encodeURIComponent(company.dir)}` : ''}`
        return fetch(statusUrl, { headers: { accept: 'application/json' } }).then(async response => {
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload?.error || `HTTP ${response.status}`)
          setInfo(payload)
        }).catch(e => setError(String(e?.message || e)))
      }, [company?.dir])
      const loadBindings = React.useCallback((check = false) => {
        setBindError('')
        const query = `dir=${encodeURIComponent(company?.dir || '')}${check ? '&check=1' : ''}`
        return fetch(`company/feishu-bindings?${query}`, { headers: { accept: 'application/json' } }).then(async response => {
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload?.error || `HTTP ${response.status}`)
          setBindings(payload)
          return payload
        }).catch(e => { setBindError(String(e?.message || e)); return null })
      }, [company?.dir])
      React.useEffect(() => { void load(); void loadBindings(false) }, [load, loadBindings])
      React.useEffect(() => { setNewBotLabel(company?.name || '') }, [company?.name])
      const provisioning = bindings?.provision?.running === true
      React.useEffect(() => {
        if (!provisioning) return
        const timer = setInterval(() => { void loadBindings(false) }, 1500)
        return () => clearInterval(timer)
      }, [provisioning, loadBindings])
      React.useEffect(() => {
        if (!awaitingLogin) return
        let stopped = false
        const check = async () => {
          const payload = await loadBindings(false)
          if (stopped || !payload) return
          if (payload.connector?.operation) seenLoginOperation.current = true
          if (payload.account?.userReady || payload.connector?.failure
            || (payload.connector?.result && !payload.connector?.operation)
            || (seenLoginOperation.current && !payload.connector?.operation)) {
            seenLoginOperation.current = false
            setAwaitingLogin(false)
          }
        }
        const timer = setInterval(() => { void check() }, 1500)
        void check()
        return () => { stopped = true; clearInterval(timer) }
      }, [awaitingLogin, loadBindings])
      const actBinding = async payload => {
        setBindingBusy(payload.action); setBindError(''); setNotice('')
        try {
          const response = await fetch('company/action', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ ...payload, dir: company?.dir }) })
          const result = await response.json().catch(() => null)
          if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`)
          const next = result.binding || result
          if (next?.account || next?.capabilities) setBindings(next)
          if (payload.action === 'feishu_account_login') {
            if (result.pending) setAwaitingLogin(true)
            else setAwaitingLogin(false)
            setNotice(t(result.alreadyReady ? 'im.loginReady' : 'im.loginStarted'))
          }
          else if (payload.action === 'feishu_account_login_cancel') { seenLoginOperation.current = false; setAwaitingLogin(false); setNotice(t('im.loginCancelled')) }
          else if (payload.action === 'feishu_bot_provision_start') setNotice(t('im.provision.started'))
          else if (payload.action === 'feishu_bot_provision_cancel') setNotice(t('im.provision.cancelled'))
          else if (payload.action === 'feishu_bot_audience') setNotice(t(payload.mode === 'everyone' ? 'im.audience.updatedEveryone' : 'im.audience.updatedOwner'))
          else if (payload.action === 'feishu_bot_delete') { setNewBotLabel(company?.name || ''); setNotice(t('im.bot.removed')) }
          else setNotice(t('im.bindDone'))
        } catch (e) { setBindError(String(e?.message || e)) } finally { setBindingBusy('') }
      }
      const mark = on => on ? `✓ ${t('im.ready')}` : `— ${t('im.not')}`
      const b = bindings || {}
      const account = b.account || {}
      const boundBot = b.bot || {}
      const routeEnabled = b.route?.enabled === true
      const botRunning = boundBot.state?.kind === 'running'
      const access = b.access && typeof b.access === 'object' ? b.access : null
      const audience = access?.audience || null
      const roles = Array.isArray(b.roles) ? b.roles : []
      const runningRoles = roles.filter(role => role.bound && role.state?.kind === 'running')
      const readyRoles = runningRoles.filter(role => role.sessionId)
      const boundRoles = roles.filter(role => role.bound)
      const everyoneReady = runningRoles.length > 0 && runningRoles.every(role => role.access?.audience === 'everyone')
      const imUnavailable = Boolean(bindings) && b.capabilities?.imBundle === false
      const routeBlocked = !company?.partner?.sessionId || company?.paused || company?.needsHandoff || company?.autoContinue === false || !readyRoles.length || runningRoles.length !== boundRoles.length || boundRoles.some(role => role.access?.writable === false)
      const provision = b.provision || null
      const flowSteps = bindings ? [
        {
          key: 'account', title: t('im.flow.account'), done: Boolean(account.userReady && account.bound),
          detail: account.bound && account.userReady ? t('im.flow.accountDone').replace('{count}', String(account.sharedBy || 0))
            : account.userReady ? t('im.flow.accountReady') : t('im.flow.accountWait'),
        },
        {
          key: 'bot', title: t('im.flow.bot'), done: Boolean(roles.length && runningRoles.length === roles.length),
          detail: imUnavailable ? t('im.flow.botUnavailable')
            : provision?.running ? t('im.block.provisioning')
              : roles.length && runningRoles.length === roles.length ? t('im.flow.botDone')
                : roles.length ? t('im.flow.botProgress').replace('{ready}', String(runningRoles.length)).replace('{total}', String(roles.length)) : t('im.flow.botNeed'),
        },
        {
          key: 'group', title: t('im.flow.group'), done: everyoneReady,
          detail: !readyRoles.length ? t('im.flow.groupWait')
            : everyoneReady ? t('im.flow.groupDone') : audience === 'custom' ? t('im.flow.groupCustom') : t('im.flow.groupOwner'),
        },
        {
          key: 'route', title: t('im.flow.route'), done: Boolean(routeEnabled && readyRoles.length > 0),
          detail: routeEnabled && readyRoles.length ? t('im.flow.routeDone') : routeBlocked ? t('im.flow.routeWait') : t('im.flow.routeReady'),
        },
      ] : []
      const nextFlow = flowSteps.find(step => !step.done) || null
      const toggleOfficialRoute = async () => {
        const action = routeEnabled ? 'feishu_disable' : 'feishu_enable'
        setBusy(action); setError(''); setNotice('')
        try {
          const response = await fetch('company/action', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ action, dir: company?.dir }) })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload?.ok) throw new Error(payload?.error || `HTTP ${response.status}`)
          if (payload.binding) setBindings(payload.binding)
          setInfo(previous => previous ? { ...previous, runtime: payload.runtime ?? previous.runtime } : previous)
          setNotice(t(action === 'feishu_disable' ? 'im.routeJustDisabled' : 'im.routeOn'))
        } catch (e) { setError(String(e?.message || e)) } finally { setBusy('') }
      }
      const botStateLabel = kind => t(`im.botState.${['stopped', 'unavailable', 'conflict', 'starting', 'running', 'failed', 'missing', 'unknown'].includes(kind) ? kind : 'unknown'}`)
      const accountLine = account.bound
        ? `${account.userName || account.accountRef || t('im.user')} · ${account.userReady ? mark(true) : t('im.bind.needLogin')} · ${t('im.bind.sharedBy').replace('{count}', String(account.sharedBy || 0))}`
        : account.canBind ? `${account.userName || t('im.authorized')} · ${t('im.bind.hostReady')}` : (account.error ? `${t('im.bind.needLogin')}（${account.error}）` : t('im.bind.needLogin'))
      const botLine = boundBot.bound
        ? (boundBot.state?.kind === 'missing'
          ? t('im.bind.botMissing')
          : `${boundBot.label || boundBot.botId || t('im.bot')}${boundBot.appDisplay ? ` · ${boundBot.appDisplay}` : ''} · ${botStateLabel(boundBot.state?.kind)}`)
        : (b.capabilities && b.capabilities.imBundle === false ? t('im.bind.imUnavailable') : t('im.bind.botNone'))
      const botCheckLine = !boundBot.bound ? t('im.bind.botHint')
        : boundBot.check?.kind === 'ready' ? `✓ ${t('im.bind.checkReady')}`
          : boundBot.check?.kind === 'incomplete'
            ? `${t('im.bind.checkIncomplete').replace('{count}', String((boundBot.check.issues || []).length))}${boundBot.check.issues?.length ? `: ${boundBot.check.issues.slice(0, 2).map(issue => issue.message || issue.code).join('；')}` : ''}`
            : boundBot.check?.kind === 'unknown' ? `${t('im.bind.checkUnknown')}${boundBot.check.error ? `: ${boundBot.check.error}` : ''}` : t('im.bind.botHint')
      const provisionNotice = provision?.notice || {}
      const connector = b.connector || {}
      const loginOperation = connector.operation || null
      const loginWaiting = Boolean(loginOperation) || awaitingLogin
      const inboundLine = !boundBot.bound || routeEnabled ? '' : !b.inbound?.configured ? t('im.bind.inboundOff')
          : b.inbound.cwdMatches ? t('im.bind.inboundOn').replace('{count}', String(b.inbound.allowedChatCount || 0)) : t('im.bind.inboundWrongCwd')
      const statusCard = (label, value) => h('div', { className: 'ac-im-status-card' }, h('b', null, label), h('div', { className: 'ac-row-sub' }, value))
      const directory = info?.directory
      const modeLabel = value => ['bot', 'user_branded', 'observe_only'].includes(value) ? t(`im.mode.${value}`) : value
      const directoryBlock = directory && h('section', { className: 'ac-im-directory', 'aria-label': t('im.directory') },
        h('div', { className: 'ac-im-directory-head' }, h('h3', null, t('im.directory')), directory.updatedAt && h('span', { className: 'ac-row-sub' }, `${t('im.updated')} ${formatDateTime(directory.updatedAt)}`)),
        h(ImBoard, { directory, t }))
      const bindBlock = h('section', { className: 'ac-im-setup ac-feishu-bindings', 'aria-label': t('im.bind.title') },
        h('div', { className: 'ac-im-setup-head' }, h('div', null, h('b', null, t('im.bind.title')), h('div', { className: 'ac-row-sub' }, t('im.bind.subtitle'))),
          h('div', { className: 'ac-im-actions' },
            h('button', { type: 'button', className: 'ac-btn', disabled: !!busy || !!bindingBusy, onClick: () => { void load(); void loadBindings(false) } }, t('im.refresh')))),
        bindings && h('div', { className: 'ac-im-flow-wrap' },
          h('div', { className: 'ac-im-flow-head' },
            h('div', null, h('b', null, t('im.flow.title')), h('div', { className: 'ac-row-sub' }, t('im.flow.hint'))),
            h('span', { className: 'ac-im-flow-next', role: 'status' }, nextFlow ? `${t('im.flow.next')}：${nextFlow.title}` : `✓ ${t('im.flow.allReady')}`)),
          h('ol', { className: 'ac-im-flow' }, flowSteps.map((step, index) => h('li', {
            key: step.key,
            className: 'ac-im-flow-step' + (step.done ? ' done' : ' pending') + (nextFlow?.key === step.key ? ' next' : ''),
            'aria-current': nextFlow?.key === step.key ? 'step' : undefined,
          },
          h('div', { className: 'ac-im-flow-title' },
            h('span', { className: 'ac-im-flow-mark', 'aria-hidden': 'true' }, step.done ? '✓' : String(index + 1)),
            h('b', null, step.title)),
          h('div', { className: 'ac-row-sub' }, step.detail))))),
          h('div', { className: 'ac-row-sub' }, t('im.flow.groupRule')),
        imUnavailable && h('div', { className: 'ac-im-notice ac-im-blocker', role: 'alert' }, t('im.block.imUnavailable')),
        h('div', { className: 'ac-im-status' },
          h('div', { className: 'ac-im-status-card ac-feishu-bind-card' },
            h('b', null, t('im.bind.account')),
            h('div', { className: 'ac-row-sub' }, accountLine),
            account.bound && h('div', { className: 'ac-row-sub' }, t('im.bind.accountSharedWarning')),
            h('div', { className: 'ac-row-sub' }, t('im.bind.loginHint')),
            loginWaiting && h('div', { className: 'ac-im-notice', role: 'status', style: { marginTop: '8px' } },
              h('div', null, loginOperation ? t('im.loginInProgress') : t('im.loginWaiting')),
              loginOperation?.authorizationUrl && h('div', { className: 'ac-im-actions', style: { marginTop: '7px' } },
                h('a', { className: 'ac-btn primary', href: loginOperation.authorizationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('im.loginOpen')),
                loginOperation.cancellable && h('button', { type: 'button', className: 'ac-btn', disabled: !!bindingBusy,
                  onClick: () => { void actBinding({ action: 'feishu_account_login_cancel' }) } }, t('im.loginCancel'))),
              loginOperation?.authorizationUrl && h('div', { className: 'ac-row-sub' }, t('im.loginOpenHint'))),
            !loginWaiting && connector.failure && h('div', { role: 'alert', className: 'ac-error', style: { marginTop: '8px' } }, t('im.loginFailed').replace('{message}', connector.failure)),
            h('div', { className: 'ac-im-actions' },
              !account.userReady && h('button', { type: 'button', className: 'ac-btn primary', disabled: !!bindingBusy || b.capabilities?.accountActions !== true || loginWaiting,
                title: b.capabilities?.accountActions !== true ? t('im.bind.accountActionUnavailable') : undefined,
                onClick: () => { void actBinding({ action: 'feishu_account_login' }) } },
                bindingBusy === 'feishu_account_login' || loginWaiting ? t('im.loginPending') : t('im.bindLogin')),
              !account.bound && h('button', { type: 'button', className: 'ac-btn' + (account.userReady ? ' primary' : ''), disabled: !!bindingBusy || !account.canBind, title: !account.canBind ? t('im.bind.loginFirst') : undefined,
                onClick: () => { void actBinding({ action: 'feishu_account_bind' }) } }, bindingBusy === 'feishu_account_bind' ? t('im.working') : t('im.bindAccount')),
              account.bound && h('button', { type: 'button', className: 'ac-btn', disabled: !!bindingBusy, onClick: () => { void actBinding({ action: 'feishu_account_unbind' }) } },
                bindingBusy === 'feishu_account_unbind' ? t('im.working') : t('im.bindAccountOff')))),
          h('div', { className: 'ac-im-roles', 'aria-label': t('im.roles.title') },
            h('div', { className: 'ac-im-roles-head' },
              h('b', null, t('im.roles.title')),
              h('div', { className: 'ac-row-sub' }, t('im.roles.hint')),
              h('div', { className: 'ac-row-sub' }, t('im.roles.permissionHint')),
              routeEnabled && h('div', { className: 'ac-row-sub' }, t('im.roles.routeOn'))),
            roles.map(role => {
              const roleProvision = provision && provision.roleId === role.id ? provision : null
              const roleCheck = role.check?.kind === 'ready' ? `✓ ${t('im.bind.checkReady')}`
                : role.check?.kind === 'incomplete'
                  ? `${t('im.bind.checkIncomplete').replace('{count}', String((role.check.issues || []).length))}${role.check.issues?.length ? `: ${role.check.issues.slice(0, 2).map(issue => issue.message || issue.code).join('；')}` : ''}`
                  : role.check?.kind === 'unknown' ? `${t('im.bind.checkUnknown')}${role.check.error ? `: ${role.check.error}` : ''}` : ''
              const roleAudience = role.access?.audience === 'everyone' ? t('im.roles.audienceEveryone')
                : role.access?.audience === 'custom' ? t('im.roles.audienceCustom').replace('{count}', String(role.access.usersCount || 0))
                  : role.access?.audience === 'owner' ? t('im.roles.audienceOwner') : ''
              return h('div', { className: 'ac-im-role-card' + (role.bound ? ' bound' : ''), key: role.id },
                h('div', { className: 'ac-im-role-head' },
                  h('b', null, role.name),
                  h('span', { className: 'ac-im-role-state' }, role.bound ? botStateLabel(role.state?.kind) : t('im.roles.unbound'))),
                role.bound && h('div', { className: 'ac-row-sub' }, `${role.label || role.botId || t('im.bot')}${role.appDisplay ? ` · ${role.appDisplay}` : ''}${roleAudience ? ` · ${roleAudience}` : ''}`),
                role.bound && roleCheck && h('div', { className: 'ac-row-sub' }, roleCheck),
                !role.bound && h('div', { className: 'ac-row-sub' }, role.sessionId ? t('im.roles.createFirst') : t('im.roles.waitingSession')),
                !role.bound && h('div', { className: 'ac-row-sub' }, t('im.roles.namePreview').replace('{name}', role.id === 'partner' ? String(company?.name || '') : `${company?.name || ''} · ${role.name}`)),
                !role.bound && !roleProvision?.running && h('div', { className: 'ac-im-actions' },
                  h('button', { type: 'button', className: 'ac-btn primary', disabled: !!bindingBusy || !!provision?.running || imUnavailable,
                    title: imUnavailable ? t('im.block.imUnavailable') : (provision?.running && provision.roleId !== role.id) ? t('im.roles.busyOther') : undefined,
                    onClick: () => { void actBinding({ action: 'feishu_bot_provision_start', roleId: role.id, label: role.id === 'partner' ? String(company?.name || '') : `${company?.name || ''} · ${role.name}`.slice(0, 80) }) } },
                    bindingBusy === 'feishu_bot_provision_start' ? t('im.working') : t('im.roles.create'))),
                roleProvision && h('div', { className: 'ac-im-notice', role: 'status', style: { marginTop: '8px' } },
                  h('div', null, roleProvision.running ? t('im.roles.provisionFor').replace('{role}', role.name) : roleProvision.status === 'done' ? t('im.provision.done')
                    : roleProvision.status === 'cancelled' ? t('im.provision.cancelled') : t('im.provision.failed').replace('{message}', roleProvision.error || '')),
                  roleProvision.running && h('div', { className: 'ac-row-sub' }, t('im.roles.waitScan')),
                  roleProvision.running && h('div', { className: 'ac-im-actions', style: { marginTop: '6px' } },
                    roleProvision.notice?.url && h('a', { className: 'ac-btn primary', href: roleProvision.notice.url, target: '_blank', rel: 'noopener noreferrer' }, t('im.provision.open')),
                    h('button', { type: 'button', className: 'ac-btn', disabled: !!bindingBusy, onClick: () => { void actBinding({ action: 'feishu_bot_provision_cancel' }) } }, t('im.provision.cancel'))),
                  roleProvision.running && roleProvision.notice?.code && h('div', { className: 'ac-row-sub' }, `${t('im.provision.code')}：${roleProvision.notice.code}`)),
                role.bound && role.access && role.access.audience !== 'everyone' && h('div', { className: 'ac-im-actions', style: { marginTop: '6px' } },
                  h('button', { type: 'button', className: 'ac-btn primary', disabled: !!bindingBusy,
                    onClick: () => {
                      if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('im.audience.confirmEveryone'))) return
                      void actBinding({ action: 'feishu_bot_audience', mode: 'everyone', roleId: role.id })
                    } }, t('im.audience.allow')),
                  role.access.canRestrictOwner && role.access.audience === 'custom' && h('button', { type: 'button', className: 'ac-btn', disabled: !!bindingBusy,
                    onClick: () => { void actBinding({ action: 'feishu_bot_audience', mode: 'owner', roleId: role.id }) } }, t('im.audience.ownerOnly'))),
                role.bound && h('div', { className: 'ac-im-actions', style: { marginTop: '6px' } },
                  h('button', { type: 'button', className: 'ac-btn', disabled: !!bindingBusy, onClick: () => { void loadBindings(true) } }, t('im.roles.check')),
                  h('button', { type: 'button', className: 'ac-btn ac-btn-danger', disabled: !!bindingBusy || !!provision?.running,
                    onClick: () => {
                      if (typeof window !== 'undefined' && typeof window.confirm === 'function' && !window.confirm(t('im.roles.confirmRemove').replace('{role}', role.name))) return
                      void actBinding({ action: 'feishu_bot_delete', roleId: role.id })
                    } }, t('im.roles.remove')))
              )
            })
          )),

        bindError && h('div', { role: 'alert', className: 'ac-error', style: { marginTop: '10px' } }, bindError))
      return h('div', { className: 'ac-im-panel' },
        h('div', { className: 'ac-im-brand' },
          h('span', { className: 'ac-im-mark', 'aria-hidden': 'true' }, h(FeishuLogo, { size: 28 })),
          h('div', null, h('b', { className: 'ac-im-brand-name' }, t('im.title')), h('p', { className: 'ac-row-sub' }, t('im.intro')))),
        bindBlock,
        h('div', { className: 'ac-im-status' },
          statusCard(t('im.user'), account.bound
            ? `${account.userName || account.accountRef || t('im.user')} · ${account.userReady ? mark(true) : t('im.bind.needLogin')} · ${t('im.bind.sharedBy').replace('{count}', String(account.sharedBy || 0))}`
            : account.userReady ? `${account.userName || t('im.authorized')} · ${t('im.bind.notBound')}` : t('im.not')),
          statusCard(t('im.bot'), roles.length ? t('im.roles.online').replace('{running}', String(runningRoles.length)).replace('{total}', String(roles.length)) : t('im.not')),
          statusCard(t('im.route'), routeEnabled ? `${readyRoles.length ? mark(true) : t('im.routeWaiting')} · ${t('im.routeSharedBot')}` : t('im.not'))),
        h('div', { className: 'ac-im-setup' },
          h('div', { className: 'ac-im-setup-head' }, h('b', null, t('im.howto')),
            h('div', {className:'ac-im-actions'},
              h('button', { type: 'button', className: 'ac-btn' + (routeEnabled ? '' : ' primary'), onClick: toggleOfficialRoute, disabled: !!busy || (!routeEnabled && routeBlocked),
                title: !routeEnabled && routeBlocked ? t('im.routeBlocked') : undefined },
                busy ? t('im.working') : routeEnabled ? t('im.routeDisable') : t('im.routeEnable')),
              h('button', { type: 'button', className: 'ac-btn', onClick: () => { void load(); void loadBindings(false) }, disabled: !!busy || !!bindingBusy }, t('im.refresh')))),
          h('p', { className: 'ac-row-sub' }, t('im.routeOwnership'))),
        directoryBlock,
        !info && !error && h('div', { className: 'ac-row-sub', role: 'status' }, t('im.loading')),
        error && h('div', { role: 'alert', className: 'ac-error', style: { marginTop: '10px' } }, error),
        notice && h('div', { className: 'ac-im-notice', role: 'status' }, notice),
        info?.groups?.length > 0 && h('div', { className: 'ac-im-resources' }, h('b', null, t('im.chat')), h('div', { className: 'ac-refs' }, info.groups.map((g, i) => h('span', { key: i, className: 'ac-chip' }, g.name, ` · ${modeLabel(g.mode || '')}${g.external ? ' · external' : ''}`)))),
        info?.docs?.length > 0 && h('div', { className: 'ac-im-resources' }, h('b', null, t('im.docs')), h('ul', { className: 'ac-full-text' }, info.docs.map((d, i) => h('li', { key: i }, `${d.name} — ${d.path}`)))))
    }

    function ContextNetworkPanel({ t, company }) {
      const [info, setInfo] = React.useState(null)
      const [endpoint, setEndpoint] = React.useState('')
      const [busy, setBusy] = React.useState('')
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [confirmLeave, setConfirmLeave] = React.useState(false)
      const [mode, setMode] = React.useState('create')
      const [networkName, setNetworkName] = React.useState('')
      const [inviteCode, setInviteCode] = React.useState('')
      const [invitation, setInvitation] = React.useState(null)
      const [copied, setCopied] = React.useState(false)
      const dir = company?.dir || ''
      const load = async () => {
        if (!dir) return null
        const response = await fetch(`company/context-network?dir=${encodeURIComponent(dir)}`, { headers: { accept: 'application/json' } })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload?.ok) throw new Error(payload?.error || `HTTP ${response.status}`)
        setInfo(payload)
        if (payload.endpoint) setEndpoint(payload.endpoint)
        return payload
      }
      React.useEffect(() => {
        if (!dir) return
        let cancelled = false
        fetch(`company/context-network?dir=${encodeURIComponent(dir)}`, { headers: { accept: 'application/json' } }).then(async response => {
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload?.ok) throw new Error(payload?.error || `HTTP ${response.status}`)
          if (cancelled) return
          setInfo(payload)
          if (payload.endpoint) setEndpoint(payload.endpoint)
        }).catch(e => { if (!cancelled) setError(String(e?.message || e)) })
        return () => { cancelled = true }
      }, [dir])
      const send = async (action, extra = {}) => {
        const response = await fetch('company/context-network', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ dir, action, ...extra }) })
        const payload = await response.json().catch(() => null)
        if (!response.ok || !payload?.ok) throw new Error(payload?.error || `HTTP ${response.status}`)
        return payload
      }
      const begin = async event => {
        event?.preventDefault?.()
        if (!endpoint.trim() || busy || (mode === 'create' ? !networkName.trim() : !inviteCode.trim())) return
        setBusy('begin'); setError(''); setNotice('')
        try {
          const payload = await send('begin', { endpoint: endpoint.trim(), networkAction: mode, networkName: networkName.trim(), inviteCode: inviteCode.trim() })
          setInfo(payload); setInvitation(null); setCopied(false)
        }
        catch (e) { setError(String(e?.message || e)); try { await load() } catch { /* display the original error */ } }
        finally { setBusy('') }
      }
      const exchange = async () => {
        if (busy) return
        setBusy('sync'); setError(''); setNotice('')
        try {
          const payload = await send('sync')
          setInfo(payload)
          setNotice(payload.notificationWarnings?.length ? t('net.syncedPartial') : t('net.synced'))
          if (payload.notificationWarnings?.length) setError(payload.notificationWarnings.join(' · '))
        } catch (e) { setError(String(e?.message || e)); try { await load() } catch { /* keep the original error */ } }
        finally { setBusy('') }
      }
      const disconnectNow = async () => {
        if (busy) return
        setBusy('disconnect'); setError(''); setNotice('')
        try {
          const payload = await send('disconnect'); setInfo(payload); setEndpoint(''); setConfirmLeave(false); setNotice(t('net.disconnected'))
          setMode('create'); setNetworkName(''); setInviteCode(''); setInvitation(null); setCopied(false)
        } catch (e) { setError(String(e?.message || e)) } finally { setBusy('') }
      }
      const makeInvite = async () => {
        if (busy) return
        setBusy('invite'); setError(''); setNotice('')
        try {
          const payload = await send('invite', { label: company?.name || '' }); setInvitation(payload); setCopied(false); setNotice(t('net.inviteCreated'))
        } catch (e) { setError(String(e?.message || e)) } finally { setBusy('') }
      }
      const copyInvite = async () => {
        if (!invitation?.code) return
        try { await navigator.clipboard.writeText(invitation.code); setCopied(true); setError('') }
        catch { setError(t('net.copyFailed')) }
      }
      const pending = info?.pending || null
      const pendingId = pending?.flowId || ''
      React.useEffect(() => {
        if (!pendingId || !dir) return
        let stopped = false, timer = null
        const tick = async () => {
          try {
            const response = await fetch('company/context-network', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ dir, action: 'poll' }) })
            const payload = await response.json().catch(() => null)
            if (!response.ok || !payload?.ok) throw new Error(payload?.error || `HTTP ${response.status}`)
            if (stopped) return
            setInfo(payload)
            if (payload.authStatus === 'joined') {
              setBusy('sync'); setNotice(t('net.connected'))
              try {
                const result = await send('sync')
                // setInfo(joined) above clears pendingId and retires this polling
                // effect; the request is still for the mounted panel and must
                // deliver its result instead of being discarded as stale.
                setInfo(result)
                setNotice(result.notificationWarnings?.length ? t('net.syncedPartial') : t('net.synced'))
                if (result.notificationWarnings?.length) setError(result.notificationWarnings.join(' · '))
              } catch (e) { setError(String(e?.message || e)) }
              finally { setBusy('') }
              return
            }
            if (payload.authStatus === 'expired' || payload.authStatus === 'denied') { setError(t('net.expired')); return }
            timer = setTimeout(tick, Math.max(1, Number(payload.pending?.pollIntervalSec || 2)) * 1000)
          } catch (e) {
            if (!stopped) { setError(String(e?.message || e)); timer = setTimeout(tick, 4000) }
          }
        }
        timer = setTimeout(tick, 1200)
        return () => { stopped = true; clearTimeout(timer) }
      }, [dir, pendingId])
      const joined = Boolean(info?.joined)
      const snapshot = info?.overview || null
      const members = snapshot?.members || [], items = snapshot?.items || [], messages = snapshot?.messages || [], devices = snapshot?.devices || []
      const names = new Map(members.map(member => [member.id, member.name]))
      const orgs = members.filter(member => member.kind === 'organization').length
      const humans = members.filter(member => member.kind === 'human').length
      const others = members.filter(member => member.id !== info?.memberId)
      const queued = (snapshot?.notifications || []).filter(item => item.status === 'queued').length
      const devMode = info?.provider === 'feishu-dev'
      const providerLabel = devMode ? t('net.providerDev') : t('net.providerFeishu')
      const kindLabel = kind => kind === 'human' ? t('net.kind.human') : t('net.kind.organization')
      const itemList = items.slice().reverse().slice(0, 12)
      const messageList = messages.slice(-8).reverse()
      return h('div', { className: 'ac-im-panel ac-network-panel' },
        h('div', { className: 'ac-im-brand' },
          h('span', { className: 'ac-im-mark', 'aria-hidden': 'true' }, h(ContextHubIcon, { size: 28 })),
          h('div', null, h('b', { className: 'ac-im-brand-name' }, t('net.tab')), h('p', { className: 'ac-row-sub' }, t('net.intro')))),
        !info && !error && h('div', { className: 'ac-row-sub', role: 'status' }, t('net.loading')),
        error && h('div', { role: 'alert', className: 'ac-error', style: { margin: 0 } }, error),
        notice && h('div', { className: 'ac-im-notice', role: 'status' }, notice),
        devMode && h('div', { className: 'ac-network-warning', role: 'note' }, t('net.devWarning')),
        pending ? h('section', { className: 'ac-im-setup' },
          h('div', { className: 'ac-im-setup-head' }, h('b', null, t('net.pendingTitle')), h('span', { className: 'ac-chip' }, providerLabel)),
          h('p', { className: 'ac-row-sub' }, t('net.pendingHint'), h('code', { className: 'ac-network-code' }, pending.userCode)),
          h('div', { className: 'ac-im-actions' },
            h('a', { className: 'ac-btn primary', href: pending.verificationUrl, target: '_blank', rel: 'noopener noreferrer' }, t('net.openAuth')),
            h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: disconnectNow }, t('net.cancel'))),
          h('div', { className: 'ac-row-sub' }, t('net.waiting'))) : joined ? h(React.Fragment, null,
          h('div', { className: 'ac-im-status' },
            h('div', { className: 'ac-im-status-card' }, h('b', null, t('net.network')), h('div', { className: 'ac-row-sub' }, snapshot?.network?.name || info.networkName || '—'), h('div', { className: 'ac-row-sub' }, info.endpoint)),
            h('div', { className: 'ac-im-status-card' }, h('b', null, t('net.identity')), h('div', { className: 'ac-row-sub' }, info.memberName || '—'), h('div', { className: 'ac-row-sub' }, `${t('net.role')}: ${info.networkRole === 'admin' ? t('net.admin') : t('net.member')} · ${providerLabel}`), h('div', { className: 'ac-row-sub' }, `${t('net.owner')}: ${info.ownerName || '—'}`)),
            h('div', { className: 'ac-im-status-card' }, h('b', null, t('net.notifications')), h('div', { className: 'ac-row-sub' }, `${t('net.devices')}: ${devices.length} · ${queued} ${t('net.pendingBadge')}`), h('div', { className: 'ac-row-sub' }, `${t('net.shared')}: ${items.length} · ${t('net.messagesCount')}: ${messages.length}`))),
          h('div', { className: 'ac-network-foot' },
            h('div', { className: 'ac-network-actions' },
              h('button', { type: 'button', className: 'ac-btn primary', disabled: !!busy, onClick: exchange }, busy === 'sync' ? t('net.syncing') : t('net.sync')),
              confirmLeave
                ? h(React.Fragment, null,
                  h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: disconnectNow }, t('net.confirmDisconnect')),
                  h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: () => setConfirmLeave(false) }, t('net.cancel')))
                : h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: () => setConfirmLeave(true) }, t('net.disconnect'))),
            h('span', { className: 'ac-row-sub' }, `${t('net.lastSync')}: ${info.lastSyncAt ? formatDateTime(info.lastSyncAt) : t('net.never')}`)),
          info.networkRole === 'admin' && h('section', { className: 'ac-im-setup' },
            h('div', { className: 'ac-im-setup-head' }, h('b', null, t('net.invite')), h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: makeInvite }, busy === 'invite' ? t('net.inviting') : t('net.invite'))),
            invitation?.code && h('div', { className: 'ac-network-invite' },
              h('code', null, invitation.code),
              h('button', { type: 'button', className: 'ac-btn', onClick: copyInvite }, copied ? t('net.copied') : t('net.copyInvite'))),
            invitation?.invitation?.expiresAt && h('div', { className: 'ac-row-sub' }, t('net.inviteOnce').replace('{time}', formatDateTime(invitation.invitation.expiresAt)))),
          h('div', { className: 'ac-im-status' },
            h('div', { className: 'ac-im-status-card' }, h('b', null, t('net.members')), h('div', { className: 'ac-row-sub' }, `${orgs} ${t('net.orgs')} · ${humans} ${t('net.humans')}`), h('div', { className: 'ac-row-sub' }, `${t('net.shared')}: ${items.length} · ${t('net.messagesCount')}: ${messages.length}`)),
            h('div', { className: 'ac-network-block' }, h('b', null, t('net.members')),
              others.length ? h('div', { className: 'ac-refs' }, others.map(member => h('span', { key: member.id, className: 'ac-chip' }, `${member.name} · ${kindLabel(member.kind)}`))) : h('div', { className: 'ac-row-sub' }, t('net.noPeers'))),
            h('div', { className: 'ac-im-status-card' }, h('b', null, t('net.devices')), h('div', { className: 'ac-row-sub' }, devices.length ? devices.map(device => device.label || device.deviceId).join(' · ') : t('net.noDevices')), h('div', { className: 'ac-row-sub' }, `${queued} ${t('net.pendingBadge')} · ${t('net.notifications')}`))),
          h('div', { className: 'ac-network-grid' },
            h('section', { className: 'ac-network-block' }, h('b', null, t('net.shared')),
              itemList.length ? h('ul', { className: 'ac-network-list' }, itemList.map(item => h('li', { key: item.id },
                h('div', { className: 'ac-row-title' }, `[${item.kind}] ${item.title}`),
                h('div', { className: 'ac-row-sub' }, `${t('net.from')} ${names.get(item.sourceMemberId) || item.sourceMemberId} · ${t('net.updated')} ${item.updatedAt ? formatDateTime(item.updatedAt) : '—'}`),
                h('div', { className: 'ac-network-text' }, String(item.content || '').slice(0, 500))))) : h('div', { className: 'ac-row-sub' }, t('net.noItems'))),
            h('section', { className: 'ac-network-block' }, h('b', null, t('net.messages')),
              messageList.length ? h('ul', { className: 'ac-network-list' }, messageList.map(message => h('li', { key: message.id },
                h('div', { className: 'ac-row-title' }, message.subject || t('net.messages')),
                h('div', { className: 'ac-row-sub' }, `${names.get(message.fromMemberId) || message.fromMemberId} → ${message.toMemberId === 'broadcast' ? t('net.targetAll') : names.get(message.toMemberId) || message.toMemberId} · ${message.createdAt ? formatDateTime(message.createdAt) : '—'}`),
                h('div', { className: 'ac-network-text' }, String(message.body || '').slice(0, 500))))) : h('div', { className: 'ac-row-sub' }, t('net.noMessages')))),
          h('div', { className: 'ac-row-sub' }, t('net.privacy'))) : h('form', { className: 'ac-im-setup ac-network-form', onSubmit: begin },
          h('div', { className: 'ac-im-actions', role: 'group', 'aria-label': t('net.mode') },
            h('button', { type: 'button', className: 'ac-btn' + (mode === 'create' ? ' primary' : ''), 'aria-pressed': mode === 'create', disabled: !!busy, onClick: () => { setMode('create'); setError(''); setNotice('') } }, t('net.create')),
            h('button', { type: 'button', className: 'ac-btn' + (mode === 'join' ? ' primary' : ''), 'aria-pressed': mode === 'join', disabled: !!busy, onClick: () => { setMode('join'); setError(''); setNotice('') } }, t('net.join'))),
          h('label', null, t('net.endpoint'), h('input', { className: 'ac-input', type: 'url', inputMode: 'url', required: true, value: endpoint, disabled: !!busy, placeholder: t('net.endpointPh'), onChange: e => setEndpoint(e.target.value), autoComplete: 'off', spellCheck: false })),
          mode === 'create'
            ? h('label', null, t('net.networkName'), h('input', { className: 'ac-input', type: 'text', required: true, maxLength: 100, value: networkName, disabled: !!busy, placeholder: t('net.networkNamePh'), onChange: e => setNetworkName(e.target.value), autoComplete: 'off' }))
            : h('label', null, t('net.inviteCode'), h('input', { className: 'ac-input', type: 'text', required: true, maxLength: 200, value: inviteCode, disabled: !!busy, placeholder: t('net.inviteCodePh'), onChange: e => setInviteCode(e.target.value), autoComplete: 'off', spellCheck: false })),
          h('div', { className: 'ac-row-sub' }, mode === 'create' ? t('net.createHint') : t('net.joinHint')),
          h('div', { className: 'ac-im-actions' }, h('button', { type: 'submit', className: 'ac-btn primary', disabled: !!busy || !endpoint.trim() || (mode === 'create' ? !networkName.trim() : !inviteCode.trim()) }, busy === 'begin' ? t('net.connecting') : t('net.connect'))),
          h('div', { className: 'ac-row-sub' }, t('net.help'))))
    }

    function CompanyMap({ entry, t, openSession, exportPack, busy, download, refresh }) {
      const { company: c, context: doc } = entry
      const [view, switchView] = React.useState('map')
      const [focus, select] = React.useState(null)
      const [page, show] = React.useState(null)
      const [pane, setPane] = React.useState('feishu')
      const contextRef = React.useRef(null)
      const [archive, setArchive] = React.useState(false)
      const request = React.useRef(0)
      const detailRef = React.useRef(null)
      const sectionRef = React.useRef(null)
      React.useEffect(() => { if (focus) detailRef.current?.querySelector('header')?.scrollIntoView({ block: 'nearest' }) }, [focus])
      React.useEffect(() => { if (page && !page.loading) sectionRef.current?.scrollIntoView({ block: 'nearest' }) }, [page])
      const byId = new Map(c.commissions.map(job => [job.id, job]))
      const roles = [{ ...c.partner, id: 'partner', name: c.partner.name || t('meta.partner') },
        ...(c.efficiencyPartner ? [{ ...c.efficiencyPartner, id: 'efficiency', name: c.efficiencyPartner.name || t('meta.efficiencyPartner'), responsibility: c.efficiencyPartner.responsibility || t('position.efficiencyPartnerRole') }] : []),
        ...c.positions]
      const owner = job => roles.find(r => r.id === (job.owner || 'partner'))
      if (c.commissions.some(j => !owner(j))) roles.push({ id: '_unassigned', name: t('map.noOwner') })
      const roleFor = job => owner(job) || {id:'_unassigned',name:t('map.noOwner')}
      const sections = doc?.sections || []
      const viewed = page && page.at === doc?.at && sections.find(s => s.line === page.line)
      const refs = (role, job) => sections.filter(s => s.roles.includes(role.id) || (job && s.jobs.includes(job.id)))
      const records = (role, job, list = []) => list.filter(x => job ? x.commissionId === job.id : role.sessionId && x.ownerSessionId === role.sessionId)
      const pending = pendingAsks(c)
      const related = (job, upstream) => upstream ? (job.dependsOn || []).map(id => byId.get(id)).filter(Boolean)
        : c.commissions.filter(x => x.dependsOn?.includes(job.id))
      const job = focus?.job && byId.get(focus.job)
      const role = job ? roleFor(job) : roles.find(r => r.id === focus?.role)
      const clear = () => { request.current++; show(null) }
      const choose = (role, job) => {
        clear()
        select({ role: role.id, job: job?.id })
      }
      const open = async s => {
        setPane('sections')
        const token = ++request.current
        if (pane === 'sections' && page?.line === s.line && page.at === doc.at && !page.error) {
          if (sectionRef.current && sectionRef.current.getBoundingClientRect().bottom < 0) return sectionRef.current.scrollIntoView({block:'nearest'})
          return show(null)
        }
        const meta = { at: doc.at, line: s.line, title: s.title }
        show({ ...meta, loading: true })
        try {
          const res = await fetch('company/action', { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'view_context', dir: entry.dir, at: doc.at, line: s.line }) })
          const data = await res.json()
          if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`)
          if (token === request.current) show({ ...meta, body: data.section.body })
        } catch (e) { if (token === request.current) show({ ...meta, error: e.message }) }
      }
      const chips = list => h('div', { className: 'ac-refs' }, list.map(s => h('button', { key: s.line, type: 'button', className: 'ac-doclink',
        'aria-pressed': page?.line === s.line && page.at === doc.at, onClick: () => open(s) }, s.title)))
      const jump = j => h('button', { key: j.id, type: 'button', className: 'ac-doclink', onClick: () => choose(roleFor(j), j) },
        `${roleFor(j).name} · ${j.title} · ${t(`map.${j.status}`)}`)
      const origin = doc?.origin
      const brain = doc?.brain
      const openBrain = () => { clear(); select({ origin:true }) }
      const experiments = new Map((c.efficiency?.iterations || []).map(i => [i.id,i]))
      const labels = { source:'map.source', progress:'map.progress', evidence:'efficiency.evidence', next:'plan.next' }
      const source = origin?.source === 'brief' ? `${t('map.brief')} · BRIEF.md § ${origin.title} · L${origin.line}` : origin && t(`map.${origin.source}`)
      const nodes = [], paths = [], boxes = new Map()
      const width = Math.max(460, roles.length*232), mid = width/2
      const box = (left,top,width,height) => ({ left,top,width,height })
      const wire = (d, attrs = {}) => paths.push(h('path', { key:paths.length, d, ...attrs }))
      nodes.push({ id:'origin', kind:'origin', meta:t('map.origin'), title:origin?.text.split('\n')[0] || t('map.absent'),
        box:box(mid-210,14,420,82), selected:!!focus?.origin, click:openBrain })
      let height = 236
      const column = i => mid + (i-(roles.length-1)/2)*232
      wire(`M${mid} 96 V117 M${column(0)} 117 H${column(roles.length-1)}`)
      roles.forEach((r,i) => {
        const x = column(i)
        const jobs = c.commissions.filter(j => roleFor(j) === r && (archive || !['done','paused'].includes(j.status)))
          .sort((a,b) => Number(b.status === 'blocked') - Number(a.status === 'blocked'))
        wire(`M${x} 117 V138`)
        const count = records(r, null, pending).length
        const meta = [t(r.sessionId ? 'map.bound' : 'map.noSession'), `${t('map.jobs')} ${jobs.length}`, count && `${t('section.asks')} ${count}`].filter(Boolean).join(' · ')
        nodes.push({ id:`role-${r.id}`, kind:'owner', title:r.name, meta, box:box(x-102,138,204,68), selected:role === r && !job, click:() => choose(r) })
        if (jobs.length) wire(`M${x-88} 206 V${264+(jobs.length-1)*144}`)
        jobs.forEach((j,k) => {
          const y = 226+k*144
          const signals = [[t('section.asks'),records(r,j,pending).length], [t('map.source'),refs(r,j).length + Number(!!j.source)],
            [t('efficiency.evidence'),records(r,j,c.decisions).length + Number(!!j.evidence)]].filter(x => x[1]).map(([label,n]) => `${label} ${n}`).join(' · ')
          const position = box(x-72,y,174,76)
          height = Math.max(height,y+146)
          boxes.set(j.id,position)
          wire(`M${x-88} ${y+38} h16`)
          const active = job === j, click = () => choose(r,j)
          nodes.push({ id:`job-${j.id}`, kind:`job ${j.status}`, title:j.title, meta:t(`map.${j.status}`), box:position, selected:active, click })
          if (signals) {
            wire(`M${x+15} ${y+76} v12`,{ strokeDasharray:'4 3' })
            nodes.push({ id:`info-${j.id}`, kind:'signal', title:signals, box:box(x-72,y+88,174,42), selected:active, click })
          }
        })
      })
      // Route explicit upstream links around nodes, not through their labels.
      let dependencies = false
      for (const [id,b] of boxes) for (const prev of byId.get(id).dependsOn || []) {
        const a = boxes.get(prev)
        if (!a) continue
        dependencies = true
        const ax = a.left+a.width, bx = b.left+b.width, ay = a.top+28, by = b.top+50
        const route = ax === bx ? '' : ` V${height} H${bx+9}`
        wire(`M${ax} ${ay} h9${route} V${by} h-9 m5 -5 l-5 5 5 5`,{stroke:'var(--dsw-alias-state-warn-primary)',opacity:!job || [id,prev].includes(job.id) ? 1 : .3})
        if (route) height += 7
      }
      const field = (label, value) => value && h('div', null, h('small', { className: 'ac-row-sub' }, label), h(LedgerText, { t, value, limit: 160 }))
      const older = c.commissions.filter(j => ['done','paused'].includes(j.status))
      const relatedSections = role && refs(role,job)
      const details = role && h('div', { className: 'ac-map-detail', ref: detailRef },
        h('header', null, h('b', null, role.name, job && ` → ${job.title}`),
          h('button', { className: 'ac-doclink', type: 'button', onClick: () => { clear(); select(null) } }, t('map.close'))),
        h('div', { className: 'ac-row-sub' }, job ? `${job.id} · ${t(`map.${job.status}`)} · ${formatDateTime(job.updatedAt || job.createdAt)}` : role.id),
        field(t('map.duty'), role.responsibility),
        !job && h('div', { className: 'ac-refs' }, c.commissions.filter(j => roleFor(j) === role).map(jump)),
        job && field(t('map.line'), job.detail), job && field(t('map.progress'), job.progress || t('map.noProgress')),
        job && job.status !== 'done' && field(t('plan.next'), job.next),
        job && [true,false].map(up => h('div', { key: String(up), className: 'ac-refs' },
          h('small', null, t(up ? 'map.in' : 'map.out')), related(job,up).length ? related(job,up).map(jump) : t('map.unlinked'))),
        job && field(t('map.source'), job.source), job && field(t('efficiency.evidence'), job.evidence),
        records(role,job,c.asks).map(a => h('div', { key: a.id }, field(a.status === 'open' ? t('section.asks') : a.status === 'withdrawn' ? t('ask.withdrawn') : t('plan.answered'), [a.scope,a.question,a.answer,Array.isArray(a.attachments)&&a.attachments.length?t('ask.imageCount').replace('{count}',String(a.attachments.length)):''].filter(Boolean).join(' · ')),
          a.status === 'open' && h('button', { type:'button', className:'ac-doclink', onClick:() => {
            const row = document.getElementById(`ac-review-${a.id}`)
            row?.focus({ preventScroll:true })
            row?.scrollIntoView({ block:'center' })
          } }, t('ask.review')))),
        records(role,job,c.decisions).slice(-4).reverse().map((d,i) => h('div', { key: i }, field(`${t('plan.evidence')} · ${formatDateTime(d.at)}`, `${d.reason} → ${d.evidence}`))),
        relatedSections.length > 0 && h('div', null, h('small', null, t('lib.related')), chips(relatedSections)),
        role.sessionId && h('div', null, h('button', { type: 'button', className: 'ac-doclink', onClick: () => openSession(role.sessionId) }, t(role.id === 'partner' ? 'action.openPartner' : role.id === 'efficiency' ? 'action.openEfficiencyPartner' : 'action.openPosition'))))
      const tab = (id,label,count,icon) => h('button', {type:'button', role:'tab', id:`ac-context-tab-${id}`, className:'ac-doclink', 'aria-controls':`ac-context-${id}`, 'aria-selected':pane === id, 'aria-expanded':pane === id,
        onClick:() => { clear(); setPane(id) } }, icon, t(label), count !== '' && h('span',{className:'ac-count'},count))
      const context = !doc ? h('div',{className:'ac-row-sub'},t('map.reload')) : h('section', {className:'ac-card ac-library', ref:contextRef,'aria-label':t('map.context')},
        h('header',{className:'ac-context-head'}, h('h2',null,t('map.context')),
          h('div',{className:'ac-context-tabs',role:'tablist','aria-label':t('map.context')},
            tab('feishu','im.title','',h(FeishuLogo,{size:16})), tab('network','net.tab','',h(ContextHubIcon,{size:16})), tab('sections','lib.sections',sections.length), doc.resources && tab('resources','lib.title',doc.resources.rows.length))),
        h('div',{id:'ac-context-sections',role:'tabpanel','aria-labelledby':'ac-context-tab-sections',hidden:pane !== 'sections'},
          h('div',{className:'ac-row-sub'},doc.error || (doc.at ? `${formatDateTime(doc.at)} · ${t('map.doc')}` : t('map.missing'))),chips(sections),
          viewed && h('div', { className: 'ac-map-detail', ref: sectionRef, key: viewed.line },
            h('header', null, h('b', null, `${page.title} · L${page.line}`), h('button', { type: 'button', className: 'ac-doclink', onClick: clear }, t('map.closePage'))),
            (viewed.jobs.length > 0 || viewed.roles.length > 0) && h('div', { className: 'ac-refs' }, h('small', null, t('map.refers')),
              roles.filter(r => viewed.roles.includes(r.id)).map(r => h('button', { key:r.id, type:'button', className:'ac-doclink', onClick: () => choose(r) }, r.name)),
              viewed.jobs.map(id => byId.get(id)).filter(Boolean).map(jump)),
            h('div', { className: 'ac-section-body', tabIndex: 0 }, page.loading ? '…' : page.error || page.body || '—'))),
        h('div',{id:'ac-context-resources',role:'tabpanel','aria-labelledby':'ac-context-tab-resources',hidden:pane !== 'resources'}, h(ResourceLibrary,{lib:doc.resources,t,scope:c.dir})),
        h('div',{id:'ac-context-network',role:'tabpanel','aria-labelledby':'ac-context-tab-network',hidden:pane !== 'network'}, pane === 'network' && h(ContextNetworkPanel,{t,company:c})),
        h('div',{id:'ac-context-feishu',role:'tabpanel','aria-labelledby':'ac-context-tab-feishu',hidden:pane !== 'feishu'}, pane === 'feishu' && h(FeishuPanel,{t,company:c})))
      return h(React.Fragment,null,context,h('section', { className: 'ac-card ac-map' },
        h('nav', {className:'ac-refs', style:{marginBottom:14}, 'aria-label':t('map.title')},
          [['map',t('map.title')],['gantt',t('board.gantt')],['timeline',t('board.timeline')]].map(([id,label]) =>
            h('button',{type:'button',key:id,className:'ac-doclink','aria-pressed':view===id,onClick:()=>{switchView(id);select(null)}},label))),
        view !== 'map' ? h(WorkBoard,{c,t,view,roleFor,onSelect:job=>choose(roleFor(job),job),onRefresh:refresh}) : h(GraphView, { t, width, height, nodes, paths, dependencies, title:h('h2', null,t('map.title'), h('span', { className:'ac-count' }, c.name)) }),
        brain && h('div', { className:'ac-brain' },
          h('button', { type:'button', className:'ac-doclink', onClick:focus?.origin ? () => {clear();select(null)} : openBrain, 'aria-expanded':!!focus?.origin }, `${t('brain.title')} · ${t('brain.done')} ${brain.complete}/${brain.rows.length} ${focus?.origin ? '↑' : '↓'}`),
          h('span', { className:'ac-row-sub' }, `${t('map.blocked')} ${brain.blocked} · ${t('section.asks')} ${brain.open} · ${t('brain.pending')} ${brain.experiments.length}`)),
        focus?.origin && h('div', { className:'ac-map-detail', ref:detailRef },
          h('header', null,h('b', null,`${t('brain.title')} · ${t('map.origin')}`), h('button', { type:'button', className:'ac-doclink', onClick:() => { clear(); select(null) } }, t('map.close'))),
          brain && h('details', {className:'ac-method'},h('summary',null,t('brain.pack')),
            h('p',null,t('brain.privacy')),restoreHelp(t),
            h('button', { type:'button', disabled:!!busy, className:'ac-btn', onClick:exportPack },t(busy === 'export_pack' ? 'brain.exporting' : 'brain.pack')),
            download?.dir === entry.dir && h('div', { role:download.error ? 'alert':'status', className:download.error ? 'ac-error':'ac-full-text' },download.error || [
              `${t('brain.sent')} ${download.name}`, `${t('brain.redacted')} ${download.filtered}`, `${t('brain.lost')} ${download.lost}`, `${t('brain.lostLessons')} ${download.lessons}`,
              download.missing?.length && `${t('brain.missingDocs')} ${download.missing.join(', ')}`,
              (download.filtered || download.lost || download.lessons || download.missing?.length) && t('brain.reviewPack'),
            ].filter(Boolean).join(' · '))),
          source && h('div', { className:'ac-row-sub' }, source), h('div', { className:'ac-full-text' }, origin?.text || t('map.absent')),
          field(t('brain.current'), c.policy?.goal), field(t('plan.accept'), c.policy?.accept),
          brain && h('div', { className:'ac-row-sub' }, t('brain.hint')),
          brain?.rows.map(r => { const j = byId.get(r.id); return j && h('div', { key:r.id, className:'ac-brain-row' }, jump(j),
            h('div', { className:'ac-row-sub' }, [r.missing.length ? `${t('brain.gaps')}：${r.missing.map(k => t(labels[k])).join(' · ')}` : t('brain.done'),
              r.waiting.length && `${t('map.dep')} ${r.waiting.length}`, r.check.length && `${t(r.laterEdit ? 'brain.legacy' : 'brain.check')} ${r.check.length}`].filter(Boolean).join(' · ')),
            j.progress && h(LedgerText, { t, value:j.progress, limit:110 }), j.next && field(t('plan.next'),j.next),
            (j.source || j.evidence || r.check.length > 0) && h('details', null, h('summary', null,t('brain.proof')),
              field(t('map.source'),j.source), field(t('efficiency.evidence'),j.evidence),
              c.asks.filter(a => r.check.includes(a.id)).map(a => h('div',{key:a.id},field(formatDateTime(a.answeredAt),[a.scope,a.question,a.answer,Array.isArray(a.attachments)&&a.attachments.length?t('ask.imageCount').replace('{count}',String(a.attachments.length)):''].filter(Boolean).join(' · ')))))) }),
          brain && ['experiments','lessons'].map(group => brain[group].length > 0 && h('details', { key:group, className:'ac-method' },
            h('summary', null,t(group === 'lessons' ? 'brain.lessons' : 'brain.pending'),` · ${brain[group].length}`),
            brain[group].map(id => experiments.get(id)).filter(Boolean).map(i => h('div', { key:i.id, className:'ac-brain-row' },
              h('b', null, i.verdict !== 'running' && `${t('brain.'+i.verdict)} · `,i.title),field(i.id,i.hypothesis),field(t('map.progress'),i.action),field(t('efficiency.evidence'),i.evidence))))),
          h('button',{type:'button',className:'ac-doclink',onClick:() => { setPane('sections'); contextRef.current?.scrollIntoView({block:'start'}) }},t('lib.go'))),
        older.length > 0 && h('details', { className: 'ac-method', onToggle: e => setArchive(e.currentTarget.open) },
          h('summary', null, t('map.archived'), ` · ${older.length}`), archive && h('div', { className: 'ac-refs' }, older.map(jump))),
        details))
    }

    function PlanCard({ entry, t }) {
      const { policy, asks, decisions = [] } = entry.company
      const [draft, edit] = React.useState(null)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const [saved, setSaved] = React.useState(null)
      const current = saved?.revision > policy.revision ? saved : policy
      const answers = asks.filter(a => a.status === 'answered').sort((a,b) => String(b.answeredAt).localeCompare(String(a.answeredAt)))
      const categories = Object.keys(current.rules)
      const invalid = draft && ((!draft.goal.trim() && (draft.accept.trim() || draft.stretch.trim())) || (draft.goal.trim() && !draft.accept.trim()))
      const save = async () => {
        if (invalid || saving) return
        setSaving(true)
        setError('')
        try {
          const response = await fetch('company/action', { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ action: 'set_policy', dir: entry.dir, policy: draft, initialRequest: draft.initialRequest }) })
          const result = await response.json()
          if (!response.ok || !result.ok) throw new Error(result.error || `HTTP ${response.status}`)
          setSaved(result.company.policy)
          edit(null)
          companyEvents.dispatchEvent(new Event('answered'))
        } catch (e) { setError(e.message) } finally { setSaving(false) }
      }
      return h('section', { className: 'ac-plan ac-plan-embedded', 'aria-label': t('plan.title') },
        !draft && h('div', { className: 'ac-pair' },
          h('button', { type: 'button', className: 'ac-btn', onClick: () => { edit(current); setError('') } }, t('plan.edit'))),
        draft ? h('fieldset', { className: 'ac-fields', disabled: saving },
          h('div', { className: 'ac-row-sub' }, t('plan.baseline')),
          entry.context.origin === null && h('label', null, t('map.capture'), h('textarea', { className: 'ac-input', value: draft.initialRequest || '', maxLength: 4000, rows: 3, onChange: e => edit({ ...draft, initialRequest: e.target.value }) })),
          ['goal', 'accept', 'stretch'].map(field => h('label', { key: field }, t(`plan.${field}`), h('textarea', {
            className: 'ac-input', value: draft[field], maxLength: 800, rows: 2,
            onChange: e => edit({ ...draft, [field]: e.target.value }),
          }))),
          h('b', null, t('plan.scope')),
          categories.map(k => h('label', { key: k, className: 'ac-pair' }, t(`plan.${k}`), h('select', {
            value: draft.rules[k], onChange: e => edit({ ...draft, rules: { ...draft.rules, [k]: e.target.value } }),
          }, ['ai','human'].map(v => h('option', { key: v, value: v }, t(`plan.${v}`)))))),
          h('div', { className: 'ac-row-sub' }, t('plan.fixed')),
          invalid && h('div', { role: 'status' }, t('plan.missing')),
          error && h('div', { role: 'alert', className: 'ac-error' }, error),
          h('div', { className: 'ac-actions' },
            h('button', { type: 'button', className: 'ac-btn', onClick: () => edit(null) }, t('create.cancel')),
            h('button', { type: 'button', className: 'ac-btn primary', disabled: !!invalid || saving, onClick: save }, saving ? '…' : t('plan.save'))),
        ) : h(React.Fragment, null,
          h('div', { className: 'ac-row-title' }, h(LedgerText, { t, value: current.goal || t('plan.fallback') })),
          ['accept', 'stretch'].map(k => h('div', { className: 'ac-row-sub', key: k }, h(LedgerText, { t, value: `${t(`plan.${k}`)} · ${current[k] || `${t('map.auto')}：${t(`map.${k}`)}`}` }))),
          h('div', { className: 'ac-row-sub' }, `v${current.revision} · `, ['ai','human'].map(v => `${t(`plan.${v}`)}：${categories.filter(k => current.rules[k] === v).map(k => t(`short.${k}`)).join(' / ') || '—'}`).join('  ·  ')),
          h('div', { className: 'ac-row-sub' }, t('plan.review')),
          saved && saved.revision === current.revision && h('div', { role: 'status' }, t('plan.saved')),
        ),
        answers.length > 0 && h(LedgerLog, { title: t('plan.answered'), count: answers.length, time: answers[0].answeredAt,
          rows: () => answers.map(a => h('li', { key: a.id, className: 'ac-row' }, h(LedgerText, { t, value: [a.scope, a.question, a.answer, Array.isArray(a.attachments) && a.attachments.length ? t('ask.imageCount').replace('{count}', String(a.attachments.length)) : ''].filter(Boolean).join(' · ') }),
            h('div', { className: 'ac-row-sub' }, a.id, ' · ', formatDateTime(a.answeredAt)))) }),
        decisions.length > 0 && h(LedgerLog, { title: t('plan.evidence'), count: decisions.length, time: decisions.at(-1).at,
          rows: () => decisions.slice().reverse().map((d,i) => h('li', { key: `${d.at}-${i}`, className: 'ac-row' },
            h('div', { className: 'ac-row-sub' }, `${d.owner} · ${t(`plan.${d.category}`)} · v${d.revision} · ${formatDateTime(d.at)}`),
            h(LedgerText, { t, value: d.reason }), h(LedgerText, { t, value: `${t('efficiency.evidence')} · ${d.evidence}` }))) }),
      )
    }

    function CreateForm({ t, name, onName, initial, onInitial, busy, error, onConfirm, onCancel, includeEfficiency, onIncludeEfficiency, grantAccess, onGrantAccess }) {
      return h('section', { className: 'ac-form' },
        h('h2', null, t('create.title')),
        h('p', null, t('create.hint')),
        h('div', { className: 'ac-fields', style: { marginBottom: 12 } }, h('textarea', { className: 'ac-input', rows: 3, value: initial, maxLength: 4000, disabled: busy, placeholder: t('map.capture'), 'aria-label': t('map.origin'), onChange: e => onInitial(e.target.value) })),
        h('label', { className: 'ac-access-consent' },
          h('input', { type: 'checkbox', checked: !!includeEfficiency, disabled: busy, onChange: e => onIncludeEfficiency(e.target.checked) }),
          h('span', null, h('b', null, t('create.efficiency')), h('span', null, t('create.efficiencyHint')))),
        !!includeEfficiency && h('label', { className: 'ac-access-consent' },
          h('input', { type: 'checkbox', checked: !!grantAccess, disabled: busy, onChange: e => onGrantAccess(e.target.checked) }),
          h('span', null, h('b', null, t('access.createConsent')), h('span', null, t('access.createHint')))),
        h('div', { className: 'ac-form-row' },
          h('input', {
            className: 'ac-input',
            type: 'text',
            value: name,
            placeholder: t('create.placeholder'),
            'aria-label': t('create.placeholder'),
            onChange: event => onName(event.target.value),
            onKeyDown: event => { if (event.key === 'Enter' && !busy) onConfirm() },
          }),
          h('button', { type: 'button', className: 'ac-btn primary', disabled: busy || (!!includeEfficiency && !grantAccess), onClick: onConfirm }, busy ? t('create.busy') : t('create.confirm')),
          h('button', { type: 'button', className: 'ac-btn', disabled: busy, onClick: onCancel }, t('create.cancel')),
        ),
        error ? h('div', { className: 'ac-error', style: { marginTop: '12px', marginBottom: 0 } }, `${t('create.failed')}: ${error}`) : null,
      )
    }

    function EfficiencyAccessDialog({ t, company, busy, error, onConfirm, onCancel }) {
      const scope = key => h('li', { key }, t(key))
      return h('div', { className: 'ac-modal-backdrop', onMouseDown: event => { if (event.target === event.currentTarget && !busy) onCancel() } },
        h('section', { className: 'ac-access-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('access.title') },
          h('h2', null, t('access.title')),
          h('p', null, `${company || ''} · ${t('access.intro')}`),
          h('div', { className: 'ac-access-repo' }, h('b', null, t('access.repoLabel')), h('a', { href: PLUGIN_REPOSITORY_URL, target: '_blank', rel: 'noopener noreferrer' }, PLUGIN_REPOSITORY_URL), h('div', { className: 'ac-row-sub' }, t('access.repoHint'))),
          h('ul', { className: 'ac-access-scopes' }, ['access.scopeRead', 'access.scopeWrite', 'access.scopePush', 'access.scopeDsh'].map(scope)),
          error && h('div', { role: 'alert', className: 'ac-error' }, error),
          h('div', { className: 'ac-actions' },
            h('button', { type: 'button', className: 'ac-btn primary', disabled: !!busy, onClick: onConfirm }, busy ? t('access.working') : t('access.confirm')),
            h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: onCancel }, t('access.cancel'))),
        ))
    }

    function ImportForm({ t, draft, onName, busy, error, onConfirm, onCancel }) {
      const summary = draft.summary
      const facts = [
        [t('import.positions'), summary.positions], [t('import.commissions'), summary.commissions],
        [t('import.milestones'), summary.milestones], [t('import.dated'), summary.dated],
        [t('import.iterations'), summary.iterations], [t('import.pending'), summary.pending], [t('import.filtered'), summary.filtered],
      ].filter(([, value]) => Number.isFinite(value))
      return h('section', { className: 'ac-form', role: 'region', 'aria-label': t('import.title') },
        h('h2', null, t('import.title')),
        h('p', null, t('import.hint')),
        h('div', { className: 'ac-row-sub' }, `${t('import.file')}：${draft.fileName}${draft.original ? ` · ${t('import.source')}：${draft.original}` : ''}`),
        h('div', { className: 'ac-refs' }, h('b', null, t('import.summary')), facts.map(([label, value]) => h('span', { key: label, className: 'ac-count' }, `${label} ${value}`))),
        summary.missing.length > 0 && h('p', { className: 'ac-row-sub' }, `${t('import.missing')}${summary.missing.join('、')}`),
        summary.legacy && h('p', { className: 'ac-warn', role: 'note' }, t('import.legacy')),
        h('div', { className: 'ac-form-row', style: { marginTop: 12 } },
          h('input', {
            className: 'ac-input', type: 'text', value: draft.name, maxLength: 80, disabled: busy,
            placeholder: t('import.nameLabel'), 'aria-label': t('import.nameLabel'),
            onChange: event => onName(event.target.value),
            onKeyDown: event => { if (event.key === 'Enter' && !busy) onConfirm() },
          }),
          h('button', { type: 'button', className: 'ac-btn primary', disabled: busy, onClick: onConfirm }, busy ? t('import.busy') : t('import.confirm')),
          h('button', { type: 'button', className: 'ac-btn', disabled: busy, onClick: onCancel }, t('import.cancel')),
        ),
        error && h('div', { role: 'alert', className: 'ac-error', style: { marginTop: 12, marginBottom: 0 } }, `${t('import.failed')}：${error}`),
      )
    }

    function UpdateControl({ t, lastUpdate }) {
      const [phase, setPhase] = React.useState('idle')
      const [info, setInfo] = React.useState(null)
      const [message, setMessage] = React.useState('')
      const alive = React.useRef(true)
      const timers = React.useRef([])
      React.useEffect(() => {
        alive.current = true
        return () => {
          alive.current = false
          for (const timer of timers.current) clearTimeout(timer)
          timers.current = []
        }
      }, [])
      const wait = ms => new Promise(resolve => { timers.current.push(setTimeout(resolve, ms)) })
      const fetchTimed = (url, options = {}, timeoutMs = 20000) => {
        const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(timeoutMs) : undefined
        return fetch(url, signal ? { ...options, signal } : options)
      }
      const reasonText = payload => {
        const key = `update.reason.${payload?.reasonCode || 'unknown'}`
        const translated = t(key)
        return translated === key ? t('update.reason.unknown') : translated
      }
      const check = async () => {
        setPhase('checking')
        setMessage('')
        try {
          const response = await fetchTimed('company/update-check', { headers: { accept: 'application/json' }, cache: 'no-store' }, 30000)
          const payload = await response.json().catch(() => null)
          if (!alive.current) return
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload?.error || `HTTP ${response.status}`)
          setInfo(payload)
          if (!payload.hasUpdate) setPhase('latest')
          else if (!payload.canUpdate) setPhase('blocked')
          else setPhase('available')
        } catch (error) {
          if (!alive.current) return
          setPhase('error')
          setMessage(String(error?.message || error))
        }
      }
      const isInstalled = async target => {
        try {
          const response = await fetchTimed('company/state', { headers: { accept: 'application/json' }, cache: 'no-store' }, 5000)
          const payload = await response.json().catch(() => null)
          return response.ok && payload?.ok === true && payload.pluginVersion === target
        } catch { return false }
      }
      const waitForInstalled = async target => {
        // GitHub HEAD timeouts on this network made one real update take 3m6s.
        const deadline = Date.now() + 300000
        while (alive.current && Date.now() < deadline) {
          await wait(1500)
          if (!alive.current) return false
          if (await isInstalled(target)) return true
        }
        return false
      }
      const finish = () => {
        if (!alive.current) return
        setPhase('installed')
        timers.current.push(setTimeout(() => { if (alive.current) window.location.reload() }, 900))
      }
      const update = async () => {
        const target = info?.latest
        if (!target) return
        setPhase('updating')
        setMessage('')
        let response = null
        let result = null
        let transportError = null
        try {
          response = await fetchTimed('company/update', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ version: target }),
          }, 300000)
          result = await response.json().catch(() => null)
        } catch (error) { transportError = error }
        if (!alive.current) return
        if (result && result.ok === false) {
          if (await isInstalled(target)) { finish(); return }
          if (!alive.current) return
          setPhase('error')
          setMessage(String(result.error || result.message || t('update.failed')))
          return
        }
        if (!response || !response.ok || !result || result.ok !== true) {
          // Replacing this plugin can drop its own HTTP response. Verify the installed version instead of assuming failure.
          setMessage(t('update.networkRetry'))
          const installed = await waitForInstalled(target)
          if (!alive.current) return
          if (installed) { finish(); return }
          setPhase('error')
          setMessage(transportError ? String(transportError.message || transportError) : (result?.error || `HTTP ${response?.status || '?'}`))
          return
        }
        if (result.upToDate) { setPhase('latest'); return }
        if (result.restartRequired) { setPhase('restart'); return }
        const installed = await waitForInstalled(target)
        if (!alive.current) return
        if (installed) finish()
        else { setPhase('error'); setMessage(t('update.verifyFailed')) }
      }
      const busy = phase === 'checking' || phase === 'updating' || phase === 'installed'
      const onClick = () => {
        if (phase === 'available') void update()
        else if (!busy) void check()
      }
      const ariaLabel = phase === 'available' ? t('update.updateTo').replace('{version}', info?.latest || '') : t('update.check')
      let buttonText = `v${clientVersion}`
      let icon = '↻'
      if (phase === 'available') { buttonText = `v${clientVersion} → v${info?.latest || '?'}`; icon = '↓' }
      else if (phase === 'checking') icon = '…'
      else if (phase === 'updating' || phase === 'installed') icon = '…'
      else if (phase === 'latest') icon = '✓'
      else if (phase === 'blocked' || phase === 'restart' || phase === 'error') icon = '↻'
      let status = ''
      let tone = ''
      if (phase === 'available') status = ''
      else if (phase === 'latest') status = t('update.latest')
      else if (phase === 'blocked') { status = reasonText(info || {}); tone = 'warn' }
      else if (phase === 'checking') { status = t('update.checking'); tone = 'info' }
      else if (phase === 'updating') { status = message || t('update.updatingHint'); tone = 'info' }
      else if (phase === 'installed') status = t('update.installed').replace('{version}', info?.latest || '')
      else if (phase === 'restart') { status = t('update.restartRequired').replace('{version}', info?.latest || ''); tone = 'info' }
      else if (phase === 'error') { status = t('update.failedShort').replace('{message}', message || t('update.failed')); tone = 'error' }
      // The HMR reload replaces this component, so a finished update must be
      // recognized from the Host's persisted status rather than local state.
      if (phase === 'idle' && lastUpdate) {
        if (lastUpdate.phase === 'updated' && lastUpdate.to === clientVersion) {
          status = t('update.lastUpdated').replace('{from}', lastUpdate.from || '?').replace('{to}', lastUpdate.to)
          tone = 'info'
        } else if (lastUpdate.phase === 'failed' && lastUpdate.from === clientVersion) {
          status = t('update.lastFailed').replace('{to}', lastUpdate.to || '?').replace('{message}', lastUpdate.message || t('update.failed'))
          tone = 'warn'
        } else if ((lastUpdate.phase === 'updating' || lastUpdate.phase === 'restart-required') && lastUpdate.from === clientVersion) {
          status = t('update.lastIncomplete').replace('{to}', lastUpdate.to || '?')
          tone = 'warn'
        }
      }
      if (phase === 'blocked' && info?.detail) status += ` (${info.detail})`
      return h('div', { className: 'ac-update' },
        h('button', {
          type: 'button',
          className: 'ac-version ac-version-button' + (phase === 'available' ? ' available' : ''),
          disabled: busy,
          onClick,
          title: ariaLabel,
          'aria-label': ariaLabel,
          'data-company-update': phase,
        }, h('span', null, buttonText), h('span', { className: 'ac-version-icon', 'aria-hidden': 'true' }, icon)),
        status && h('span', { className: `ac-update-status ${tone}`, role: tone === 'error' ? 'alert' : 'status' }, status),
      )
    }

    function Duty({entry,t,reload}) {
      const c=entry.company, r=c.partnerReview, f=c.ownerFeedback, policy=c.policy||{rules:{},revision:0}
      const l=(zh,en)=>t('board.gantt')==='任务甘特图'?zh:en
      const [draft,edit]=React.useState(''), [images,setImages]=React.useState([]), [error,fail]=React.useState(''), [saving,save]=React.useState(false)
      const sendKey=React.useRef(null), imageInput=React.useRef(null)
      const addImages=async incoming=>{
        const files=Array.from(incoming||[])
        if(!files.length) return
        let total=images.reduce((sum,image)=>sum+image.bytes,0), added=[], problem=''
        for(const file of files){
          if(images.length+added.length>=FEEDBACK_IMAGE_LIMIT){problem=`最多添加 ${FEEDBACK_IMAGE_LIMIT} 张图片`;break}
          if(!FEEDBACK_IMAGE_TYPES.has(file.type)){problem='仅支持 PNG、JPEG、WebP 或 GIF 图片';continue}
          if(file.size>FEEDBACK_IMAGE_BYTES){problem='单张图片不能超过 10 MB';continue}
          if(total+file.size>FEEDBACK_IMAGES_BYTES){problem='图片合计不能超过 24 MB';break}
          try{
            const value=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('read'));reader.onload=()=>resolve(String(reader.result||''));reader.readAsDataURL(file)})
            const match=/^data:([^;,]+);base64,(.+)$/s.exec(value), mediaType=match?.[1]||file.type, data=match?.[2]||''
            if(!FEEDBACK_IMAGE_TYPES.has(mediaType)||!data){problem='图片读取结果无效，请重新粘贴';continue}
            const ext=FEEDBACK_IMAGE_EXT[mediaType]
            added.push({id:`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`,name:(file.name||`粘贴图片-${images.length+added.length+1}.${ext}`).slice(0,120),mediaType,bytes:file.size,data})
            total+=file.size
          }catch{problem='图片读取失败，请重试'}
        }
        if(added.length){setImages(list=>[...list,...added]);sendKey.current=null}
        fail(problem)
      }
      const pasteImages=event=>{
        const items=Array.from(event.clipboardData?.items||[])
        let files=items.filter(item=>item.kind==='file'&&item.type.startsWith('image/')).map(item=>item.getAsFile()).filter(Boolean)
        if(!files.length) files=Array.from(event.clipboardData?.files||[]).filter(file=>String(file.type).startsWith('image/'))
        if(!files.length) return
        event.preventDefault(); void addImages(files)
      }
      const pickImages=event=>{const files=Array.from(event.target.files||[]);event.target.value='';void addImages(files)}
      const removeImage=id=>{setImages(list=>list.filter(image=>image.id!==id));sendKey.current=null}
      const send=async()=>{
        save(true); fail('')
        try {
          const clientId=sendKey.current||(sendKey.current=`feedback-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`)
          const payloadImages=images.map(({name,mediaType,data})=>({name,mediaType,data}))
          const res=await fetch('company/action',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'partner_feedback',dir:entry.dir,revision:f?.revision||0,message:draft,clientId,...(payloadImages.length?{images:payloadImages}:{})})})
          const result=await res.json()
          if(!res.ok||!result.ok) throw new Error(result.error||`HTTP ${res.status}`)
          const delivered=['sent','scheduled','duplicate'].includes(result.delivery)
          if(delivered){edit('');setImages([]);sendKey.current=null}
          reload()
          if(!delivered){
            fail((result.delivery==='paused'
              ?l('已保存；公司暂停中，反馈未发送到AI合伙人会话。','Saved. The company is paused, so feedback was not sent to the AI partner session.')
              :l('反馈已保存，但未送达AI合伙人会话。','Feedback was saved but not delivered to the AI partner session.'))+(result.error?' '+result.error:''))
          }
        } catch(e){fail(e.message)} finally {save(false)}
      }
      const jobs=c.commissions||[], milestones=c.plan?.milestones||[], now=Date.now()
      const blockedJobs=jobs.filter(j=>j.status==='blocked')
      const lateJobs=jobs.filter(j=>j.dueAt&&Date.parse(j.dueAt)<now&&!['done','paused','blocked'].includes(j.status))
      const blockedSteps=milestones.filter(m=>m.status==='blocked')
      const doneSteps=milestones.filter(m=>m.status==='done')
      const byDue=(a,b)=>(Date.parse(a.dueAt)||Infinity)-(Date.parse(b.dueAt)||Infinity)
      const activeSteps=milestones.filter(m=>m.status==='active').sort(byDue)
      const plannedSteps=milestones.filter(m=>m.status==='planned').sort(byDue)
      const lateSteps=milestones.filter(m=>!['done','blocked'].includes(m.status)&&Number.isFinite(Date.parse(m.dueAt))&&Date.parse(m.dueAt)<now)
      const current=blockedSteps.slice().sort(byDue)[0]||activeSteps[0]||plannedSteps[0]||null
      const openAsks=pendingAsks(c)
      const blockerLines=[
        ...blockedJobs.map(j=>`${l('委托阻塞','Blocked task')}：${j.title}`),
        ...blockedSteps.map(m=>`${l('里程碑阻塞','Blocked milestone')}：${m.title}`),
        ...lateJobs.map(j=>`${l('任务逾期','Overdue task')}：${j.title}`),
        ...lateSteps.map(m=>`${l('里程碑逾期','Overdue milestone')}：${m.title}`),
        ...(openAsks.length?[`${l('待你拍板','Awaiting your decision')} ${openAsks.length} ${l('项','items')}`]:[]),
      ]
      const hasBlocker=blockerLines.length>0
      const oneLine=value=>String(value||'').replace(/\s+/g,' ').trim()
      const preview=(value,max=92)=>{
        const source=oneLine(value), first=(source.split(/[。！？!?]/)[0]||source).trim()||source
        return first.length>max?first.slice(0,max-1)+'…':first
      }
      const statusLabel=m=>m.status==='planned'?l('计划中','Planned'):t('map.'+m.status)
      const counts=[blockedJobs.length&&`${l('委托阻塞','blocked tasks')} ${blockedJobs.length}`,blockedSteps.length&&`${l('里程碑阻塞','blocked milestones')} ${blockedSteps.length}`,lateJobs.length&&`${l('任务逾期','overdue tasks')} ${lateJobs.length}`,lateSteps.length&&`${l('里程碑逾期','overdue milestones')} ${lateSteps.length}`,openAsks.length&&`${l('待你拍板','awaiting decision')} ${openAsks.length}`].filter(Boolean)
      const blockerSummary=hasBlocker?counts.join(' · '):''
      const blockerDetail=hasBlocker?blockerLines.join('\n'):l('暂无已登记卡点','No blockers reported')
      const reviewRow=(label,value)=>{
        const source=oneLine(value)||l('未填写','Not provided')
        return h('details',{className:'ac-duty-review-row'},
          h('summary',null,h('b',null,label),h('span',{className:'ac-duty-preview'},preview(source,112)),h('span',{className:'ac-duty-chev','aria-hidden':'true'},'▾')),
          h('div',{className:'ac-duty-full'},source))
      }
      const progress=`${doneSteps.length}/${milestones.length}${l(' 个里程碑完成',' milestones done')}`
      const stepText=current?`${current.title} · ${statusLabel(current)}${current.dueAt?' · '+formatDateTime(current.dueAt):''}`:milestones.length?l('全部里程碑已完成','All milestones done'):l('尚未填写里程碑','No milestones yet')
      const blockerRow=h('details',{className:'ac-duty-review-row ac-duty-check '+(hasBlocker?'has-block':'has-clear')},
        h('summary',null,h('b',null,l('当前卡点','Blockers')),
          h('span',{className:'ac-duty-preview'},h('span',{className:'ac-duty-state'},h('i',{'aria-hidden':'true'}),hasBlocker?l('有卡点','Blocked'):l('暂无卡点','Clear')),blockerSummary?' '+preview(blockerSummary,100):''),
          h('span',{className:'ac-duty-chev','aria-hidden':'true'},'▾')),
        h('div',{className:'ac-duty-full'},blockerDetail))
      const planRow=h('details',{className:'ac-duty-review-row ac-duty-plan-row'},
        h('summary',null,h('b',null,l('计划进度','Plan progress')),
          h('span',{className:'ac-duty-preview'},progress,stepText?' → '+preview(stepText,112):''),
          h('span',{className:'ac-duty-chev','aria-hidden':'true'},'▾')),
        h('div',{className:'ac-duty-full'},h('div',null,progress),
          stepText&&h('div',{className:'ac-duty-step'+(current?.status==='blocked'?' is-blocked':'')},stepText),
          h('div',{className:'ac-duty-meta'},`${l('进行中','Active')} ${activeSteps.length} · ${l('计划中','Planned')} ${plannedSteps.length} · ${l('受阻','Blocked')} ${blockedSteps.length}`)))
      const categories=Object.keys(policy.rules||{})
      const direct=categories.filter(k=>policy.rules[k]==='ai').map(k=>t(`short.${k}`))
      const askFirst=categories.filter(k=>policy.rules[k]==='human').map(k=>t(`short.${k}`))
      const feedback=h('div',{className:'ac-duty-feedback'},
        h('div',{className:'ac-feedback-form'},
          h('textarea',{className:'ac-feedback-input',rows:2,maxLength:800,value:draft,disabled:saving,'aria-label':l('给AI合伙人反馈','Feedback for the AI partner'),placeholder:l('调整优先级、提出问题或要求下一步；可直接粘贴图片…','Set a priority, ask a question or request next steps; paste images here…'),onChange:e=>{sendKey.current=null;edit(e.target.value)},onPaste:pasteImages}),
          h('div',{className:'ac-feedback-tools'},
            h('button',{type:'button',className:'ac-btn',disabled:saving,onClick:()=>imageInput.current?.click()},l('添加图片','Add images')),
            h('span',{className:'ac-feedback-help'},l('可直接粘贴图片（最多 9 张、单张≤10 MB），与文字一起发送到 AI 合伙人会话。公司暂停时只保存，不发送。','Paste images (up to 9, 10 MB each); they are sent with the text to the AI partner session. Saved only while paused.')),
            h('button',{type:'button',className:'ac-btn primary',disabled:saving||(!draft.trim()&&!images.length),onClick:send},saving?'…':l('提交反馈','Send'))),
          h('input',{ref:imageInput,type:'file',accept:'image/png,image/jpeg,image/webp,image/gif',multiple:true,style:{display:'none'},onChange:pickImages})),
        images.length>0&&h('div',{className:'ac-feedback-attachments','aria-label':l('待发送图片','Images to send')},images.map(image=>h('div',{key:image.id,className:'ac-feedback-attachment'},
          h('img',{src:`data:${image.mediaType};base64,${image.data}`,alt:image.name}),h('span',null,image.name),
          h('button',{type:'button',onClick:()=>removeImage(image.id),'aria-label':`${l('移除图片','Remove image')} ${image.name}`},'×')))),
        error&&h('div',{role:'alert',className:'ac-feedback-error'},error))
      return h('div',{className:'ac-duty'},
        h('div',{className:'ac-duty-head'},h('b',null,t('board.duty')),
          h('span',{className:'ac-duty-meta'},l('复盘间隔 ','Review every '),Math.round((c.plan?.reviewEverySeconds||600)/60),' min')),
        feedback,
        h('div',{className:'ac-duty-notes ac-duty-checks'},blockerRow,planRow),
        r?h('section',{className:'ac-duty-review'},
          h('div',{className:'ac-duty-review-head'},h('b',null,l('最近复盘','Latest review')),h('time',{dateTime:r.at},formatDateTime(r.at))),
          h('div',{className:'ac-duty-notes'},reviewRow(l('复盘结果','Reported results'),r.result),reviewRow(l('目标差距','Gaps to target'),r.gap),reviewRow(l('下一步','Next steps'),r.next))):
          h('div',{className:'ac-duty-review ac-row-sub'},l('暂无复盘回报','No review yet')),
        h('div',{className:'ac-duty-rules'},
          h('div',{className:'ac-duty-rules-head'},h('b',null,l('合伙人判断规则','Partner decision rules')),h('span',{className:'ac-duty-meta'},`v${policy.revision}`)),
          h('dl',null,
            h('div',null,h('dt',null,l('可直接拍板','Decide directly')),h('dd',null,l('在已确认目标与既定验收标准内，调整计划、排期、分工和资源，按标准验收交付；可开新岗位、启动子代理或后台进程','Within the approved goal and acceptance standard, adjust plans, scheduling, assignments and resources, accept deliverables against that standard; open positions and start subagent or background processes'),direct.length?' · '+direct.join('、'):'', '。',t('plan.scope'))),
            h('div',null,h('dt',null,l('先请你拍板','Ask you first')),h('dd',null,t('plan.fixed'),askFirst.length?' '+l('当前须你判断：','Currently yours: ')+askFirst.join('、'):'')))),
        entry.context&&c.policy&&h('details',{className:'ac-duty-admin'},h('summary',null,l('目标、验收与历史记录','Goals, acceptance & history')),h(PlanCard,{entry,t})))
    }

    function WorkBoard({c,t,view,roleFor,onSelect,onRefresh}) {
      const l=(zh,en)=>t('board.gantt')==='任务甘特图'?zh:en
      const p=c.plan||{}, ms=p.milestones||[], jobs=c.commissions||[], now=Date.now()
      const pad=n=>String(n).padStart(2,'0')
      const day=n=>{const d=new Date(n); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
      const clock=n=>{const d=new Date(n); return `${pad(d.getHours())}:${pad(d.getMinutes())}`}
      const clip=(value,max)=>{const text=String(value||'').replace(/\s+/g,' ').trim(); return text.length>max?text.slice(0,max-1)+'…':text}
      const scrollBox=React.useRef(null), nowMark=React.useRef(null)
      const goToday=(smooth=false)=>{
        const box=scrollBox.current, mark=nowMark.current
        if(!box||!mark) return
        const target=box.scrollLeft+mark.getBoundingClientRect().left-box.getBoundingClientRect().left+mark.getBoundingClientRect().width/2-box.clientWidth/2
        if(typeof box.scrollTo==='function') box.scrollTo({left:Math.max(0,target),behavior:smooth?'smooth':'auto'})
        else box.scrollLeft=Math.max(0,target)
      }
      React.useEffect(()=>{
        if(view!=='timeline'&&view!=='gantt') return
        goToday(false)
      },[view])
      const rows=jobs.map(j=>{
        const start=Date.parse(j.startAt||j.createdAt), due=Date.parse(j.dueAt), done=Date.parse(j.completedAt)
        const end=Number.isFinite(due)?due:Number.isFinite(done)?done:Number.isFinite(Date.parse(j.updatedAt))?Date.parse(j.updatedAt):start
        return {j,start,end,due,late:Number.isFinite(due)&&due<now&&!['done','paused'].includes(j.status)}
      })
      const planned=Boolean(p.summary||ms.length), planStart=Date.parse(p.startAt), planEnd=Date.parse(p.endAt)
      const header=h('div',{className:'ac-duty'},
        h('div',{className:'ac-board-head'},h('b',null,view==='timeline'?t('board.timeline'):t('board.gantt')),
          h('span',{className:'ac-row-sub'},l('委托完成 ','Tasks done '),jobs.filter(j=>j.status==='done').length,'/',jobs.length,' · ',l('逾期 ','Overdue '),rows.filter(r=>r.late).length),
          h('div',{className:'ac-board-actions'},
            view!=='map'&&h('button',{type:'button',className:'ac-doclink ac-today-btn',onClick:()=>goToday(true),title:l('定位到今天','Go to today')},'◎ '+l('今天','Today')),
            h('button',{type:'button',className:'ac-doclink',onClick:onRefresh,title:l('立即刷新台账与排期','Reload ledger and schedule now')},'↻ '+l('刷新','Refresh')))))
      const legend=items=>h('div',{className:'ac-legend ac-chart-legend'},items.map(([cls,text])=>h('span',{key:text,className:'ac-legend-item'},h('i',{className:'ac-swatch '+cls}),text)))
      if(view==='timeline') {
        const events=[]
        const add=(at,kind,title,detail,job)=>{
          const time=typeof at==='number'?at:Date.parse(at)
          if(Number.isFinite(time)) events.push({time,kind,title,detail,job})
        }
        for(const j of jobs){
          const role=roleFor(j).name
          add(j.createdAt,'created',j.title,`${role} · ${l('委托建立','Created')}`,j)
          if(j.updatedAt&&j.updatedAt!==j.createdAt&&!j.completedAt) add(j.updatedAt,'updated',j.title,`${role} · ${l('最近更新','Last update')}${j.progress?' · '+clip(j.progress,48):''}`,j)
          if(j.completedAt) add(j.completedAt,'completed',j.title,`${role} · ${l('已完成','Completed')}${j.evidence?' · '+clip(j.evidence,40):''}`,j)
          if(j.status!=='done') add(j.dueAt,'due',j.title,`${role} · ${rows.find(r=>r.j===j).late?l('已逾期','Overdue'):l('计划中','Planned')}`,j)
        }
        for(const m of ms) add(m.dueAt,'milestone',m.title,`${roleFor(m).name} · ${m.status==='planned'?l('计划中','Planned'):t('map.'+m.status)}${m.note?' · '+clip(m.note,48):''}`)
        for(const r of c.reviewLog||[]) add(r.at,'review',r.result,`${l('差距：','Gap: ')}${r.gap} · ${l('下一步：','Next: ')}${r.next}`)
        const activeJobs=jobs.filter(j=>['active','blocked'].includes(j.status))
        const progressJobs=activeJobs.filter(j=>String(j.progress||j.next||'').trim()).sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt)))
        const todayFocus=progressJobs.find(j=>day(Date.parse(j.updatedAt||j.createdAt))===day(now))||progressJobs[0]
        const todayProgress=todayFocus ? (todayFocus.progress||todayFocus.next||todayFocus.title) : (c.partnerReview?.next||l('今日暂无在办待办','No active todo for today'))
        const todayDetail=todayFocus?`${roleFor(todayFocus).name} · ${todayFocus.title} · ${clip(todayProgress,180)}`:l('今日暂无在办待办','No active todo for today')
        add(now,'now',clip(todayProgress,48),todayDetail,todayFocus)
        events.sort((a,b)=>a.time-b.time)
        const count=events.length, cardW=138, cardH=82, cardTop=22, gap=16, pad=24
        const natural=pad*2+count*cardW+Math.max(0,count-1)*gap
        const width=Math.max(900,natural), span=width-pad*2-cardW, axisY=150, height=214
        const xAt=i=>count<=1?width/2:pad+cardW/2+span*i/(count-1)
        const wrap=(value,limit=10.4)=>{
          const chars=Array.from(String(value||'').replace(/\s+/g,' ').trim())
          const lines=[]; let line='', units=0
          for(const ch of chars){
            const size=ch.charCodeAt(0)<128?.55:1
            if(units+size>limit){
              if(lines.length===1){line=line.replace(/.$/,'…'); break}
              lines.push(line); line=''; units=0
            }
            line+=ch; units+=size
          }
          if(line&&lines.length<2) lines.push(line)
          return lines.slice(0,2)
        }
        const kindLabel={created:l('建立','Created'),updated:l('更新','Updated'),completed:l('完成','Completed'),due:l('截止','Due'),milestone:l('里程碑','Milestone'),review:l('复盘','Review'),now:l('今日待办','Today’s todo')}
        const chart=h('svg',{className:'ac-chart ac-timeline',viewBox:`0 0 ${width} ${height}`,style:{width:width+'px'},role:'group','aria-label':t('board.timeline')},
          count>1&&h('line',{x1:xAt(0),y1:axisY,x2:xAt(count-1),y2:axisY,className:'ac-tl-axis'}),
          events.map((e,i)=>{
            const cx=xAt(i), left=cx-cardW/2, clickable=Boolean(e.job&&onSelect), lines=wrap(e.title)
            const activate=()=>e.job&&onSelect&&onSelect(e.job)
            const attrs={key:e.kind+'-'+e.time+'-'+i,className:'ac-tl-event '+('ac-kind-'+e.kind),ref:e.kind==='now'?nowMark:null}
            if(clickable) Object.assign(attrs,{role:'button',tabIndex:0,style:{cursor:'pointer'},onClick:activate,onKeyDown:ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate()}},'aria-label':`${kindLabel[e.kind]} · ${e.title} · ${day(e.time)} ${clock(e.time)}`})
            return h('g',attrs,h('title',null,`${kindLabel[e.kind]} · ${e.title} · ${e.detail} · ${day(e.time)} ${clock(e.time)}`),
              h('rect',{x:left,y:cardTop,width:cardW,height:cardH,rx:9,className:'ac-tl-card'}),
              h('text',{x:left+10,y:cardTop+18,className:'ac-chart-kind'},kindLabel[e.kind]),
              lines.map((line,j)=>h('text',{key:j,x:left+10,y:cardTop+40+j*15,className:'ac-chart-card-title'},line)),
              h('line',{x1:cx,y1:cardTop+cardH,x2:cx,y2:axisY,className:'ac-tl-link'}),
              h('circle',{cx,cy:axisY,r:e.kind==='now'?7:5,className:'ac-tl-dot'}),
              h('text',{x:cx,y:axisY+24,textAnchor:'middle',className:'ac-chart-time'},e.kind==='now'?l('今天','Today'):day(e.time).slice(5)),
              h('text',{x:cx,y:axisY+40,textAnchor:'middle',className:'ac-chart-time'},clock(e.time)))
          }))
        return h('div',null,header,
          h('div',{className:'ac-board-scroll ac-timeline-scroll',ref:scrollBox},events.length?chart:l('暂无时间线事件','No timeline events')))
      }
      const DAY=86400000
      const dates=[now,...(planned?[planStart,planEnd]:[]),...rows.flatMap(r=>[r.start,r.end]),...ms.map(m=>Date.parse(m.dueAt))].filter(Number.isFinite)
      let lo=Math.min(...dates), hi=Math.max(...dates)
      if(hi<=lo) hi=lo+DAY
      const padTime=Math.max((hi-lo)*.025,15*60000)
      lo-=padTime; hi+=padTime
      const span=hi-lo, spanHours=span/3600000
      const width=Math.max(900,Math.min(24000,Math.ceil(spanHours*3)))
      const padX=28, plotW=width-padX*2
      const x=n=>padX+(n-lo)/span*plotW
      const tickSteps=[15*60000,30*60000,3600000,2*3600000,3*3600000,6*3600000,12*3600000,DAY,2*DAY,3*DAY,7*DAY,14*DAY,30*DAY,90*DAY,180*DAY,365*DAY]
      const tickStep=tickSteps.find(step=>step/span*plotW>=56)||tickSteps[tickSteps.length-1]
      const ticks=[]
      if(tickStep>=DAY){
        const cursor=new Date(lo); cursor.setHours(0,0,0,0); if(cursor.getTime()<lo) cursor.setDate(cursor.getDate()+1)
        const dayStep=Math.max(1,Math.round(tickStep/DAY))
        while(cursor.getTime()<=hi&&ticks.length<500){ticks.push(cursor.getTime()); cursor.setDate(cursor.getDate()+dayStep)}
      }else{
        let cursor=Math.ceil(lo/tickStep)*tickStep
        while(cursor<=hi&&ticks.length<500){ticks.push(cursor); cursor+=tickStep}
      }
      if(!ticks.length) ticks.push(lo,hi)
      const axisLabel=n=>tickStep<DAY||span<4*DAY?`${day(n).slice(5)} ${clock(n)}`:span>180*DAY?day(n):day(n).slice(5)
      const rowH=46, top=38, height=top+(rows.length+ms.length)*rowH
      const rowClass=(r)=>r.late||r.j.status==='blocked'?'ac-bar-error':r.j.status==='done'?'ac-bar-success':r.j.status==='paused'?'ac-bar-muted':'ac-bar-brand'
      const renderRow=(key,y,job)=>{const cy=y+rowH/2; return job&&h('g',{
        key:key,className:'ac-chart-row',role:'button',tabIndex:0,style:{cursor:'pointer'},
        'aria-label':`${job.j.title} · ${roleFor(job.j).name} · ${t('map.'+job.j.status)} · ${Number.isFinite(job.start)?day(job.start)+' '+clock(job.start):l('未排期','Unscheduled')} → ${Number.isFinite(job.due)?day(job.due)+' '+clock(job.due):l('未排期','Unscheduled')}`,
        onClick:()=>onSelect&&onSelect(job.j),onKeyDown:ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();onSelect&&onSelect(job.j)}},
      },
        h('title',null,`${job.j.title} · ${roleFor(job.j).name} · ${t('map.'+job.j.status)} · ${l('开始','Start')} ${Number.isFinite(job.start)?day(job.start)+' '+clock(job.start):l('未排期','Unscheduled')} · ${l('截止','Due')} ${Number.isFinite(job.due)?day(job.due)+' '+clock(job.due):l('未排期','Unscheduled')}${job.late?' · '+l('已逾期','Overdue'):''}`),
        h('rect',{x:0,y,width,height:rowH,className:'ac-chart-hit'}),
        Number.isFinite(job.start)&&Number.isFinite(job.end)&&(Number.isFinite(job.due)
          ? h('rect',{x:Math.min(x(job.start),x(job.due)),y:cy-7,width:Math.max(4,Math.abs(x(job.due)-x(job.start))),height:14,rx:4,className:'ac-bar '+rowClass(job)})
          : h('line',{x1:x(Math.min(job.start,job.end)),x2:x(Math.max(job.start,job.end)),y1:cy,y2:cy,className:'ac-record-seg '+rowClass(job)})),
        Number.isFinite(job.done)&&Number.isFinite(job.due)&&job.done>=lo&&job.done<=hi&&h('circle',{cx:x(job.done),cy,r:3.5,className:'ac-actual-dot'},h('title',null,`${l('实际完成','Completed')} ${day(job.done)} ${clock(job.done)}`)),
        h('line',{x1:0,y1:y+rowH,x2:width,y2:y+rowH,className:'ac-chart-line'}))}
      const marks=ms.map((m,i)=>{
        const y=top+rows.length*rowH+i*rowH, cy=y+rowH/2, due=Date.parse(m.dueAt), state=m.status==='done'?'ac-ms-success':m.status==='blocked'?'ac-ms-error':'ac-ms-plan'
        return h('g',{key:'ms-'+m.id,className:'ac-chart-row'},
          h('title',null,`${m.title} · ${roleFor(m).name} · ${m.status==='planned'?l('计划中','Planned'):t('map.'+m.status)} · ${Number.isFinite(due)?day(due)+' '+clock(due):l('未排期','Unscheduled')}${m.note?' · '+m.note:''}`),
          h('rect',{x:0,y,width,height:rowH,className:'ac-chart-hit'}),
          Number.isFinite(due)&&h('path',{d:`M ${x(due)} ${cy-7} L ${x(due)+7} ${cy} L ${x(due)} ${cy+7} L ${x(due)-7} ${cy} Z`,className:'ac-ms-dot '+state}),
          h('line',{x1:0,y1:y+rowH,x2:width,y2:y+rowH,className:'ac-chart-line'}))
      })
      const chart=h('svg',{className:'ac-chart ac-gantt-chart',viewBox:`0 0 ${width} ${height}`,style:{width:width+'px',height:height+'px'},role:'group','aria-label':t('board.gantt')},
        planned&&Number.isFinite(planStart)&&Number.isFinite(planEnd)&&x(planEnd)>x(planStart)&&h('rect',{x:x(planStart),y:30,width:x(planEnd)-x(planStart),height:height-38,className:'ac-plan-span'},h('title',null,`${l('计划区间','Plan range')} ${day(planStart)} ${clock(planStart)} → ${day(planEnd)} ${clock(planEnd)}`)),
        ticks.map((tick,i)=>h('g',{key:tick+'i'+i},h('line',{x1:x(tick),y1:30,x2:x(tick),y2:height,className:'ac-chart-grid'}),h('text',{x:x(tick),y:20,textAnchor:'middle',className:'ac-chart-tick'},axisLabel(tick)))),
        h('line',{x1:padX,y1:30,x2:width-padX,y2:30,className:'ac-chart-axis'}),
        rows.map((job,i)=>renderRow(job.j.id,top+i*rowH,job)),
        marks,
        h('line',{x1:x(now),y1:30,x2:x(now),y2:height,className:'ac-today-line'},h('title',null,`${l('今天','Today')} ${day(now)} ${clock(now)}`)),
        h('circle',{ref:nowMark,cx:x(now),cy:30,r:3.5,className:'ac-today-dot'},h('title',null,`${l('今天','Today')} ${day(now)} ${clock(now)}`)))
      const taskMeta=job=>`${roleFor(job.j).name} · ${t('map.'+job.j.status)}${job.late?' · '+l('逾期','Late'):''} · ${Number.isFinite(job.due)?l('截止 ','Due ')+day(job.due).slice(5)+' '+clock(job.due):l('未排期','Unscheduled')}`
      const taskLabels=rows.map(job=>{
        const label=`${job.j.title} · ${taskMeta(job)}`
        return h('button',{key:'label-'+job.j.id,type:'button',className:'ac-gantt-label',title:label,'aria-label':label,onClick:()=>onSelect&&onSelect(job.j)},h('b',null,job.j.title),h('small',null,taskMeta(job)))
      })
      const milestoneLabels=ms.map(m=>{
        const due=Date.parse(m.dueAt), meta=`${roleFor(m).name} · ${m.status==='planned'?l('计划中','Planned'):t('map.'+m.status)} · ${Number.isFinite(due)?day(due).slice(5)+' '+clock(due):l('未排期','Unscheduled')}`, label=`${m.title} · ${meta}`
        return h('div',{key:'mslabel-'+m.id,className:'ac-gantt-label ac-gantt-milestone-label',title:label},h('b',null,'◆ '+m.title),h('small',null,meta))
      })
      const board=h('div',{className:'ac-gantt-board'},
        h('div',{className:'ac-gantt-labels'},
          h('div',{className:'ac-gantt-label-head'},l('任务 / 里程碑','Tasks / milestones')),
          taskLabels,milestoneLabels),
        h('div',{className:'ac-gantt-plot-scroll',ref:scrollBox,tabIndex:0,role:'region','aria-label':l('甘特图时间轴，可左右滑动','Gantt timeline, scroll horizontally')},chart))
      return h('div',null,header,
        !rows.length&&!ms.length?h('div',{className:'ac-row-sub'},l('暂无任务或里程碑','No tasks or milestones')):board,
        legend([['bar-brand',l('排期','Scheduled')],['dashed',l('未排期记录','Unscheduled record')],['milestone',l('里程碑','Milestone')],['error',l('逾期 / 阻塞','Overdue / blocked')],['today',l('今天','Today')]]),
        planned&&h('details',{className:'ac-plan-details'},
          h('summary',null,l('查看总计划','View plan summary')),
          h('div',{className:'ac-plan-detail-body'},h('time',null,`${day(planStart)} ${clock(planStart)} → ${day(planEnd)} ${clock(planEnd)}`),h('p',null,p.summary||l('计划摘要未填写','Plan summary not provided')))))
    }

    function CompanyPage(props) {
      const t = props.t
      const [state, reload] = useCompanyState(3000)
      const now = useNow(15000)
      const [busy, setBusy] = React.useState('')
      const [actionError, setActionError] = React.useState('')
      const [selectedDir, setSelectedDir] = React.useState(null)
      const [creating, setCreating] = React.useState(false)
      const [createName, setCreateName] = React.useState('')
      const [initial, setInitial] = React.useState('')
      const [createEfficiency, setCreateEfficiency] = React.useState(true)
      const [review, setReview] = React.useState(null)
      const [download, setDownload] = React.useState(null)
      const [creatingBusy, setCreatingBusy] = React.useState(false)
      const [createError, setCreateError] = React.useState('')
      const [createGrant, setCreateGrant] = React.useState(false)
      const [accessRequest, setAccessRequest] = React.useState(null)
      const [accessError, setAccessError] = React.useState('')
      const [pendingImport, setPendingImport] = React.useState(null)
      const [importBusy, setImportBusy] = React.useState(false)
      const [importError, setImportError] = React.useState('')
      const [askBusy, setAskBusy] = React.useState({})
      const [toolApprovalBusy, setToolApprovalBusy] = React.useState({})
      const submitted = React.useRef(new Set())
      const toolApprovalSubmitted = React.useRef(new Set())
      const lastPress = React.useRef(null)
      const [receipts, setReceipts] = React.useState([])
      const dismiss = key => setReceipts(list => list.filter(item => item.key !== key))
      React.useEffect(() => {
        setReceipts(list => {
          const live = list.filter(item => now - item.createdAt < RECEIPT_TTL_MS)
          return live.length === list.length ? list : live
        })
      }, [now])

      const data = state.data
      const companies = (data && data.companies) || []
      const selected = companies.find(entry => entry.dir === selectedDir) || companies.find(entry => pendingAsks(entry.company).length) || companies[0] || null
      React.useEffect(() => { if (selected) setSelectedDir(selected.dir) }, [selected?.dir])

      const runAction = async (action, target = selected) => {
        if (!target) return
        setBusy(action)
        setActionError('')
        try {
          const response = await fetch('company/action', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ dir: target.dir, action, workspaceId:target.workspaceId, ...(action === 'resume' && target.company.needsHandoff && review?.dir === target.dir ? review : {}) }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error((payload && payload.error) || `HTTP ${response.status}`)
          if (action === 'export_pack') {
            const url = URL.createObjectURL(new Blob([JSON.stringify(payload.pack)], { type:'application/json' }))
            const link = document.createElement('a')
            link.href = url
            link.download = `${target.company.name.replace(/[^\p{L}\p{N}_-]/gu,'_')}.company.json`
            link.click()
            setTimeout(() => URL.revokeObjectURL(url), 30000)
            const packed = JSON.parse(payload.pack.files[0].content)
            const lost = target.company.commissions.reduce((n,j) => {
              const out = packed.commissions.find(k => k.id === j.id)
              return n + ['progress','source','next','evidence'].filter(k => j[k] && !out?.[k]).length
            },0)
            const retained = new Set((packed.efficiency?.iterations || []).filter(i => i.evidence).map(i => i.id))
            const lessons = (target.company.efficiency?.iterations || []).filter(i => i.verdict !== 'running' && i.evidence && !retained.has(i.id)).length
            setDownload({dir:target.dir,name:link.download,filtered:payload.pack.inventory.redactedLines,missing:payload.pack.inventory.missing,lost,lessons})
            return
          }
          setReview(null)
          if (action === 'pause' || action === 'resume') setSelectedDir(target.dir)
          reload()
        } catch (error) {
          const message = `${t('error.action')}: ${String(error && error.message ? error.message : error)}`
          if (action === 'export_pack') setDownload({dir:target.dir,error:message})
          else setActionError(message)
        } finally {
          setBusy('')
        }
      }

      const answerAsk = async (ask, answer, option, event, images = []) => {
        const key = `${selected.dir}/${ask.id}`
        if ((!answer && !images.length) || submitted.current.has(key)) return
        // A fast reply can collapse the row under a double click. Never let
        // the second press submit a different question at the same position.
        if (event.detail) {
          const last = lastPress.current
          if (last && event.timeStamp-last.at < 500 && Math.hypot(event.clientX-last.x,event.clientY-last.y) < 12) return
          lastPress.current = { at:event.timeStamp, x:event.clientX, y:event.clientY }
        }
        submitted.current.add(key)
        setAskBusy(old => ({ ...old, [key]: option ? answer : true }))
        dismiss(key)
        const receipt = (text, error) => setReceipts(list => [...list, { key, dir:selected.dir, text, error, createdAt:Date.now() }])
        try {
          const response = await fetch('company/action', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ dir: selected.dir, action: 'answer_ask', askId: ask.id, answer, option, ...(images.length ? { images } : {}) }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error((payload && payload.error) || `HTTP ${response.status}`)
          const status = payload.delivery || 'failed'
          const label = answer || t('ask.imageOnly').replace(/[（）()]/g, '')
          const imageLabel = images.length ? ` · ${t('ask.imageCount').replace('{count}', String(images.length))}` : ''
          receipt(`${t('map.replied')}：${label}${imageLabel} · ${t(`ask.${status}`)} · ${ask.id}`, ['unbound','failed'].includes(status))
          companyEvents.dispatchEvent(new Event('answered'))
        } catch (error) {
          submitted.current.delete(key)
          setAskBusy(old => ({ ...old, [key]: false }))
          receipt(`${ask.id} · ${error.message}`, true)
          reload()
        }
      }

      const answerToolApproval = async (approval, decision) => {
        if (toolApprovalSubmitted.current.has(approval.id)) return
        toolApprovalSubmitted.current.add(approval.id)
        setToolApprovalBusy(old => ({ ...old, [approval.id]: decision }))
        setActionError('')
        const receiptKey = `tool/${approval.id}`
        const receipt = (text, error) => setReceipts(list => [...list, { key: receiptKey, dir: selected.dir, text, error, createdAt: Date.now() }])
        try {
          const response = await fetch('company/action', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ dir: selected.dir, action: 'answer_tool_approval', approvalId: approval.id, decision }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error((payload && payload.error) || `HTTP ${response.status}`)
          receipt(t(decision === 'allowed-once' ? 'toolApproval.receiptAllowed' : 'toolApproval.receiptRejected').replace('{tool}', approval.toolName), false)
          companyEvents.dispatchEvent(new Event('answered'))
          reload()
        } catch (error) {
          toolApprovalSubmitted.current.delete(approval.id)
          receipt(`${approval.toolName} · ${String(error?.message || error)}`, true)
          reload()
        } finally {
          setToolApprovalBusy(old => { const next = { ...old }; delete next[approval.id]; return next })
        }
      }

      const submitCreate = async () => {
        const name = createName.trim() || '我的 AI 公司'
        if (createEfficiency && !createGrant) { setCreateError(t('access.required')); return }
        setCreatingBusy(true)
        setCreateError('')
        try {
          const response = await fetch('company/prepare', {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({ name, initialRequest: initial, includeEfficiency: createEfficiency, grantEfficiencyMaintenance: createEfficiency && createGrant }),
          })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error((payload && payload.error) || `HTTP ${response.status}`)
          setSelectedDir(payload.dir)
          reload()
          await props.openSession(payload.partner)
          setCreating(false)
          setCreateName('')
          setInitial('')
          setCreateGrant(false)
          setCreateEfficiency(true)
        } catch (error) {
          setCreateError(String(error && error.message ? error.message : error))
        } finally {
          setCreatingBusy(false)
        }
      }

      const grantEfficiencyAccess = async () => {
        if (!accessRequest || busy) return
        setBusy('efficiency_access'); setAccessError(''); setActionError('')
        try {
          const response = await fetch('company/action', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ dir: accessRequest.dir, action: 'efficiency_access', confirmed: true }) })
          const payload = await response.json().catch(() => null)
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload?.error || `HTTP ${response.status}`)
          setAccessRequest(null)
          reload()
          if (payload.created && payload.sessionId) await props.openSession(payload.sessionId)
        } catch (error) {
          const message = `${t('access.failed')}: ${String(error?.message || error)}`
          setAccessError(message); setActionError(message)
        } finally { setBusy('') }
      }

      const importCompany = async event => {
        const input = event.currentTarget
        const file = input.files?.[0]
        if (!file) return
        setActionError(''); setImportError('')
        try {
          if (file.size > 12 * 1024 * 1024) throw new Error(t('import.tooLarge'))
          let pack
          try { pack = JSON.parse(await file.text()) } catch { throw new Error(t('import.invalid')) }
          if (!pack || pack.format !== 'agent-company' || pack.version !== 1 || !Array.isArray(pack.files)) throw new Error(t('import.invalid'))
          if (pack.inventory?.schema !== undefined && pack.inventory?.schema !== 2) throw new Error(t('import.unsupported'))
          const ledgerFile = pack.files.find(item => item?.path === '.company/company.json' && typeof item.content === 'string')
          if (!ledgerFile) throw new Error(t('import.invalid'))
          let ledger
          try { ledger = JSON.parse(ledgerFile.content) } catch { throw new Error(t('import.invalid')) }
          const original = typeof ledger?.name === 'string' ? ledger.name.trim() : ''
          const inventory = pack.inventory || {}, commissions = Array.isArray(ledger?.commissions) ? ledger.commissions : []
          const countOf = (value, fallback) => Number.isFinite(value) ? value : Number.isFinite(fallback) ? fallback : null
          const dated = commissions.filter(item => item?.startAt || item?.dueAt || item?.completedAt).length
          const summary = {
            positions: countOf(Array.isArray(ledger?.positions) ? ledger.positions.length : null, inventory.positions),
            commissions: countOf(Array.isArray(ledger?.commissions) ? ledger.commissions.length : null, inventory.commissions),
            milestones: countOf(Array.isArray(ledger?.plan?.milestones) ? ledger.plan.milestones.length : null, inventory.schema === 2 ? 0 : null),
            dated: countOf(inventory.schema === 2 ? dated : null, inventory.datedCommissions),
            iterations: countOf(ledger?.efficiency?.iterations?.length, inventory.iterations),
            pending: countOf(inventory.pendingCount, null), filtered: countOf(inventory.redactedLines, null),
            missing: Array.isArray(inventory.missing) ? inventory.missing.filter(item => typeof item === 'string') : [],
            legacy: inventory.schema !== 2,
          }
          setCreating(false); setCreateError('')
          setPendingImport({ pack, fileName: file.name, original, name: original ? `${original}（导入）` : t('import.defaultName'), summary })
        } catch (error) { setPendingImport(null); setActionError(error?.message || String(error)) }
        finally { input.value = '' }
      }

      const submitImport = async () => {
        if (!pendingImport || importBusy) return
        const name = pendingImport.name.trim()
        if (!name) { setImportError(t('import.nameRequired')); return }
        setImportBusy(true); setImportError('')
        try {
          const response = await fetch('company/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, pack: pendingImport.pack }) })
          let payload = null
          try { payload = await response.json() } catch { /* non-JSON failure is reported below */ }
          if (!response.ok || !payload || payload.ok !== true) throw new Error(payload?.error || `HTTP ${response.status}`)
          setSelectedDir(payload.dir)
          setPendingImport(null)
          setActionError('')
          reload()
        } catch (error) { setImportError(error?.message || String(error)) }
        finally { setImportBusy(false) }
      }

      const header = h('div', { className: 'ac-head' },
        h('div', null,
          h('div', { className: 'ac-kicker' }, t('kicker')),
          h('div', { className: 'ac-titlebar' }, h('h1', { className: 'ac-title' }, t('title')), h(UpdateControl, { t, lastUpdate: data?.update })),
          data && data.pluginVersion!==clientVersion && h('small',{className:'ac-warn'}, t('version.mismatch').replace('{client}',clientVersion).replace('{host}',data.pluginVersion||'—')),
          h('p', { className: 'ac-sub' }, t('subtitle')),
        ),
        h('div', { className: 'ac-actions' },
          h('button', {
            type: 'button', className: 'ac-btn' + (selected ? '' : ' primary'),
            onClick: () => { setPendingImport(null); setImportError(''); setCreating(true); setCreateError(''); setCreateGrant(false) },
          }, selected ? t('action.newCompany') : t('action.create')),
          h('button', { type: 'button', className: 'ac-btn', onClick: () => document.getElementById('ac-import-file')?.click() }, t('action.import')),
          h('input', { id: 'ac-import-file', type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: importCompany }),
        ),
      )

      const errorBanner = (state.error || actionError) && h('div', { className: 'ac-error' },
        state.error ? `${t('error.load')}: ${state.error}` : actionError)

      const createBlock = creating && h(CreateForm, {
        t, name: createName, onName: setCreateName, initial, onInitial: setInitial, busy: creatingBusy, error: createError,
        includeEfficiency: createEfficiency, onIncludeEfficiency: setCreateEfficiency,
        grantAccess: createGrant, onGrantAccess: setCreateGrant,
        onConfirm: submitCreate, onCancel: () => { setCreating(false); setCreateError(''); setCreateGrant(false) },
      })
      const importBlock = pendingImport && h(ImportForm, {
        t, draft: pendingImport, busy: importBusy, error: importError,
        onName: name => setPendingImport(current => current ? { ...current, name } : current),
        onConfirm: submitImport, onCancel: () => { setPendingImport(null); setImportError('') },
      })
      const liveReceipts = receipts.filter(receipt => receipt.dir === selected?.dir && now - receipt.createdAt < RECEIPT_TTL_MS)
      const receiptBlock = liveReceipts.length > 0 && h('div', { className: 'ac-receipts', 'aria-live': 'polite' },
        liveReceipts.map(receipt => h('div', { key: receipt.key, className: `ac-receipt${receipt.error ? ' ac-error' : ''}` },
          h('span', { role: receipt.error ? 'alert' : 'status' }, receipt.text),
          h('button', { type: 'button', className: 'ac-doclink', 'aria-label': t('ask.dismiss'), onClick: () => dismiss(receipt.key) }, '×'))))

      if (!data && state.loading) {
        return h('div', { className: 'ac-page' },
          h('style', null, css),
          h('div', { className: 'ac-inner' }, header, errorBanner, createBlock, importBlock,
            h('div', { className: 'ac-empty' }, t('loading')),
          ),
        )
      }

      if (!selected) {
        return h('div', { className: 'ac-page' },
          h('style', null, css),
          h('div', { className: 'ac-inner' }, header, errorBanner,
            createBlock, importBlock, !createBlock && !importBlock && h('div', { className: 'ac-emptybox' },
              h('h2', null, t('empty.title')),
              h('p', null, t('empty.body')),
              h('p', null, t('empty.hint')),
              restoreHelp(t),
              h('button', { type: 'button', className: 'ac-btn primary', onClick: () => setCreating(true) }, t('action.create')),
            ),
            data && data.companiesRoot && h('div', { className: 'ac-foot' }, `${t('footer.root')}：${data.companiesRoot}`),
          ),
        )
      }

      const company = selected.company
      const wakes = selected.wakes || []
      const openAsks = pendingAsks(company)
      const toolApprovals = Array.isArray(data?.toolApprovals) ? data.toolApprovals : []
      const waitingCount = openAsks.length + toolApprovals.length
      const running = !company.paused && !company.needsHandoff
      const runState = company.needsHandoff ? 'handoff' : running ? 'running' : 'paused'
      const runStateLabel = company.needsHandoff ? t('status.handoff') : running ? t('status.running') : t('status.paused')
      const next = wakes.find(w => w.sessionId && [company.partner?.sessionId, company.efficiencyPartner?.sessionId].includes(w.sessionId))
      const nextMs = next ? new Date(next.scheduledAt).getTime() - now : NaN
      const nextLabel = next
        ? (Number.isFinite(nextMs) && nextMs > 0
          ? `${formatDateTime(next.scheduledAt)} · ${Math.max(1, Math.round(nextMs / 60000))} ${t('nextWake.unit')}`
          : `${formatDateTime(next.scheduledAt)} · ${t('nextWake.soon')}`)
        : t(company.paused ? 'handoff.off' : 'meta.nextWakeNone')
      const boundPositionCount = company.positions.filter(position => position.sessionId).length
      const boundPartnerCount = [company.partner, company.efficiencyPartner].filter(p => p && p.sessionId).length
      const partnerSlots = company.efficiencyPartner ? 2 : 1
      const efficiencyAccess = efficiencyAccessGranted(company)
      const parallelCount = boundPartnerCount + boundPositionCount

      const switcher = companies.length > 1 && h('div', { className: 'ac-switcher' },
        h('span', { className: 'ac-switcher-label' }, t('switcher.label')),
        companies.map(entry => {
          const count = pendingAsks(entry.company).length + toolApprovals.filter(approval => approval.companyDir === entry.dir).length
          const paused = entry.company.paused || entry.company.needsHandoff
          const stateKind = entry.company.needsHandoff ? 'handoff' : paused ? 'paused' : 'running'
          const stateLabel = entry.company.needsHandoff ? t('status.handoff') : paused ? t('status.paused') : t('status.running')
          return h('button', {
            key: entry.dir,
            type: 'button',
            className: 'ac-chip' + (entry.dir === selected.dir ? ' selected' : ''),
            'aria-pressed': entry.dir === selected.dir,
            onClick: () => setSelectedDir(entry.dir),
          }, h(StatusDot, { kind: paused ? 'paused' : 'running' }), entry.company.name,
            h('span', { className: `ac-chip-state ${stateKind}` }, stateLabel),
            count > 0 && h('span', { className: 'ac-pill blocked' }, `${t('panel.pending')} ${count}`))
        }),
      )

      return h('div', { className: 'ac-page' },
        h('style', null, css),
        h('div', { className: 'ac-inner' },
          header,
          errorBanner,
          createBlock,
          importBlock,
          accessRequest && h(EfficiencyAccessDialog, { t, company: accessRequest.name, busy: busy === 'efficiency_access', error: accessError, onConfirm: grantEfficiencyAccess, onCancel: () => { if (busy !== 'efficiency_access') { setAccessRequest(null); setAccessError('') } } }),
          switcher,
          receiptBlock,
          waitingCount > 0 && h('section', { id: 'ac-queue', className: 'ac-card', style: { marginBottom: '16px' } },
            h('h2', null, company.name, ' · ', t('section.asks'), h('span', { className: 'ac-count' }, String(waitingCount))),
            h('div', { className: 'ac-row-sub' }, t('plan.once')),
            toolApprovals.length > 0 && h('div', { className: 'ac-tool-approvals' },
              h('div', { className: 'ac-row-sub' }, t('toolApproval.hint')),
              h('ul', { className: 'ac-list' }, toolApprovals.map(approval => h(ToolApprovalItem, {
                key: approval.id, approval, t, busy: toolApprovalBusy[approval.id],
                onDecision: answerToolApproval, openSession: props.openSession,
              })))),
            openAsks.length > 0 && h('ul', { className: 'ac-list' }, openAsks.map(ask => h(AskItem, {
                key: `${selected.dir}-${ask.id}`, ask, t, paused: company.paused || !company.autoContinue,
                busy: askBusy[`${selected.dir}/${ask.id}`], onAnswer: answerAsk,
                sessionId: askOwnerSessionId(company, ask), openSession: props.openSession,
              }))),
          ),
          h('section', { className: 'ac-hero', key:`overview-${selected.dir}` },
            h('div', { className: 'ac-hero-top' },
              h('h2', { className: 'ac-name' }, company.name),
              h('span', { className: `ac-badge ${runState}`, role:'status' }, h(StatusDot, { kind: running ? 'running' : 'paused' }), runStateLabel),
              wakes.length > 1 && h('span', { className: 'ac-pill' }, `${wakes.length}`),
              h('div', { className: 'ac-hero-actions' },
                !company.needsHandoff && h('button', {
                  type: 'button', className: 'ac-btn ac-run-toggle ' + (running ? 'pause' : 'start'),
                  disabled: !!busy,
                  'aria-label': `${running ? t('run.pause') : t('run.resume')}：${company.name}`,
                  onClick: () => { void runAction(running ? 'pause' : 'resume') },
                }, busy === (running ? 'pause' : 'resume') ? t('run.busy') : running ? t('run.pause') : t('run.resume')),
                h('button', { type: 'button', className: 'ac-btn', disabled: !!busy, onClick: () => { setDownload(null); runAction('export_pack') } }, t('brain.pack'))),
            ),
            h(CompanyGoal, {entry:selected, t}),
            h('div', { className: 'ac-meta' },
              h('span', null, t('meta.partner'), '：', h('b', null, (company.partner && company.partner.name) || 'AI'), company.partner?.sessionId ? '' : t('meta.noPartner')),
              company.efficiencyPartner && h('span', null, t('meta.efficiencyPartner'), '：', h('b', null, company.efficiencyPartner.name || t('meta.efficiencyPartner')), company.efficiencyPartner.sessionId ? '' : t('meta.noPartner')),
              h('span', null, t('board.interval'), '：', h('b', null, `${Math.round((company.wakeAfterSeconds || 0) / 60)} 分钟`)),
              h('span', null, t('board.next'), '：', h('b', null, nextLabel)),
              h('span', null, t('meta.team'), '：', h('b', null, `${parallelCount}（合伙人 ${boundPartnerCount}/${partnerSlots}、岗位 ${boundPositionCount}/${company.positions.length} 已绑定）`)),
            ),
            company.efficiencyPartner && !efficiencyAccess && h('div', { className:'ac-warn ac-access-banner', role:'note' },
              h('div', null, h('b', null, t('access.pendingTitle')), h('div', null, t('access.pendingHint')), h('div', null, `${t('access.repoLabel')}：`, h('a', {href:PLUGIN_REPOSITORY_URL,target:'_blank',rel:'noopener noreferrer'}, PLUGIN_REPOSITORY_URL))),
              h('button', {type:'button',className:'ac-btn primary',disabled:!!busy,onClick:()=>{setAccessError('');setActionError('');setAccessRequest({dir:selected.dir,name:company.name})}}, t('access.request'))),
            company.needsHandoff ? h('div', { className:'ac-warn' },
              h('b', null,t('handoff.title')), h('p', null,t('handoff.hint'),company.handoff?.pendingCount || 0),
              h('div', { className:'ac-full-text' }, selected.dir),
              (!selected.workspaceId || !company.partner.sessionId || (company.efficiencyPartner && !company.efficiencyPartner.sessionId) || boundPositionCount !== company.positions.length)
                ? h('button',{type:'button',className:'ac-btn',disabled:!!busy,onClick:()=>runAction('prepare_team')},t('handoff.bind'))
                : h('div', { className:'ac-brain' }, h('label', null,
                h('input', { type:'checkbox', checked:review?.dir === selected.dir && review.reviewedAt === company.updatedAt,
                  onChange:e => setReview(e.target.checked ? { dir:selected.dir, confirmPartner:company.partner.sessionId, reviewedAt:company.updatedAt } : null) }),t('handoff.check')),
                h('button', { type:'button', className:'ac-btn', disabled:!!busy || review?.dir !== selected.dir || review.reviewedAt !== company.updatedAt, onClick:() => runAction('resume') },t('handoff.resume'))))
              : null,
            h(CompanyWork, { key:`work-${selected.dir}`, entry:selected, t, openSession:props.openSession, startPosition:props.startPosition, requestEfficiencyAccess: () => { setAccessError(''); setActionError(''); setAccessRequest({dir:selected.dir,name:company.name}) } }),
            h(Duty,{key:selected.dir,entry:selected,t,reload}),
          ),
          h(CompanyMap, { key: `map-${selected.dir}`, entry: selected, t, openSession: props.openSession, busy, download, refresh: reload, exportPack:() => { setDownload(null); runAction('export_pack') } }),
          company.efficiencyPartner && h(EfficiencyCard, { key: `eff-${selected.dir}`, company, brain:selected.context?.brain, t }),
          h(ActivityCard, { key: `activity-${selected.dir}`, history: company.history, t }),
          h('div', { className: 'ac-foot' },
            `${t('footer.dir')}：${selected.dir}`,
            h('br'),
            `${t('footer.ledger')}：${selected.dir}/.company/company.json`,
            data && data.companiesRoot && h('span', null, h('br'), `${t('footer.root')}：${data.companiesRoot}`),
          ),
        ),
      )
    }

    return {
      inject: ['slots', 'locale', 'uiWorkspace', 'workspaces'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'agent-company: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'company',
          order: 12,
          locale: NS,
          label: () => t('panel'),
        }, CompanyIcon)), 'agent-company: sidebar entry')
        ctx.effect(() => ctx.slots.inject('sidebar.panellist.trailing', () => ctx.slots.register({
          name: 'sidebar.panellist.trailing',
          id: 'company',
          order: 5,
          locale: NS,
        }, CompanyPulse)), 'agent-company: sidebar pulse')
        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'company',
          locale: NS,
          inject: () => ({
            openSession: sessionId => ctx.uiWorkspace.openSession(sessionId),
            startPosition: (workspaceId, positionId, positionName, rebind = false) => {
              const prompt = positionId === 'efficiency'
                ? `请调用 company_bind_position(positionId="efficiency") 把本会话绑定为本公司的效率部合伙人。绑定后读取 company_status、company_context 和已有简报，只看公司的运行效率、协作机制、AI 基建和流程/插件改进：建立首项可验证的改进，用 company_iteration 和 company_efficiency_update(audit) 留证；不改业务目标、计划、优先级或岗位，也不代做业务答复。`
                : rebind
                  ? `请调用 company_bind_position(positionId="${positionId}", force=true) 把本会话绑定为岗位 ${positionId}「${positionName}」，替换原会话绑定（旧会话保留）。绑定后读取 company_status、company_context 和已有简报。若运行中，按职责自主拆分、实测并提交验收证据；不等合伙人派下一步。`
                  : `请调用 company_bind_position 把本会话绑定为岗位 ${positionId}「${positionName}」，读取 company_status、company_context 和已有简报。若运行中，按职责自主拆分、实测并提交验收证据；不等合伙人派下一步。`
              return ctx.uiWorkspace.startSession(workspaceId, { prompt, whenDraftExists: 'append' })
            },
          }),
        }, CompanyPage)), 'agent-company: company page')
      },
    }
  },
})
