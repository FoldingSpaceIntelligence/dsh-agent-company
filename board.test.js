import test from 'node:test'
import assert from 'node:assert/strict'

test('Gantt and timeline render as SVG drawings with real dates and selectable work', async () => {
  let module, zh, state, view
  const react = {
    useState(initial) {
      if (initial === 'map' && view) return [view, () => {}]
      return [initial?.loading ? state : typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useRef: current => ({ current }),
    useCallback: fn => fn,
    createElement: (tag, props, ...children) => ({ tag, props, children }),
  }
  const t = key => zh[key]
  globalThis.window = { __ModuleLoader__: { load: value => { module = value } } }
  await import('./client.js')
  const slots = {}
  let themeOverride = null, themeDisposed = 0
  const themeService = { overrideTokens: (source, tokens) => { themeOverride = { source, tokens }; return () => { themeDisposed++; themeOverride = null } } }
  module.factory(() => react).apply({
    effect: fn => fn(),
    get: key => key === 'theme' ? themeService : undefined,
    locale: { register: (_name, data) => { zh = data.zh }, bind: () => t },
    slots: {
      inject: (_name, fn) => fn(),
      register: (slot, component) => { slots[slot.name] = component; return () => { if (slots[slot.name] === component) delete slots[slot.name] } },
    },
  })
  assert.ok(themeOverride && themeOverride.source === 'agent-company:global-brand-theme', 'plugin registers a global DSH token override layer at startup')
  for (const token of ['--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-bg-overlay', '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-brand-primary', '--dsw-alias-label-primary', '--dsw-alias-label-secondary', '--dsw-alias-state-error-primary', '--dsw-alias-state-idle-primary', '--dsw-alias-state-success-primary', '--dsw-alias-state-warn-primary', '--dsw-specific-sidebar-fill']) {
    assert.deepEqual(Object.keys(themeOverride.tokens[token]).sort(), ['dark', 'light'], `global theme provides both modes for ${token}`)
  }
  assert.equal(themeOverride.tokens['--dsw-alias-brand-primary'].light, '#1f6feb')
  assert.equal(themeOverride.tokens['--dsw-alias-bg-base'].light, '#f3f7fe')
  assert.equal(themeOverride.tokens['--dsw-alias-label-primary'].light, '#04102d')
  assert.equal(slots['sidebar.brand.mark'].name, 'GlobalBrandMark', 'global brand mark slot is replaced while a theme is active')
  assert.equal(slots['sidebar.brand.name'].name, 'GlobalBrandName', 'global top-left brand name is replaced while a theme is active')
  const now = Date.now(), iso = n => new Date(n).toISOString()
  const company = {
    name: '画板样例', dir: 'sample', paused: false, partner: { id: 'partner', name: '合伙人', sessionId: 'boss' }, efficiencyPartner: { name: '效率部合伙人', sessionId: 'efficiency-role' },
    positions: [{ id: 'pos-a', name: '质检', sessionId: 'role' }], asks: [], decisions: [],
    policy: { revision: 2, goal: '验证画板', accept: '有证据', stretch: '', rules: { research: 'ai', draft: 'ai', test: 'ai', download: 'human' } },
    partnerReview: { revision: 1, at: iso(now), result: '22:02 复盘：1) 已核实 title 脚本 2 正例/38 变异通过，版本 5.4.0 未下载。2) Storefront 未回传，删除 0 份。', gap: 'G1 首要瓶颈是主题库已满。营销 P1 暂缓到 G1 后；由负责人确认。G2 缺沙盒配置。iOS 0.1.82 仍待审。', next: '1) 按已批范围清理 15 份稿，再复验。2) 不下载 Liquid 5.4.0。' },
    ownerFeedback: { revision: 1, at: iso(now), message: '老板的反馈样例' },
    reviewLog: [ { at: iso(now), revision: 1, result: '已核验', gap: '缺材料', next: '补齐' } ],
    plan: { summary: '按日期真实绘制', startAt: iso(now - 2 * 86400000), endAt: iso(now + 5 * 86400000), reviewEverySeconds: 600, milestones: [
      { id: 'm0', title: '已验收阶段', owner: 'pos-a', dueAt: iso(now - 2 * 3600000), status: 'done', note: '' },
      { id: 'm1', title: '交付验收', owner: 'pos-a', dueAt: iso(now + 3 * 3600000), status: 'active', note: '核对证据' },
    ] },
    commissions: [
      { id: 'j1', title: '已完成任务', owner: 'partner', status: 'done', createdAt: iso(now - 3 * 86400000), startAt: iso(now - 2 * 86400000), dueAt: iso(now - 86400000), completedAt: iso(now) },
      { id: 'j2', title: '执行中任务', owner: 'pos-a', status: 'active', createdAt: iso(now - 86400000), startAt: iso(now - 86400000), dueAt: iso(now + 2 * 86400000), updatedAt: iso(now), progress: '已核对 App 审核回执' },
      { id: 'j3', title: '未排期任务', owner: 'pos-a', status: 'blocked', createdAt: iso(now - 2 * 86400000), updatedAt: iso(now - 86400000) },
    ],
  }
  state = { data: { reviewTime: false, companies: [{ dir: 'sample', workspaceId: 'ws-sample', company, context: { sections: [], resources: { rows: [], skipped: [8, 12, 43], error: null } } }] } }
  const walk = (node, visit) => { if (Array.isArray(node)) return node.forEach(child => walk(child, visit)); if (!node || typeof node !== 'object') return; visit(node); (node.children || []).forEach(child => walk(child, visit)) }
  const find = (root, name) => { let found; walk(root, node => { if (!found && typeof node.tag === 'function' && node.tag.name === name) found = node }); return found }
  const nodes = tree => { const values = []; walk(tree, node => { if (node.tag) values.push(node) }); return values }
  const textOf = tree => { const parts = []; walk(tree, node => { for (const child of node.children || []) if (typeof child === 'string' || typeof child === 'number') parts.push(String(child)) }); return parts.join(' ') }
  const hasClass = (node, name) => String(node.props?.className || '').split(/\s+/).includes(name)
  const globalMarkTree = nodes(slots['sidebar.brand.mark']({ size: 24, useTheme: selector => selector({ revision: themeOverride ? 1 : 0 }) }))
  assert.ok(globalMarkTree.some(node => node.tag === 'img' && /^data:image\/png;base64,/.test(node.props.src)), 'collapsed global rail uses the embedded FoldingSpace symbol')
  const globalNameTree = nodes(slots['sidebar.brand.name']({ useTheme: selector => selector({ revision: 1 }) }))
  const globalBrandLogo = globalNameTree.find(node => node.tag === 'img' && hasClass(node, 'ac-global-brand-logo'))
  assert.ok(globalBrandLogo && /^data:image\/png;base64,/.test(globalBrandLogo.props.src), 'expanded global sidebar shows the complete embedded horizontal FoldingSpace logo')
  assert.equal(globalBrandLogo.props.style.width, '130px', 'full logo starts at the safe width for DSH’s native 24px brand row')
  assert.equal(globalBrandLogo.props.style.height, '24px', 'height follows the original logo aspect ratio inside the measured 24px row')
  const nameWrapper = globalNameTree.find(node => node.tag === 'span' && hasClass(node, 'ac-global-brand-name'))
  assert.equal(nameWrapper.props.style.width, '130px', 'logo uses the safe initial width before measurement')
  assert.equal(nameWrapper.props.style.maxWidth, '100%')
  const duplicateMarkStyle = globalNameTree.find(node => node.tag === 'style')
  assert.ok(duplicateMarkStyle && duplicateMarkStyle.children.join('').includes('brandIdentity') && duplicateMarkStyle.children.join('').includes('display:none'), 'expanded row hides the separate collapsed-rail mark so the logo art is not duplicated')
  // Exercise the real fit effect with a narrower measured brand box: the logo must shrink proportionally, not clip.
  const originalBrandHooks = { useState: react.useState, useEffect: react.useEffect, useRef: react.useRef }
  const originalGCS = globalThis.getComputedStyle, originalRO = globalThis.ResizeObserver
  try {
    let hookIndex = 0, states = [772 / 142, 130]
    const parent = { className: 'kB3qhq_brand', clientWidth: 150, clientHeight: 24 }
    const identity = { className: 'kB3qhq_brandIdentity', parentElement: parent }
    const fakeImg = { className: 'ac-global-brand-logo', parentElement: identity }
    react.useRef = () => ({ current: fakeImg })
    react.useState = initial => { const i = hookIndex++; return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next }] }
    react.useEffect = callback => { callback() }
    globalThis.getComputedStyle = () => ({ paddingLeft: '0', paddingRight: '0' })
    globalThis.ResizeObserver = class { observe() {} disconnect() {} }
    const renderFitted = () => { hookIndex = 0; return nodes(slots['sidebar.brand.name']({ useTheme: selector => selector({ revision: 1 }) })) }
    let fitted = renderFitted()
    fitted = renderFitted()
    const fittedLogo = fitted.find(node => node.tag === 'img')
    assert.equal(fittedLogo.props.style.width, '130px', 'height-limited at DSH’s 24px brand row, giving a 130px-wide complete logo')
    assert.equal(fittedLogo.props.style.height, '24px', 'both dimensions are measured and contained inside the available height')
    assert.equal(fittedLogo.props.style.objectFit, 'contain')
    parent.clientWidth = 110; parent.clientHeight = 60
    fitted = renderFitted(); fitted = renderFitted()
    const narrowLogo = fitted.find(node => node.tag === 'img')
    assert.equal(narrowLogo.props.style.width, '108px', 'width shortage wins over generous height')
    assert.equal(narrowLogo.props.style.height, '20px', 'height follows aspect ratio when width is the active constraint')
  } finally {
    react.useState = originalBrandHooks.useState; react.useEffect = originalBrandHooks.useEffect; react.useRef = originalBrandHooks.useRef
    if (originalGCS === undefined) delete globalThis.getComputedStyle; else globalThis.getComputedStyle = originalGCS
    if (originalRO === undefined) delete globalThis.ResizeObserver; else globalThis.ResizeObserver = originalRO
  }
  const board = mode => {
    view = mode
    const page = slots.main({ t, openSession() {}, startPosition() {} })
    const map = find(page, 'CompanyMap'); assert.ok(map, 'CompanyMap rendered')
    const rendered = map.tag(map.props)
    const component = find(rendered, 'WorkBoard'); assert.ok(component, 'WorkBoard rendered')
    return component.tag(component.props)
  }

  view = undefined
  assert.equal(t('kicker'), 'AGNET COMPANY')
  assert.equal(t('title'), '智能公司')
  const gantt = nodes(board('gantt'))
  const svg = gantt.find(node => node.tag === 'svg'); assert.ok(svg && hasClass(svg, 'ac-gantt-chart'))
  assert.ok(!JSON.stringify(gantt).includes('横轴是日期'), 'instruction paragraph is removed')
  const planDetails = gantt.find(node => node.tag === 'details' && hasClass(node, 'ac-plan-details'))
  assert.ok(planDetails && JSON.stringify(planDetails).includes('按日期真实绘制'), 'plan summary stays available below the chart without repeating above it')
  const plotScroll = gantt.find(node => hasClass(node, 'ac-gantt-plot-scroll'))
  assert.ok(plotScroll && plotScroll.props.role === 'region' && plotScroll.children.length === 1, 'Gantt plot has its own horizontally scrollable viewport')
  assert.equal(gantt.filter(node => node.tag === 'button' && hasClass(node, 'ac-gantt-label')).length, 3, 'task labels stay in the fixed left column')
  assert.ok(gantt.filter(node => node.tag === 'text' && hasClass(node, 'ac-chart-tick')).length > 7, 'Gantt shows a finer time scale than seven labels')
  assert.ok(gantt.find(node => node.tag === 'button' && hasClass(node, 'ac-today-btn')), 'Gantt has its own button back to today')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-bar')).length, 2, 'two scheduled bars')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-record-seg')).length, 1, 'one dashed unscheduled record')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-ms-dot')).length, 2, 'milestone diamonds')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-today-line')).length, 1, 'today line')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-tl-card')).length, 0, 'Gantt is not a text table')
  const bars = gantt.filter(node => hasClass(node, 'ac-bar'))
  assert.ok(Math.max(...bars.map(bar => bar.props.width)) > Math.min(...bars.map(bar => bar.props.width)), 'bar width follows date span')
  const rows = gantt.filter(node => node.tag === 'g' && hasClass(node, 'ac-chart-row') && node.props?.role === 'button')
  assert.equal(rows.length, 3)
  assert.doesNotThrow(() => rows[0].props.onClick())

  const timeline = nodes(board('timeline'))
  const chart = timeline.find(node => node.tag === 'svg'); assert.ok(chart && hasClass(chart, 'ac-timeline'))
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-event')).length, 11, 'all record and plan events')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-card')).length, 11, 'events drawn as timeline cards')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-kind-now')).length, 1, 'now marker')
  const nowCard = timeline.find(node => hasClass(node, 'ac-tl-event') && hasClass(node, 'ac-kind-now'))
  assert.ok(textOf(nowCard).includes('今日待办') && textOf(nowCard).includes('已核对 App 审核回执'), 'today card carries the latest todo progress instead of only a blank label')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-axis')).length, 1, 'timeline axis')
  const axis = timeline.find(node => hasClass(node, 'ac-tl-axis'))
  assert.equal(axis.props.y1, axis.props.y2, 'timeline is horizontal')
  assert.ok(axis.props.x2 > axis.props.x1, 'timeline runs left to right')
  const timelineScroll = timeline.find(node => hasClass(node, 'ac-timeline-scroll'))
  assert.ok(timelineScroll && timelineScroll.children.length === 1, 'timeline viewport owns the horizontal chart')
  const eventRows = timeline.filter(node => node.tag === 'g' && hasClass(node, 'ac-tl-event') && node.props?.role === 'button')
  assert.equal(eventRows.length, 8, 'work events and today progress select their ledger record')
  assert.doesNotThrow(() => eventRows[0].props.onClick())
  const todayButton = timeline.find(node => node.tag === 'button' && hasClass(node, 'ac-today-btn'))
  assert.ok(todayButton && todayButton.children[0].includes('今天'), 'button to jump back to today is visible')
  assert.doesNotThrow(() => todayButton.props.onClick())
  assert.ok(timeline.find(node => node.tag === 'button' && node.children?.[0]?.includes?.('刷新')), 'refresh button available')

  const page = slots.main({ t, openSession() {}, startPosition() {} })
  const pageNodes = nodes(page)
  assert.ok(!page.props['data-ac-theme'] && !pageNodes.some(node => hasClass(node, 'ac-brand-logo')), 'the company page does not own a local-only theme skin; theming is global via DSH token overrides and brand slots')
  const settingsButton = pageNodes.find(node => node.tag === 'button' && hasClass(node, 'ac-settings-trigger'))
  assert.ok(settingsButton && textOf(settingsButton).includes('设置') && settingsButton.props['aria-haspopup'] === 'dialog' && settingsButton.props['aria-expanded'] === false, 'Settings sits in the top-right header controls and opens a dialog')
  const settingsIcon = nodes(settingsButton.children.find(node => node?.tag?.name === 'SettingsIcon').tag({ size: 16 }))
  const settingsSvg = settingsIcon[0]
  const settingsPaths = settingsIcon.filter(node => node.tag === 'path')
  assert.equal(settingsSvg.props.viewBox, '0.5 0.5 15 15', 'settings glyph uses the native DSH 16px product-icon viewBox')
  assert.equal(settingsSvg.props.strokeWidth, 1.3, 'settings glyph uses the native medium product-icon stroke')
  assert.equal(settingsIcon.filter(node => node.tag === 'circle').length, 0, 'the old custom ring-and-spoke gear is removed')
  assert.equal(settingsPaths.length, 2, 'native settings-outline has one inner ring path and one scalloped gear path')
  assert.ok(settingsPaths.some(node => node.props.d.includes('M8 9.75012')), 'native settings inner ring path is present')
  assert.ok(settingsPaths.some(node => node.props.d.includes('M13.0107 7.79377')), 'native settings gear outline path is present')
  assert.ok(settingsPaths.every(node => node.props.vectorEffect === 'non-scaling-stroke'), 'native glyph keeps its non-scaling stroke optics')
  const settingsNode = find(page, 'SettingsDialog')
  assert.ok(settingsNode, 'SettingsDialog is part of the company page')
  const settingsTree = nodes(settingsNode.tag({ ...settingsNode.props, open: true }))
  const settingsDialog = settingsTree.find(node => node.props?.role === 'dialog')
  assert.ok(settingsDialog && settingsDialog.props['aria-modal'] === 'true' && textOf(settingsDialog).includes('设置') && textOf(settingsDialog).includes('外观主题'), 'Settings opens a centered modal with an extensible section layout')
  assert.ok(textOf(settingsDialog).includes('后续') || textOf(settingsDialog).includes('更多设置'), 'the settings dialog leaves room for future settings')
  assert.ok(settingsTree.some(node => node.tag === 'button' && node.props?.['aria-label'] === '关闭设置'), 'settings modal has an accessible close button')
  const themePanel = settingsTree.find(node => typeof node.tag === 'function' && node.tag.name === 'ThemePanel')
  assert.ok(themePanel, 'ThemePanel is rendered inside the settings dialog')
  const themePanelTree = nodes(themePanel.tag(themePanel.props))
  assert.ok(textOf(themePanelTree).includes('800×150px') && textOf(themePanelTree).includes('24px') && textOf(themePanelTree).includes('不裁剪'), 'upload guidance gives recommended dimensions and the actual fitted sidebar height')
  const themeCards = themePanelTree.filter(node => node.tag === 'button' && hasClass(node, 'ac-theme-card'))
  assert.equal(themeCards.length, 2, 'default and FoldingSpace presets are shown')
  assert.ok(themeCards[1].props['aria-pressed'] === true && textOf(themeCards[1]).includes('空间折叠'))
  assert.ok(themePanelTree.some(node => node.tag === 'input' && node.props.type === 'file' && /image\/png,image\/jpeg,image\/webp/.test(node.props.accept)), 'user can upload a local logo image')
  assert.ok(textOf(themePanelTree).includes('不会上传') && themePanelTree.filter(node => hasClass(node, 'ac-theme-color')).length === 4, 'panel explains local-only storage and previews the extracted palette')
  const themeStorage = new Map()
  const priorThemeStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => themeStorage.get(key) ?? null, setItem: (key, value) => themeStorage.set(key, String(value)) } })
  try {
    themeCards[0].props.onClick()
    const storedTheme = JSON.parse(themeStorage.get('agent-company:brand-theme:v1'))
    assert.equal(storedTheme.id, 'default', 'choosing the native theme persists that choice for the next reload')
    assert.equal(storedTheme.logo, undefined)
    assert.equal(themeOverride, null, 'restoring default removes the global token override layer')
    assert.ok(themeDisposed >= 1)
    assert.equal(slots['sidebar.brand.mark'], undefined, 'restoring default returns the top-left brand mark to the shipped DSH slot occupant')
    assert.equal(slots['sidebar.brand.name'], undefined, 'restoring default returns the top-left wordmark to the shipped DSH slot occupant')
  } finally {
    if (priorThemeStorage === undefined) delete globalThis.localStorage
    else Object.defineProperty(globalThis, 'localStorage', priorThemeStorage)
  }
  const pageHead = pageNodes.find(node => hasClass(node, 'ac-head'))
  assert.ok(pageHead && !textOf(pageHead).includes('打开合伙人会话'), 'top header no longer has the partner-session button')
  const positionsWork = find(page, 'CompanyWork'); assert.ok(positionsWork)
  const opened = []
  const started = []
  let confirmCalls = 0
  globalThis.window.confirm = () => { confirmCalls++; return true }
  const workTree = nodes(positionsWork.tag({ ...positionsWork.props, openSession: id => opened.push(id), startPosition: (...args) => started.push(args) }))
  assert.equal(textOf(workTree.find(node => node.tag === 'h3' && textOf(node).startsWith('岗位'))), '岗位 3')
  const roleButtons = workTree.filter(node => node.tag === 'button').map(node => textOf(node))
  assert.deepEqual(roleButtons, ['打开效率部合伙人会话', '打开合伙人会话', '打开岗位会话', '重绑新会话'], 'efficiency partner comes first; bound business positions also expose confirmed rebind')
  assert.ok(textOf(workTree.find(node => node.tag === 'details')).includes('合伙人'), 'partner position is explicitly labelled')
  const accessBanner = pageNodes.find(node => hasClass(node, 'ac-access-banner'))
  assert.ok(accessBanner, 'an ungranted efficiency partner shows the one-time maintenance request')
  assert.ok(textOf(accessBanner).includes('尚未授予插件维护权限') && textOf(accessBanner).includes('FoldingSpaceIntelligence/dsh-agent-company'))
  assert.ok(pageNodes.some(node => node.tag === 'button' && textOf(node) === '申请维护权限'), 'owner can grant from the company card')
  assert.ok(workTree.some(node => hasClass(node, 'ac-access-tag') && textOf(node).includes('待授权维护')), 'the roster shows maintenance access status')
  assert.ok(textOf(workTree).includes('FoldingSpaceIntelligence/dsh-agent-company'), 'the official repo is visible from the efficiency partner details')
  workTree.find(node => node.tag === 'button' && textOf(node) === '打开合伙人会话').props.onClick()
  assert.deepEqual(opened, ['boss'], 'moved button still opens the partner session')
  const rebindButton = () => workTree.find(node => node.tag === 'button' && textOf(node) === '重绑新会话')
  assert.ok(rebindButton(), 'bound business position exposes rebind next to open')
  rebindButton().props.onClick()
  assert.equal(confirmCalls, 1, 'rebind asks for confirmation before opening a new session')
  assert.deepEqual(started, [['ws-sample', 'pos-a', '质检', true]], 'confirmed rebind starts a new session with force=true')
  globalThis.window.confirm = () => { confirmCalls++; return false }
  rebindButton().props.onClick()
  assert.equal(started.length, 1, 'cancelled rebind does not start a session')
  company.positions[0].sessionId = null
  const unboundTree = nodes(positionsWork.tag({ ...positionsWork.props, openSession() {}, startPosition: (...args) => started.push(args) }))
  const unboundButtons = unboundTree.filter(node => node.tag === 'button').map(node => textOf(node))
  assert.ok(unboundButtons.includes('新建岗位会话'), 'unbound position keeps the new-session action')
  assert.ok(!unboundButtons.includes('重绑新会话'), 'unbound position does not offer rebind')
  unboundTree.find(node => node.tag === 'button' && textOf(node) === '新建岗位会话').props.onClick()
  assert.deepEqual(started.at(-1), ['ws-sample', 'pos-a', '质检'], 'initial creation does not request force')
  company.positions[0].sessionId = 'role'
  globalThis.window.confirm = () => true
  assert.ok(pageNodes.findIndex(node => typeof node.tag === 'function' && node.tag.name === 'CompanyWork') < pageNodes.findIndex(node => typeof node.tag === 'function' && node.tag.name === 'Duty'), 'commissions come before partner duty')
  assert.ok(pageNodes.findIndex(node => typeof node.tag === 'function' && node.tag.name === 'Duty') < pageNodes.findIndex(node => typeof node.tag === 'function' && node.tag.name === 'CompanyMap'), 'duty stays with company overview before the map')
  assert.ok(!pageNodes.some(node => typeof node.tag === 'function' && node.tag.name === 'PlanCard'), 'rule management is no longer a separate card below the page')
  const duty = find(page, 'Duty'); assert.ok(duty, 'partner duty dashboard rendered')
  const dutyTree = nodes(duty.tag(duty.props))
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-duty-metric')).length, 0, 'no oversized metric cards')
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-duty-state')).length, 1, 'one clear blocker state')
  const dutyText = textOf(dutyTree)
  assert.ok(dutyText.includes('有卡点') && dutyText.includes('委托阻塞') && dutyText.includes('未排期任务'), 'blocker status uses an explicitly blocked task')
  assert.ok(dutyText.includes('1/2') && dutyText.includes('交付验收') && !dutyText.includes('已验收阶段'), 'plan progress shows completed count and the current milestone')
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-duty-review-row')).length, 5, 'blockers, plan progress, result, gap and next steps all use the same plain row layout')
  assert.ok(!dutyTree.some(node => hasClass(node, 'ac-duty-overview')), 'blockers and plan progress are no longer a separate status box')
  assert.equal(dutyTree.filter(node => node.tag === 'details' && hasClass(node, 'ac-duty-review-row')).length, 5, 'all five rows expand like the review rows')
  assert.ok(dutyText.includes('目标差距') && dutyText.includes('首要瓶颈'), 'gap narrative is shown as a gap, not as a blocker detector')
  assert.ok(dutyText.includes('复盘结果') && !dutyText.includes('已核实结果'), 'partner-reported results are not presented as independently verified')
  assert.ok(dutyText.includes('可直接拍板') && dutyText.includes('先请你拍板') && dutyText.includes('调研') && dutyText.includes('下载'), 'policy is translated into direct decisions and escalation items')
  assert.ok(dutyTree.some(node => hasClass(node, 'ac-duty-admin')), 'goals and records are folded into the duty panel')
  assert.ok(!dutyTree.some(node => hasClass(node, 'ac-feedback-state')) && !dutyText.includes('已回应'), 'old green addressed-feedback block is removed')
  const dutyRoot = dutyTree.find(node => node.tag === 'div' && hasClass(node, 'ac-duty'))
  assert.ok(dutyRoot && textOf(dutyRoot.children[0]).includes('AI合伙人值班'), 'duty heading says AI partner')
  assert.ok(dutyRoot && hasClass(dutyRoot.children[1], 'ac-duty-feedback'), 'feedback input sits directly under the duty heading')
  assert.ok(!dutyTree.some(node => node.tag === 'details' && hasClass(node, 'ac-duty-feedback')), 'feedback form is expanded by default, not hidden in a disclosure')
  assert.ok(dutyTree.some(node => node.tag === 'textarea' && hasClass(node, 'ac-feedback-input') && typeof node.props.onPaste === 'function'), 'feedback input is an expanded textarea that accepts pasted images')
  const plan = dutyTree.find(node => typeof node.tag === 'function' && node.tag.name === 'PlanCard')
  assert.ok(plan && !nodes(plan.tag(plan.props)).some(node => node.tag === 'h2'), 'expanded goal settings do not repeat the section heading')
  company.efficiencyPartner.maintenanceAccess = { sessionId: 'efficiency-role', repository: 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company', preset: 'danger-full-access', grantedBy: 'owner', grantedAt: iso(now) }
  const grantedWork = nodes(positionsWork.tag({ ...positionsWork.props, openSession() {}, startPosition() {} }))
  assert.ok(grantedWork.some(node => hasClass(node, 'ac-access-tag') && textOf(node).includes('已授权维护插件')), 'roster confirms granted maintenance access')
  assert.ok(!grantedWork.some(node => textOf(node) === '申请权限并创建'), 'granted partner is opened instead of requesting creation')
  delete company.efficiencyPartner.maintenanceAccess

  company.commissions.find(job => job.id === 'j3').status = 'active'
  company.partnerReview.gap = '暂无重大卡点'
  assert.ok(textOf(nodes(duty.tag(duty.props))).includes('暂无卡点'), 'plain-language no-blocker gap stays clear')
  company.partnerReview.gap = '距目标还差两项验收'
  assert.ok(textOf(nodes(duty.tag(duty.props))).includes('暂无卡点'), 'gap narrative alone does not create a blocker')
  company.asks = [{ id: 'ask-open', status: 'open' }]
  const waiting = textOf(nodes(duty.tag(duty.props)))
  assert.ok(waiting.includes('有卡点') && waiting.includes('待你拍板 1'), 'open owner decisions are counted as blockers')
  company.asks = []
  company.plan.milestones = company.plan.milestones.map(step => ({ ...step, status: 'done' }))
  const allDone = textOf(nodes(duty.tag(duty.props)))
  assert.ok(allDone.includes('全部里程碑已完成') && !allDone.includes('尚未填写里程碑'), 'completed plan is distinguished from a missing plan')
  company.plan.milestones = [
    { id: 'mb', title: '等待账号配置', owner: 'partner', dueAt: iso(now + 3 * 3600000), status: 'blocked', note: '' },
    { id: 'mp', title: '后续计划', owner: 'partner', dueAt: iso(now + 6 * 3600000), status: 'planned', note: '' },
  ]
  const blockedPlan = textOf(nodes(duty.tag(duty.props)))
  assert.ok(blockedPlan.includes('等待账号配置') && blockedPlan.includes('里程碑阻塞') && !blockedPlan.includes('后续计划'), 'earliest blocked milestone is shown as the current step, ahead of later planned work')

  view = undefined
  const contextMap = find(page, 'CompanyMap')
  const contextRoot = contextMap.tag(contextMap.props)
  const tabs = nodes(contextRoot).filter(node => node.tag === 'button' && node.props?.role === 'tab')
  assert.equal(textOf(tabs[0]), '飞书通信')
  assert.equal(textOf(tabs[1]).trim(), 'Context Hub')
  assert.match(textOf(tabs[2]), /^文档章节/)
  assert.match(textOf(tabs[3]), /^资源库/)
  assert.equal(tabs[1].props.id, 'ac-context-tab-network')
  assert.equal(tabs[1].props['aria-controls'], 'ac-context-network')
  assert.equal(tabs[1].props['aria-selected'], false)
  const networkPanel = nodes(contextRoot).find(node => node.props?.id === 'ac-context-network')
  assert.equal(networkPanel?.props?.role, 'tabpanel')
  assert.equal(networkPanel?.props?.['aria-labelledby'], 'ac-context-tab-network')
  assert.equal(networkPanel?.props?.hidden, true, 'network panel is hidden until selected')
  assert.equal(tabs[0].props['aria-selected'], true)
  assert.equal(tabs[0].props['aria-controls'], 'ac-context-feishu')
  const logo = tabs[0].children[0]
  assert.equal(logo.tag.name, 'FeishuLogo')
  const logoNode = logo.tag(logo.props)
  assert.equal(logoNode.tag, 'svg')
  assert.ok(hasClass(logoNode, 'ac-feishu-logo') && nodes(logoNode).filter(node => node.tag === 'path').length === 5, 'Feishu mark is rendered inside the first tab')
  const hubLogo = tabs[1].children[0]
  assert.equal(hubLogo.tag.name, 'ContextHubIcon', 'Context Hub tab uses the Context Hub icon component')
  const hubLogoNode = hubLogo.tag(hubLogo.props)
  const hubShapes = nodes(hubLogoNode)
  assert.equal(hubLogoNode.tag, 'svg')
  assert.ok(hasClass(hubLogoNode, 'ac-context-hub-logo'))
  assert.equal(hubShapes.filter(node => node.tag === 'circle').length, 3, 'Context Hub mark has three nodes')
  assert.equal(hubShapes.filter(node => node.tag === 'path').length, 1, 'Context Hub mark keeps the standalone icon path structure')
  assert.equal(hubShapes.find(node => node.tag === 'path').props.d, 'M10.7 6.8 6.2 16M13.3 6.8 17.8 16M7.2 18h9.6', 'Context Hub mark matches the standalone Context Hub plugin icon')
  const feishuPanel = find(contextRoot, 'FeishuPanel')
  assert.ok(feishuPanel, 'Feishu communications tab is the default visible panel')
  const feishuText = textOf(feishuPanel.tag(feishuPanel.props))
  assert.ok(feishuText.includes('登录 / 重新授权飞书') && feishuText.includes('刷新状态'), 'Feishu tab contains in-panel sign-in and refresh controls before bindings load')
  assert.ok(!feishuText.includes('公司飞书通信') && !feishuText.includes('官方长连接'), 'the redundant lower Feishu summary is removed')
  assert.ok(feishuText.includes('统一管理本公司的飞书通信') && feishuText.includes('角色专属机器人') && feishuText.includes('每个角色一个机器人'), 'Feishu tab explains shared account and role-specific bots')
  assert.equal(feishuText.includes('旧版全局实时桥'), false, 'the removed legacy global bridge no longer appears in the panel')
  assert.equal(feishuText.includes('im.route'), false, 'status cards show translated labels, never raw locale keys')
  assert.ok(feishuText.includes('公司飞书绑定') && feishuText.includes('绑定飞书账号'), 'Feishu tab exposes the per-company account binding inside the unified context')
  assert.equal(feishuText.includes('更换机器人'), false)
  const inertEffect = react.useEffect, savedFetch = globalThis.fetch
  try {
    react.useEffect = callback => {
      const cleanup = callback()
      assert.ok(cleanup === undefined || typeof cleanup === 'function', 'effect callbacks must never return the Feishu status promise as a cleanup')
    }
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ ok: true, auth: {}, runtime: null }) })
    feishuPanel.tag(feishuPanel.props)
  } finally {
    react.useEffect = inertEffect
    if (savedFetch === undefined) delete globalThis.fetch
    else globalThis.fetch = savedFetch
  }
  const savedUseState = react.useState
  const renderFeishu = binding => {
    let index = 0
    react.useState = initial => {
      const position = index++
      if (position === 4) return [binding, () => {}]
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    }
    try { return nodes(feishuPanel.tag(feishuPanel.props)) } finally { react.useState = savedUseState }
  }
  const runningBot = { id: 'bot-ui', label: 'MuningRing', platform: 'lark', enabled: true, state: { kind: 'running' }, boundCompany: { self: true } }
  const partnerRole = { id: 'partner', kind: 'partner', name: '业务合伙人', sessionId: 'session-p', bound: true, botId: 'bot-ui', label: 'MuningRing', state: { kind: 'running' }, check: { kind: 'ready' }, access: { audience: 'owner', usersCount: 1, chatsCount: 0, writable: true, canRestrictOwner: true } }
  const marketingRole = { id: 'pos-marketing', kind: 'position', name: '营销获客', sessionId: 'session-m', bound: false, botId: null, label: '', state: null, check: null, access: null }
  const lockedBindings = {
    capabilities: { imBundle: true, accountActions: true },
    account: { bound: true, userReady: true, userName: 'MuningRing', sharedBy: 2 },
    bot: { bound: true, botId: 'bot-ui', label: 'MuningRing', state: { kind: 'running' }, check: { kind: 'ready' } },
    roles: [partnerRole, marketingRole],
    access: { audience: 'owner', usersCount: 1, chatsCount: 0, writable: true, canRestrictOwner: true },
    route: { enabled: true }, availableBots: [runningBot], provision: null, connector: {},
  }
  let locked = renderFeishu(lockedBindings), lockedText = textOf(locked)
  for (const phrase of ['接入顺序', '共享飞书账号', '角色专属机器人', '群内交流', '实时路由', '下一步：角色专属机器人', '1/2 个角色机器人', '角色专属机器人', '业务合伙人', '营销获客', '仅创建者可对话', '允许群成员对话', '删除并重建', '创建机器人', '全部创建（1）']) assert.ok(lockedText.includes(phrase), phrase)
  const routeStep = locked.find(node => node.tag === 'li' && hasClass(node, 'ac-im-flow-step') && textOf(node).includes('实时路由'))
  const routeButtons = locked.filter(node => node.tag === 'button' && ['开启实时路由', '关闭实时路由'].includes(textOf(node).trim()))
  assert.equal(routeButtons.length, 1, 'the route action has exactly one entry point')
  assert.ok(routeStep && nodes(routeStep).includes(routeButtons[0]), 'the route action is located in step four, not below the bindings')
  assert.equal(textOf(routeButtons[0]).trim(), '关闭实时路由')
  assert.equal(routeButtons[0].props.disabled, false, 'enabled routing can still be turned off when another role is not ready')
  assert.equal(locked.filter(node => node.tag === 'button' && textOf(node).trim() === '刷新状态').length, 1, 'only the top refresh action remains')
  assert.equal(locked.filter(node => hasClass(node, 'ac-im-status')).length, 1, 'only the account-and-roles cards remain')
  assert.ok(lockedText.includes('MuningRing · •••• · 仅创建者可对话') || lockedText.includes('MuningRing'), 'role card shows the bot identity')
  assert.ok(!locked.some(node => node.tag === 'button' && ['绑定机器人', '更换机器人', '解绑机器人'].includes(textOf(node).trim())), 'no manual bind, swap, or unbind controls remain')
  const confirmSaved = globalThis.window.confirm
  let flowConfirmCalls = 0
  globalThis.window.confirm = () => { flowConfirmCalls += 1; return true }
  const calls = []
  const fetchSaved = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    calls.push({ url, body: options?.body ? JSON.parse(options.body) : null })
    return { ok: true, status: 200, json: async () => ({ ok: true }) }
  }
  try {
    const allow = locked.find(node => node.tag === 'button' && textOf(node).trim() === '允许群成员对话')
    assert.ok(allow && allow.props.disabled === false, 'owner can open group-member access directly from the company panel')
    allow.props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls.at(-1).body, { action: 'feishu_bot_audience', mode: 'everyone', roleId: 'partner', dir: company.dir })
    const createRole = locked.find(node => node.tag === 'button' && textOf(node).trim() === '创建机器人')
    assert.ok(createRole && createRole.props.disabled === false, 'a missing role can be created even while routing is already on for other roles')
    createRole.props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls.at(-1).body, { action: 'feishu_bot_provision_start', roleId: 'pos-marketing', label: '画板样例 · 营销获客', dir: company.dir })
    const createAll = locked.find(node => node.tag === 'button' && textOf(node).trim() === '全部创建（1）')
    assert.ok(createAll && createAll.props.disabled === false, 'missing roles can be created as one sequential batch')
    createAll.props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls.at(-1).body, { action: 'feishu_bot_provision_all', dir: company.dir })
    const remove = locked.find(node => node.tag === 'button' && textOf(node).trim() === '删除并重建')
    assert.ok(remove && remove.props.disabled === false, 'each role bot can be reset by delete and recreate')
    remove.props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls.at(-1).body, { action: 'feishu_bot_delete', roleId: 'partner', dir: company.dir })
    assert.equal(flowConfirmCalls, 2, 'broadening access and deleting a role bot both require confirmation')
  } finally {
    globalThis.fetch = fetchSaved
    if (confirmSaved === undefined) delete globalThis.window.confirm
    else globalThis.window.confirm = confirmSaved
  }

  const reusableBindings = {
    ...lockedBindings, route: { enabled: false }, bot: { bound: false }, access: null,
    roles: [{ ...partnerRole, bound: false, botId: null, label: '', state: null, check: null, access: null }, { ...marketingRole }],
    availableBots: [{ ...runningBot, id: 'bot-reusable', label: '可复用机器人', boundCompany: null }],
  }
  const reusable = renderFeishu(reusableBindings)
  const blockedRoute = reusable.find(node => node.tag === 'button' && textOf(node).trim() === '开启实时路由')
  assert.ok(blockedRoute?.props.disabled && blockedRoute.props.title, 'route activation stays blocked with a clear reason until a role is ready')
  const createButtons = reusable.filter(node => node.tag === 'button' && textOf(node).trim() === '创建机器人')
  assert.equal(createButtons.length, 2, 'every missing role has its own create control')
  assert.ok(createButtons.every(button => button.props.disabled === false), 'create is actionable with automatic role-specific names')
  assert.ok(textOf(reusable).includes('机器人名称：画板样例 · 业务合伙人'), 'the business partner preview also carries the role suffix')
  assert.equal(reusable.some(node => node.tag === 'select'), false, 'existing bots are never offered for selection or rebinding')
  assert.equal(reusable.some(node => node.tag === 'button' && ['绑定机器人', '更换机器人'].includes(textOf(node).trim())), false)
  const runningBatch = renderFeishu({
    ...reusableBindings,
    provision: { id: 'prov-batch', running: true, roleId: 'pos-marketing', roleName: '营销获客', notice: { url: 'https://open.feishu.cn/page?batch=1', code: 'BATCH' } },
    provisionBatch: { id: 'batch-1', status: 'running', running: true, roleIds: ['pos-marketing'], completedRoleIds: [], currentRoleId: 'pos-marketing', currentRoleName: '营销获客', total: 1, completed: 0, error: '' },
  })
  const runningBatchText = textOf(runningBatch)
  assert.ok(runningBatchText.includes('正在批量创建：营销获客（0/1）'), 'batch progress names the current role and completed count')
  const blockedCreateAll = runningBatch.find(node => node.tag === 'button' && textOf(node).trim() === '全部创建（2）')
  assert.equal(blockedCreateAll?.props.disabled, true, 'a running batch disables another batch while waiting for authorization')

  const unavailable = renderFeishu({
    capabilities: { imBundle: false, accountActions: true }, account: { bound: false, userReady: true, userName: 'MuningRing', sharedBy: 0, canBind: true },
    bot: { bound: false }, roles: [{ ...partnerRole, bound: false, botId: null, label: '', state: null, check: null, access: null }, { ...marketingRole }], access: null, route: { enabled: false }, availableBots: [], provision: null, connector: {},
  })
  const unavailableText = textOf(unavailable)
  assert.ok(unavailableText.includes('当前运行没有官方机器人服务') && unavailableText.includes('@deepseek-ai/dsh-im-bundle') && unavailableText.includes('刷新状态'))
  const unavailableCreates = unavailable.filter(node => node.tag === 'button' && textOf(node).trim() === '创建机器人')
  assert.equal(unavailableCreates.length, 2)
  assert.ok(unavailableCreates.every(button => button.props.disabled === true))
  assert.ok(!unavailable.some(node => node.tag === 'button' && ['绑定机器人', '更换机器人', '解绑机器人'].includes(textOf(node).trim())))
  const readyBindings = { ...lockedBindings, route: { enabled: false }, roles: [partnerRole], access: { audience: 'everyone' } }
  const ready = renderFeishu(readyBindings)
  const enableRoute = ready.find(node => node.tag === 'button' && textOf(node).trim() === '开启实时路由')
  assert.ok(enableRoute && !enableRoute.props.disabled, 'the step-four route action can enable routing when the company and bot are ready')
  const routeCalls = []
  const previousFetch = globalThis.fetch
  globalThis.fetch = async (url, options) => {
    routeCalls.push({ url, body: options?.body ? JSON.parse(options.body) : null })
    return { ok: true, status: 200, json: async () => ({ ok: true }) }
  }
  try {
    enableRoute.props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    routeButtons[0].props.onClick()
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(routeCalls.map(call => call.body), [
      { action: 'feishu_enable', dir: company.dir },
      { action: 'feishu_disable', dir: company.dir },
    ], 'the relocated button keeps both existing route operations')
  } finally {
    globalThis.fetch = previousFetch
  }
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)) } })
  try {
    let resource = find(contextRoot, 'ResourceLibrary')
    let resourceTree = nodes(resource.tag(resource.props))
    assert.ok(resourceTree.some(node => hasClass(node, 'ac-resource-warning')), 'resource skip warning is visible before dismissal')
    const dismiss = resourceTree.find(node => node.tag === 'button' && node.props?.['aria-label'] === '关闭提示')
    assert.ok(dismiss, 'resource warning has an accessible close button')
    dismiss.props.onClick()
    const storageKey = 'agent-company:resource-warning:sample'
    assert.equal(store.get(storageKey), 'skipped:8,12,43')
    resourceTree = nodes(resource.tag(resource.props))
    assert.ok(!resourceTree.some(node => hasClass(node, 'ac-resource-warning')) && !textOf(resourceTree).includes('跳过'), 'dismissed warning and skipped-count reminder stay hidden')
    resource.props.lib.skipped = [8, 12, 43, 50]
    resourceTree = nodes(resource.tag(resource.props))
    assert.ok(resourceTree.some(node => hasClass(node, 'ac-resource-warning')), 'a changed warning reappears so new problems are not hidden')
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
    else delete globalThis.localStorage
  }

  company.plan.endAt = iso(now + 25 * 86400000)
  const wideGantt = nodes(board('gantt'))
  const wideChart = wideGantt.find(node => node.tag === 'svg' && hasClass(node, 'ac-gantt-chart'))
  assert.ok(parseFloat(wideChart.props.style.width) > 1500, 'a multi-week plan gets a wider scrollable time axis')
  assert.ok(wideGantt.filter(node => node.tag === 'text' && hasClass(node, 'ac-chart-tick')).length >= 20, 'daily ticks replace the coarse fixed seven-label scale')

  const openedSessions = []
  company.asks = [{ id: 'ask-open-session', status: 'open', question: '请核对本次交付', ownerAction: 'login', ownerSessionId: 'session-asker', ownerRoleId: 'pos-a' }]
  const approvalPage = slots.main({ t, openSession: id => openedSessions.push(id), startPosition() {} })
  const askNode = find(approvalPage, 'AskItem'); assert.ok(askNode, 'approval card rendered')
  let askTree = askNode.tag(askNode.props)
  let openButton = nodes(askTree).find(node => node.tag === 'button' && textOf(node).trim() === '进入会话')
  assert.ok(openButton, 'approval card has an open-session button')
  assert.equal(openButton.props.disabled, false)
  assert.equal(askTree.children[0].props.className, 'ac-ask-head', 'the button lives in the approval card header')
  assert.ok(nodes(askTree.children[0]).includes(openButton), 'the open-session button is in the header top-right')
  openButton.props.onClick()
  assert.deepEqual(openedSessions, ['session-asker'], 'the button opens the asking member session')
  company.asks[0].ownerSessionId = ''
  const fallbackPage = slots.main({ t, openSession: id => openedSessions.push(id), startPosition() {} })
  const fallbackAsk = find(fallbackPage, 'AskItem')
  askTree = fallbackAsk.tag(fallbackAsk.props)
  openButton = nodes(askTree).find(node => node.tag === 'button' && textOf(node).trim() === '进入会话')
  assert.equal(openButton.props.disabled, false, 'old asks can fall back to the currently bound role session')
  openButton.props.onClick()
  assert.equal(openedSessions.at(-1), 'role')
  company.asks[0].ownerRoleId = 'missing-role'
  const unboundPage = slots.main({ t, openSession: id => openedSessions.push(id), startPosition() {} })
  const unboundAsk = find(unboundPage, 'AskItem')
  askTree = unboundAsk.tag(unboundAsk.props)
  openButton = nodes(askTree).find(node => node.tag === 'button' && textOf(node).trim() === '进入会话')
  assert.equal(openButton.props.disabled, true, 'no bound session leaves a disabled button with an explanation')
  assert.match(openButton.props.title, /没有可进入的会话/)

  company.asks = []
  state.data.toolApprovals = [{
    id: 'tool-visible-1', sessionId: 'session-generic', toolName: 'plugin_manager',
    reason: '允许本次操作使用 danger-full-access 权限：plugin_manager {...}', askedAt: iso(now),
  }]
  const toolDecisions = []
  const toolPage = slots.main({ t, openSession: id => openedSessions.push(id), startPosition() {} })
  const toolNode = find(toolPage, 'ToolApprovalItem'); assert.ok(toolNode, 'native tool approval renders in the approvals area')
  const toolTree = toolNode.tag({ ...toolNode.props, onDecision: (approval, decision) => toolDecisions.push([approval.id, decision]) })
  const toolText = textOf(toolTree)
  for (const phrase of ['工具权限审批 · DSH', 'plugin_manager', '其他 DSH 会话', '允许一次', '拒绝', '仅本次允许']) assert.ok(toolText.includes(phrase), phrase)
  assert.ok(toolText.includes('danger-full-access'), 'the approval reason supplied by DSH is visible')
  const toolButtons = nodes(toolTree).filter(node => node.tag === 'button')
  const allowButton = toolButtons.find(node => textOf(node).trim() === '允许一次')
  const rejectButton = toolButtons.find(node => textOf(node).trim() === '拒绝')
  const openToolButton = toolButtons.find(node => textOf(node).trim() === '进入会话')
  assert.ok(allowButton && rejectButton && openToolButton)
  allowButton.props.onClick(); rejectButton.props.onClick(); openToolButton.props.onClick()
  assert.deepEqual(toolDecisions, [['tool-visible-1', 'allowed-once'], ['tool-visible-1', 'rejected']])
  assert.equal(openedSessions.at(-1), 'session-generic')
  const pulse = slots['sidebar.panellist.trailing']({ wide: true, t })
  assert.equal(pulse.children[0], '待审批 1', 'the sidebar pending badge includes native tool approvals')
  state.data.toolApprovals = []

  const controlPage = slots.main({ t, openSession() {}, startPosition() {} })
  const controlHeader = nodes(controlPage).find(node => hasClass(node, 'ac-head'))
  assert.deepEqual(nodes(controlHeader).filter(node => node.tag === 'button').map(textOf).map(value => value.trim()),
    ['设置', '新建公司', '导入公司包'], 'the top header manages settings plus company creation and import')
  const firstEntry = state.data.companies[0]
  assert.ok(!nodes(controlPage).some(node => hasClass(node, 'ac-runbar')), 'no extra run explanation strip')
  const heroActions = nodes(controlPage).find(node => hasClass(node, 'ac-hero-actions'))
  assert.ok(heroActions, 'the company card groups its action buttons at top right')
  const heroButtons = nodes(heroActions).filter(node => node.tag === 'button')
  assert.deepEqual(heroButtons.map(textOf).map(value => value.trim()), ['暂停运行', '导出公司包'], 'pause sits immediately left of export')
  const runButton = heroButtons[0]
  assert.ok(hasClass(runButton, 'ac-run-toggle') && hasClass(runButton, 'pause'))
  assert.match(runButton.props['aria-label'], /暂停运行：画板样例/)
  firstEntry.company.paused = true
  const pausedPage = slots.main({ t, openSession() {}, startPosition() {} })
  const pausedRun = nodes(pausedPage).find(node => node.tag === 'button' && hasClass(node, 'ac-run-toggle'))
  assert.ok(hasClass(pausedRun, 'start'))
  assert.equal(textOf(pausedRun).trim(), '开始运行')
  assert.match(pausedRun.props['aria-label'], /开始运行：画板样例/)
  firstEntry.company.paused = false

  const pausedCompany = structuredClone(firstEntry.company)
  pausedCompany.name = '第二家公司'
  pausedCompany.dir = 'second'
  pausedCompany.paused = true
  pausedCompany.needsHandoff = false
  state.data.companies.push({ ...structuredClone(firstEntry), dir: 'second', workspaceId: 'ws-second', company: pausedCompany })
  const multiPage = slots.main({ t, openSession() {}, startPosition() {} })
  const multiNodes = nodes(multiPage)
  const chips = multiNodes.filter(node => node.tag === 'button' && hasClass(node, 'ac-chip'))
  assert.equal(chips.length, 2)
  assert.ok(textOf(chips[0]).includes('运行中'))
  assert.ok(textOf(chips[1]).includes('已暂停'))
  const outerSwitcher = multiNodes.find(node => hasClass(node, 'ac-switcher'))
  const outerButtons = nodes(outerSwitcher).filter(node => node.tag === 'button')
  assert.equal(outerButtons.length, 2)
  assert.ok(outerButtons.every(node => hasClass(node, 'ac-chip')), 'company tabs only select a company')
  assert.ok(!multiNodes.some(node => hasClass(node, 'ac-chip-run')), 'no run or pause action lives outside the selected company card')
  const interiorRun = nodes(multiNodes.find(node => hasClass(node, 'ac-hero'))).filter(node => node.tag === 'button' && hasClass(node, 'ac-run-toggle'))
  assert.equal(interiorRun.length, 1, 'the only run control is inside the selected company card')
  assert.equal(textOf(interiorRun[0]).trim(), '暂停运行')

  const longTitle = '我们公司的长期委托需要清楚说明当前要解决的问题、验收标准、截止时间和下一步安排，并在多次推进后保留完整背景与证据。'.repeat(6)
  company.commissions.push({ id: 'legacy-long-title', title: longTitle, owner: 'partner', status: 'active', detail: '保留详情', progress: '已保留进展', evidence: '已保留证据' })
  const longPage = slots.main({ t, openSession() {}, startPosition() {} })
  const longWork = find(longPage, 'CompanyWork'); assert.ok(longWork)
  const longWorkTree = nodes(longWork.tag({ ...longWork.props, openSession() {}, startPosition() {} }))
  const longRow = longWorkTree.find(node => typeof node.tag === 'function' && node.tag.name === 'CommissionRow' && node.props.item.id === 'legacy-long-title')
  assert.ok(longRow)
  const rowTree = nodes(longRow.tag(longRow.props))
  const rowSummary = rowTree.find(node => node.tag === 'summary')
  const summaryTitle = textOf(nodes(rowSummary).find(node => node.tag === 'strong'))
  assert.ok(summaryTitle.length < 100, 'long commission titles are capped in the collapsed row')
  assert.ok(summaryTitle.endsWith('…') && summaryTitle.includes('我们公司的长期委托'), 'the summary keeps a readable title prefix')
  const rowBody = rowTree.find(node => hasClass(node, 'ac-brief-body'))
  assert.ok(textOf(rowBody).includes(longTitle), 'expanding a commission exposes its full title')
  const styleText = nodes(longPage).find(node => node.tag === 'style').children[0]
  assert.match(styleText, /\.ac-brief > summary > strong \{[^}]*min-width:0;[^}]*overflow:hidden;[^}]*text-overflow:ellipsis;[^}]*white-space:nowrap;[^}]*\}/)
  assert.ok(!styleText.includes('min-width:max-content'), 'long summaries cannot force their column wider than its grid track')
  state.data.companies.pop()
})
