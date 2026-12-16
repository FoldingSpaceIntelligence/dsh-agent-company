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
    createElement: (tag, props, ...children) => ({ tag, props, children }),
  }
  const t = key => zh[key]
  globalThis.window = { __ModuleLoader__: { load: value => { module = value } } }
  await import('./client.js')
  const slots = {}
  module.factory(() => react).apply({ effect: fn => fn(), locale: { register: (_name, data) => { zh = data.zh }, bind: () => t }, slots: { inject: (_name, fn) => fn(), register: (slot, component) => { slots[slot.name] = component } } })
  const now = Date.now(), iso = n => new Date(n).toISOString()
  const company = {
    name: '画板样例', paused: false, partner: { id: 'partner', name: '合伙人', sessionId: 'boss' },
    positions: [{ id: 'pos-a', name: '质检', sessionId: 'role' }], asks: [], decisions: [],
    partnerReview: { revision: 1, at: iso(now), result: '22:02 复盘：1) 已核实 title 脚本 2 正例/38 变异通过，版本 5.4.0 未下载。2) Storefront 未回传，删除 0 份。', gap: 'G1 首要瓶颈是主题库已满。营销 P1 暂缓到 G1 后；由负责人确认。G2 缺沙盒配置。iOS 0.1.82 仍待审。', next: '1) 按已批范围清理 15 份稿，再复验。2) 不下载 Liquid 5.4.0。' },
    reviewLog: [ { at: iso(now), revision: 1, result: '已核验', gap: '缺材料', next: '补齐' } ],
    plan: { summary: '按日期真实绘制', startAt: iso(now - 2 * 86400000), endAt: iso(now + 5 * 86400000), reviewEverySeconds: 600, milestones: [ { id: 'm1', title: '交付验收', owner: 'pos-a', dueAt: iso(now + 3 * 86400000), status: 'active', note: '核对证据' } ] },
    commissions: [
      { id: 'j1', title: '已完成任务', owner: 'partner', status: 'done', createdAt: iso(now - 3 * 86400000), startAt: iso(now - 2 * 86400000), dueAt: iso(now - 86400000), completedAt: iso(now) },
      { id: 'j2', title: '执行中任务', owner: 'pos-a', status: 'active', createdAt: iso(now - 86400000), startAt: iso(now - 86400000), dueAt: iso(now + 2 * 86400000), updatedAt: iso(now) },
      { id: 'j3', title: '未排期任务', owner: 'pos-a', status: 'active', createdAt: iso(now - 2 * 86400000), updatedAt: iso(now - 86400000) },
    ],
  }
  state = { data: { reviewTime: false, companies: [{ dir: 'sample', company, context: null }] } }
  const walk = (node, visit) => { if (Array.isArray(node)) return node.forEach(child => walk(child, visit)); if (!node || typeof node !== 'object') return; visit(node); (node.children || []).forEach(child => walk(child, visit)) }
  const find = (root, name) => { let found; walk(root, node => { if (!found && typeof node.tag === 'function' && node.tag.name === name) found = node }); return found }
  const nodes = tree => { const values = []; walk(tree, node => { if (node.tag) values.push(node) }); return values }
  const hasClass = (node, name) => String(node.props?.className || '').split(/\s+/).includes(name)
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
  const gantt = nodes(board('gantt'))
  const svg = gantt.find(node => node.tag === 'svg'); assert.ok(svg && hasClass(svg, 'ac-gantt-chart'))
  assert.ok(!JSON.stringify(gantt).includes('横轴是日期'), 'instruction paragraph is removed')
  const planDetails = gantt.find(node => node.tag === 'details' && hasClass(node, 'ac-plan-details'))
  assert.ok(planDetails && JSON.stringify(planDetails).includes('按日期真实绘制'), 'plan summary stays available below the chart without repeating above it')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-bar')).length, 2, 'two scheduled bars')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-record-seg')).length, 1, 'one dashed unscheduled record')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-ms-dot')).length, 1, 'milestone diamond')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-today-line')).length, 1, 'today line')
  assert.equal(gantt.filter(node => hasClass(node, 'ac-tl-card')).length, 0, 'Gantt is not a text table')
  const bars = gantt.filter(node => hasClass(node, 'ac-bar'))
  assert.ok(Math.max(...bars.map(bar => bar.props.width)) > Math.min(...bars.map(bar => bar.props.width)), 'bar width follows date span')
  const rows = gantt.filter(node => node.tag === 'g' && hasClass(node, 'ac-chart-row') && node.props?.role === 'button')
  assert.equal(rows.length, 3)
  assert.doesNotThrow(() => rows[0].props.onClick())

  const timeline = nodes(board('timeline'))
  const chart = timeline.find(node => node.tag === 'svg'); assert.ok(chart && hasClass(chart, 'ac-timeline'))
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-event')).length, 10, 'all record and plan events')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-card')).length, 10, 'events drawn as timeline cards')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-kind-now')).length, 1, 'now marker')
  assert.equal(timeline.filter(node => hasClass(node, 'ac-tl-axis')).length, 1, 'timeline axis')
  const axis = timeline.find(node => hasClass(node, 'ac-tl-axis'))
  assert.equal(axis.props.y1, axis.props.y2, 'timeline is horizontal')
  assert.ok(axis.props.x2 > axis.props.x1, 'timeline runs left to right')
  const timelineScroll = timeline.find(node => hasClass(node, 'ac-timeline-scroll'))
  assert.ok(timelineScroll && timelineScroll.children.length === 1, 'timeline viewport owns the horizontal chart')
  const eventRows = timeline.filter(node => node.tag === 'g' && hasClass(node, 'ac-tl-event') && node.props?.role === 'button')
  assert.equal(eventRows.length, 7, 'only work events select their ledger record')
  assert.doesNotThrow(() => eventRows[0].props.onClick())
  const todayButton = timeline.find(node => node.tag === 'button' && hasClass(node, 'ac-today-btn'))
  assert.ok(todayButton && todayButton.children[0].includes('今天'), 'button to jump back to today is visible')
  assert.doesNotThrow(() => todayButton.props.onClick())
  assert.ok(timeline.find(node => node.tag === 'button' && node.children?.[0]?.includes?.('刷新')), 'refresh button available')

  const page = slots.main({ t, openSession() {}, startPosition() {} })
  const duty = find(page, 'Duty'); assert.ok(duty, 'partner duty dashboard rendered')
  const dutyTree = nodes(duty.tag(duty.props))
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-duty-metric')).length, 5, 'five live company metrics')
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-review-col')).length, 3, 'results, gaps and next steps')
  assert.ok(JSON.stringify(dutyTree).includes('复盘结果') && !JSON.stringify(dutyTree).includes('已核实结果'), 'partner-reported results are not presented as independently verified')
  assert.equal(dutyTree.filter(node => hasClass(node, 'ac-point')).length, 6, 'numbered and G-prefixed points parsed without splitting version numbers')
  assert.equal(dutyTree.filter(node => node.tag === 'details' && hasClass(node, 'ac-point')).length, 6, 'long details collapse inside visual point cards')
  assert.ok(!dutyTree.some(node => node.tag === 'div' && node.props?.className === undefined && String(node.children?.[0]).includes('22:02 复盘')), 'no wall of raw review text')
})
