import test from 'node:test'
import assert from 'node:assert/strict'
import { createSessionApprovalBridge } from './approval-bridge.js'

function fixture() {
  const gateway = { pendingRemoteEvents: new Map(), settled: [] }
  gateway.settleRemoteEvent = (pending, outcome) => {
    if (gateway.pendingRemoteEvents.get(pending.id) !== pending) return
    gateway.pendingRemoteEvents.delete(pending.id)
    gateway.settled.push(outcome)
    pending.source?.resolve?.(outcome.value)
  }
  const ctx = { get: key => key === 'typertGateway' ? gateway : undefined, logger: { warn() {} } }
  let n = 0
  const bridge = createSessionApprovalBridge(ctx, {
    now: () => '2026-12-20T10:00:00.000Z', uuid: () => `op-${++n}`,
    locateSession: id => id === 'session-company' ? { companyDir: '/tmp/company-a', companyName: '公司 A', memberName: '市场营销负责人' } : null,
  })
  return { bridge, gateway }
}

function request(sessionId = 'session-other') {
  const controller = new AbortController()
  return { agent: { id: sessionId }, toolName: 'plugin_manager', reason: '允许本次操作使用 danger-full-access 权限：plugin_manager', signal: controller.signal, controller }
}

test('the company panel can allow or reject a tool request opened by the prepended answerer', async () => {
  const { bridge, gateway } = fixture()
  const req = request('session-company')
  let releaseRemote
  const remote = new Promise(resolve => { releaseRemote = resolve })
  const answer = bridge.handle(req, () => {
    const pending = { id: 'remote-1', frame: { event: 'approval/request', agentId: 'session-company', request: req }, source: { resolve: value => releaseRemote(value) } }
    gateway.pendingRemoteEvents.set(pending.id, pending)
    return remote
  })
  const items = bridge.list()
  assert.equal(items.length, 1)
  assert.deepEqual(items[0], {
    id: 'tool-op-1', sessionId: 'session-company', toolName: 'plugin_manager',
    reason: '允许本次操作使用 danger-full-access 权限：plugin_manager', askedAt: '2026-12-20T10:00:00.000Z',
    companyDir: '/tmp/company-a', companyName: '公司 A', memberName: '市场营销负责人',
  })
  assert.deepEqual(bridge.answer('tool-op-1', 'allowed-once'), { ok: true, outcome: 'allowed-once', toolName: 'plugin_manager', sessionId: 'session-company' })
  assert.equal(await answer, 'allowed-once')
  assert.deepEqual(gateway.settled, [{ kind: 'result', value: 'allowed-once' }], 'the browser prompt is settled with the panel decision')
  assert.equal(gateway.pendingRemoteEvents.size, 0)
  assert.equal(bridge.list().length, 0)
  assert.equal(bridge.answer('tool-op-1', 'rejected').status, 409, 'a second decision is refused')
  assert.equal(bridge.answer('tool-op-2', 'always').status, 400)
})

test('a rejection or other outcome from the original conversation removes the panel mirror and wins the race', async () => {
  const { bridge } = fixture()
  const answer = bridge.handle(request('session-other'), () => Promise.resolve('rejected'))
  const item = bridge.list()[0]
  assert.equal(item.companyDir, undefined, 'generic DSH sessions are also mirrored')
  assert.equal(await answer, 'rejected')
  assert.equal(bridge.list().length, 0)
  assert.equal(bridge.answer(item.id, 'allowed-once').status, 409)
})

test('an unavailable browser answerer leaves the request open for the company panel, and abort cancels it', async () => {
  const { bridge } = fixture()
  const req = request('session-other')
  const answer = bridge.handle(req, () => Promise.resolve('unavailable'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(bridge.list().length, 1, 'unavailable downstream does not drop the owner opportunity to decide')
  assert.equal(bridge.answer(bridge.list()[0].id, 'rejected').ok, true)
  assert.equal(await answer, 'rejected')

  const secondReq = request('session-other')
  const pending = bridge.handle(secondReq, () => new Promise(() => {}))
  assert.equal(bridge.list().length, 1)
  secondReq.controller.abort()
  assert.equal(await pending, 'cancelled')
  assert.equal(bridge.list().length, 0)
})

test('an approval that predates plugin load is hydrated and can be settled through the gateway', () => {
  const { bridge, gateway } = fixture()
  const resolved = []
  const pending = {
    id: 'gateway-42', frame: { event: 'approval/request', agentId: 'session-company', request: { toolName: 'danger-full-access', reason: '一次请求' } },
    source: { resolve: value => resolved.push(value) },
  }
  gateway.pendingRemoteEvents.set(pending.id, pending)
  const items = bridge.list()
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'tool-gateway-42')
  assert.equal(items[0].toolName, 'danger-full-access')
  assert.equal(items[0].memberName, '市场营销负责人')
  assert.equal(bridge.answer(items[0].id, 'rejected').ok, true)
  assert.deepEqual(resolved, ['rejected'])
  assert.equal(gateway.pendingRemoteEvents.size, 0)
  assert.equal(bridge.list().length, 0)
})
