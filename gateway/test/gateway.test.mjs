import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createGateway } from '../server.mjs'

async function fixture(t, options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucn-gateway-'))
  t.after(() => { assert.match(path.basename(dir), /^ucn-gateway-/); fs.rmSync(dir, { recursive: true, force: true }) })
  const dataFile = path.join(dir, 'state.json')
  const gateway = createGateway({ dataFile, devAuth: true, networkName: 'Test Context Network', ...options })
  const address = await gateway.listen(0)
  t.after(() => gateway.close())
  const base = `http://127.0.0.1:${address.port}`
  async function api(method, pathname, body, token, raw = false) {
    const headers = { accept: 'application/json' }
    if (body !== undefined) headers['content-type'] = 'application/json'
    if (token) headers.authorization = `Bearer ${token}`
    const response = await fetch(base + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
    return { status: response.status, data: raw ? await response.text() : await response.json() }
  }
  return { gateway, dataFile, base, api }
}

async function enroll(api, agentId, companyName, displayName) {
  const started = await api('POST', '/v1/auth/feishu/start', { agentId, companyName })
  assert.equal(started.status, 200, JSON.stringify(started.data))
  assert.equal(started.data.provider, 'feishu-dev')
  assert.match(started.data.verificationUrl, /\/auth\/dev\/flow_/)
  const page = await api('GET', new URL(started.data.verificationUrl).pathname, undefined, undefined, true)
  assert.equal(page.status, 200)
  assert.match(page.data, /开发模式模拟飞书身份/)
  const approved = await api('POST', `/auth/dev/${started.data.flowId}/approve`, { displayName }, undefined, true)
  assert.equal(approved.status, 200)
  assert.match(approved.data, /身份确认完成/)
  const polled = await api('GET', `/v1/auth/feishu/poll?flowId=${started.data.flowId}`)
  assert.equal(polled.status, 200)
  assert.equal(polled.data.status, 'approved')
  assert.match(polled.data.token, /^ucn_/)
  return { flowId: started.data.flowId, token: polled.data.token, member: polled.data.member, network: polled.data.network }
}

test('two Agent companies and their human owners enroll, see each other and exchange context without leaking secrets', async t => {
  const { gateway, dataFile, api } = await fixture(t)
  const health = await api('GET', '/v1/health')
  assert.equal(health.status, 200)
  assert.equal(health.data.auth.configured, true)
  assert.equal(health.data.auth.provider, 'feishu-dev')
  assert.match(health.data.network.id, /^net_/)
  const one = await enroll(api, 'agent_company_alpha', 'Alpha Company', 'Alice Owner')
  const two = await enroll(api, 'agent_company_beta', 'Beta Studio', 'Bob Owner')
  assert.notEqual(one.member.id, two.member.id)
  assert.equal(one.member.kind, 'organization')
  assert.equal(one.member.scopes.includes('context:write'), true)
  assert.ok(one.network.id)
  const me = await api('GET', '/v1/me', undefined, one.token)
  assert.equal(me.data.me.name, 'Alpha Company')
  assert.equal(me.data.owner.name, 'Alice Owner')
  const before = await api('GET', '/v1/directory', undefined, one.token)
  assert.equal(before.data.members.length, 4, 'two organizations and their two human owners')
  assert.equal(before.data.members.filter(member => member.kind === 'human').length, 2)

  const pushed = await api('POST', '/v1/context', { items: [
    { key: 'profile', kind: 'profile', title: 'Alpha Company', content: 'Builds context infrastructure. Public contact: hello@example.test', tags: ['agent-company', 'infrastructure'] },
    { key: 'need', kind: 'need', title: 'Need firmware power measurements', content: 'Want measured sleep current for ESP32-C3 badge.', tags: ['hardware'] },
  ] }, one.token)
  assert.equal(pushed.status, 200)
  assert.equal(pushed.data.stored.length, 2)
  assert.equal(pushed.data.stored[0].sourceMemberId, one.member.id)
  const other = await api('POST', '/v1/context', { items: [{ key: 'offer', kind: 'offer', title: 'Retail distribution', content: 'Can distribute across three stores.', tags: ['retail'] }] }, two.token)
  assert.equal(other.status, 200)
  const readByTwo = await api('GET', '/v1/context', undefined, two.token)
  assert.equal(readByTwo.data.items.length, 3)
  assert.ok(readByTwo.data.items.some(item => item.sourceMemberId === one.member.id))
  const upsert = await api('POST', '/v1/context', { items: [{ key: 'profile', kind: 'profile', title: 'Alpha v2', content: 'Updated shared profile', tags: [] }] }, one.token)
  assert.equal(upsert.data.stored[0].id, pushed.data.stored[0].id, 'same member+key updates one item')
  const link = await api('POST', '/v1/links', { toMemberId: two.member.id, relation: 'collaborates_with', note: 'Hardware + distribution' }, one.token)
  assert.equal(link.status, 200)
  assert.equal(link.data.link.fromMemberId, one.member.id)
  assert.equal(link.data.link.toMemberId, two.member.id)
  const message = await api('POST', '/v1/messages', { toMemberId: two.member.id, subject: 'Power test', body: 'Can we measure together?' }, one.token)
  assert.equal(message.status, 200)
  const inbox = await api('GET', '/v1/messages', undefined, two.token)
  assert.equal(inbox.data.messages.at(-1).body, 'Can we measure together?')
  const overview = await api('GET', '/v1/overview', undefined, two.token)
  assert.equal(overview.status, 200)
  assert.equal(overview.data.items.length, 3)
  assert.equal(overview.data.members.length, 4)
  assert.equal(overview.data.owner.name, 'Bob Owner')

  const saved = fs.readFileSync(dataFile, 'utf8')
  assert.equal(saved.includes(one.token), false, 'raw company bearer is hashed on disk')
  assert.equal(saved.includes(two.token), false)
  assert.equal(saved.includes('Alice Owner'), true, 'display name is allowed public profile context')
  assert.equal(saved.includes('developer-should-not-leak'), false)
  const denial = await api('POST', '/v1/messages', { toMemberId: one.member.id, body: 'no token' })
  assert.equal(denial.status, 401)
  const wrongToken = await api('POST', '/v1/links', { toMemberId: one.member.id, relation: 'collaborates_with' }, 'ucn_not-a-real-token')
  assert.equal(wrongToken.status, 401)
})

test('approval and todo notifications are deduplicated, queued for a paired passport and acknowledge idempotently', async t => {
  const { api, dataFile } = await fixture(t)
  const alpha = await enroll(api, 'agent_company_alpha', 'Alpha Company', 'Alice Owner')
  const beta = await enroll(api, 'agent_company_beta', 'Beta Studio', 'Bob Owner')
  assert.equal((await api('GET', '/v1/passport/notifications')).status, 401)
  const queued = await api('POST', '/v1/notifications', { kind: 'approval', title: '审批：是否发布 v2?', body: '请查看公司面板；本条只通知，不包含审批答复。', refId: 'ask-1', dedupeKey: 'ask:ask-1:open' }, alpha.token)
  assert.equal(queued.status, 200)
  assert.equal(queued.data.notification.status, 'queued')
  const duplicate = await api('POST', '/v1/notifications', { kind: 'approval', title: '重复', body: 'same key', refId: 'ask-1', dedupeKey: 'ask:ask-1:open' }, alpha.token)
  assert.equal(duplicate.data.deduplicated, true)
  assert.equal(duplicate.data.notification.id, queued.data.notification.id)
  const todo = await api('POST', '/v1/notifications', { kind: 'todo', title: '待办：核对报价', body: '今天 17:00 前', dedupeKey: 'todo:quote:1' }, alpha.token)
  assert.equal(todo.data.notification.kind, 'todo')
  assert.equal((await api('POST', '/v1/notifications', { kind: 'approval', title: 'bad recipient', toMemberId: beta.member.id }, alpha.token)).status, 400)
  const code = await api('POST', '/v1/passport/pairing-code', { label: 'Alice 的 AI Passport' }, alpha.token)
  assert.equal(code.status, 200)
  assert.match(code.data.code, /^\d{6}$/)
  assert.equal((await api('POST', '/v1/passport/pair', { deviceId: 'passport_alice_01', code: '000000' })).status, 410)
  const paired = await api('POST', '/v1/passport/pair', { deviceId: 'passport_alice_01', code: code.data.code })
  assert.equal(paired.status, 200)
  assert.match(paired.data.deviceToken, /^psp_/)
  assert.equal((await api('POST', '/v1/passport/pair', { deviceId: 'passport_alice_02', code: code.data.code })).status, 410, 'pairing code is one-time')
  const pending = await api('GET', '/v1/passport/notifications', undefined, paired.data.deviceToken)
  assert.equal(pending.data.notifications.length, 2)
  assert.equal(pending.data.notifications.some(item => item.recipientMemberId === beta.member.id), false)
  const ack = await api('POST', `/v1/passport/notifications/${queued.data.notification.id}/ack`, {}, paired.data.deviceToken)
  assert.equal(ack.data.notification.status, 'delivered')
  const reAck = await api('POST', `/v1/passport/notifications/${queued.data.notification.id}/ack`, {}, paired.data.deviceToken)
  assert.equal(reAck.data.notification.ackedAt, ack.data.notification.ackedAt)
  const devices = await api('GET', '/v1/passport/devices', undefined, alpha.token)
  assert.equal(devices.data.devices.length, 1)
  assert.equal(devices.data.devices[0].deviceId, 'passport_alice_01')
  assert.equal('tokenHash' in devices.data.devices[0], false)
  const saved = fs.readFileSync(dataFile, 'utf8')
  assert.equal(saved.includes(paired.data.deviceToken), false, 'raw passport token is never persisted')
  assert.equal(saved.includes(alpha.token), false)
})

test('strict validation: no silent production mock auth, bounded inputs and unknown routes', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ucn-gateway-'))
  t.after(() => { assert.match(path.basename(dir), /^ucn-gateway-/); fs.rmSync(dir, { recursive: true, force: true }) })
  const gateway = createGateway({ dataFile: path.join(dir, 'state.json'), devAuth: false })
  const address = await gateway.listen(0)
  t.after(() => gateway.close())
  const base = `http://127.0.0.1:${address.port}`
  const health = await (await fetch(`${base}/v1/health`)).json()
  assert.equal(health.auth.configured, false)
  const start = await fetch(`${base}/v1/auth/feishu/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agentId: 'agent_1234', companyName: 'Test' }) })
  assert.equal(start.status, 503)
  assert.match((await start.json()).error, /飞书鉴权尚未配置/)
  assert.equal((await fetch(`${base}/auth/dev/flow_deadbeef`)).status, 404)
  assert.equal((await fetch(`${base}/v1/does-not-exist`)).status, 401)

  const dev = await fixture(t)
  const started = await dev.api('POST', '/v1/auth/feishu/start', { agentId: 'agent_1234', companyName: 'Test' })
  const approved = await dev.api('POST', `/auth/dev/${started.data.flowId}/approve`, { displayName: 'Test Owner' }, undefined, true)
  assert.equal(approved.status, 200)
  const poll = await dev.api('GET', `/v1/auth/feishu/poll?flowId=${started.data.flowId}`)
  const token = poll.data.token
  for (const body of [
    { items: [] },
    { items: [{ key: 'x', kind: 'secret', title: 'x', content: 'x' }] },
    { items: [{ key: 'ok', kind: 'profile', title: 'x', content: 'x', visibility: 'public-everywhere' }] },
    { items: Array.from({ length: 31 }, (_, i) => ({ key: `k${i}`, kind: 'update', title: 'x', content: 'x' })) },
  ]) {
    assert.equal((await dev.api('POST', '/v1/context', body, token)).status, 400, JSON.stringify(body).slice(0, 120))
  }
  assert.equal((await dev.api('POST', '/v1/messages', { toMemberId: 'org_does_not_exist', body: 'x' }, token)).status, 404)
  assert.equal((await dev.api('POST', '/v1/links', { toMemberId: 'org_does_not_exist', relation: 'collaborates_with' }, token)).status, 404)
  assert.equal((await dev.api('GET', '/v1/does-not-exist', undefined, token)).status, 404)
  assert.equal((await dev.api('POST', '/v1/context', { items: [{ key: 'profile', kind: 'profile', title: 'x', content: 'x', tags: Array(13).fill('x') }] }, token)).status, 400)
  assert.equal((await dev.api('GET', `/v1/auth/feishu/poll?flowId=${started.data.flowId}`)).data.status, 'approved', 'polling is idempotent while flow is valid')
})
