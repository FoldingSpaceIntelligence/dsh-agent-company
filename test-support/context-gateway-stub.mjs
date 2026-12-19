/**
 * Tiny in-memory protocol double for the plugin's client tests.
 *
 * The real hub implementation and its exhaustive tests live in the separate
 * FoldingSpaceIntelligence/agent-context-hub repository. This file only
 * implements the responses needed to exercise the plugin's network client and
 * owner-only route; it is not shipped and is never a production service.
 */
import http from 'node:http'
import { randomBytes } from 'node:crypto'

const token = prefix => `${prefix}_${randomBytes(18).toString('base64url')}`
const iso = () => new Date().toISOString()
const id = prefix => `${prefix}_${randomBytes(8).toString('hex')}`

export function createGateway() {
  const networks = []
  const membersByToken = new Map()
  const devicesByToken = new Map()
  const flows = new Map()
  const pairings = new Map()

  function readJson(req) {
    return new Promise((resolve, reject) => {
      const chunks = []
      req.on('data', chunk => { if (Buffer.concat(chunks).length + chunk.length > 2 * 1024 * 1024) reject(new Error('body too large')); else chunks.push(chunk) })
      req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}) } catch { reject(new Error('invalid JSON')) } })
      req.on('error', reject)
    })
  }
  function publicNetwork(network) { return { id: network.id, name: network.name, joinPolicy: 'invite-only', createdAt: network.createdAt } }
  function publicMember(member, network) {
    return { id: member.id, kind: member.kind, name: member.name, ownerHumanId: member.ownerHumanId || null, networkRole: member.kind === 'organization' ? member.networkRole : undefined,
      verified: member.verifiedBy || null, memberships: member.kind === 'human' ? member.memberships || [] : undefined, networkId: network.id }
  }
  function access(req) {
    const header = String(req.headers.authorization || '')
    return header.startsWith('Bearer ') ? membersByToken.get(header.slice(7)) || null : null
  }
  function deviceAccess(req) {
    const header = String(req.headers.authorization || '')
    return header.startsWith('Bearer ') ? devicesByToken.get(header.slice(7)) || null : null
  }
  function send(res, status, data) {
    const body = JSON.stringify(data)
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body) })
    res.end(body)
  }
  function ownerOf(network, org) { return network.members.find(member => member.id === org.ownerHumanId) || null }
  function addHuman(network, name) {
    const human = { id: id('hum'), kind: 'human', name, memberships: [{ organizationId: null, role: 'owner', title: '所有者', departmentId: null, managerId: null, status: 'active' }], joinedAt: iso() }
    network.members.push(human)
    return human
  }
  function overview(network, member) {
    const owner = ownerOf(network, member)
    const ids = new Set([member.id, 'broadcast'])
    return { ok: true, network: publicNetwork(network), me: publicMember(member, network), owner: owner ? publicMember(owner, network) : null,
      members: network.members.map(item => publicMember(item, network)), items: network.items,
      links: network.links, messages: network.messages.filter(item => item.fromMemberId === member.id || item.toMemberId === member.id || ids.has(item.toMemberId)),
      notifications: network.notifications.filter(item => item.recipientMemberId === owner?.id),
      devices: network.devices.filter(item => item.ownerHumanId === owner?.id).map(({ tokenHash, ...safe }) => ({ ...safe, paired: true })) }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`)
      const path = url.pathname.replace(/\/+$/, '') || '/'
      const method = req.method || 'GET'
      const base = `http://${req.headers.host || '127.0.0.1'}`
      if (method === 'GET' && path === '/v1/health') {
        return send(res, 200, { ok: true, service: 'unified-context-gateway', version: '0.3.0', auth: { provider: 'feishu-dev', configured: true, mode: 'development-only' }, counts: { networks: networks.length } })
      }
      if (method === 'POST' && path === '/v1/auth/feishu/start') {
        const body = await readJson(req)
        const action = body.action
        if (action !== 'create' && action !== 'join') return send(res, 400, { ok: false, error: 'action must be create or join' })
        let network = null
        if (action === 'create') {
          if (!String(body.networkName || '').trim()) return send(res, 400, { ok: false, error: 'networkName is required' })
        } else {
          network = networks.find(item => item.invites.some(invite => invite.code === body.inviteCode && !invite.usedAt && invite.expiresAt > Date.now()))
          if (!network) return send(res, 410, { ok: false, error: '邀请码无效、已使用或已过期' })
        }
        const flow = { id: id('flow'), userCode: randomBytes(4).toString('hex').toUpperCase(), action, networkName: body.networkName || '', networkId: network?.id || null, agentId: body.agentId, companyName: body.companyName, status: 'pending', expiresAt: Date.now() + 600000 }
        flows.set(flow.id, flow)
        return send(res, 200, { ok: true, flowId: flow.id, action, networkName: flow.networkName || null, userCode: flow.userCode, verificationUrl: `${base}/auth/dev/${flow.id}`, expiresIn: 600, pollIntervalSec: 2, provider: 'feishu-dev' })
      }
      let match = path.match(/^\/auth\/dev\/(flow_[a-f0-9]+)\/approve$/)
      if (match && method === 'POST') {
        const flow = flows.get(match[1])
        if (!flow) return send(res, 410, { ok: false, error: 'flow expired' })
        const body = await readJson(req); const displayName = String(body.displayName || '').slice(0, 80)
        let network = flow.networkId ? networks.find(item => item.id === flow.networkId) : null
        if (flow.action === 'create') {
          network = { id: id('net'), name: flow.networkName, createdAt: iso(), invites: [], items: [], links: [], messages: [], notifications: [], devices: [], members: [] }
          networks.push(network)
        } else {
          const invite = network?.invites.find(item => !item.usedAt && item.expiresAt > Date.now())
          if (!invite) return send(res, 410, { ok: false, error: '邀请码已失效或已被使用' })
          invite.usedAt = iso()
        }
        const human = addHuman(network, displayName)
        const org = { id: id('org'), kind: 'organization', externalAgentId: flow.agentId, name: flow.companyName, ownerHumanId: human.id, networkRole: flow.action === 'create' ? 'admin' : 'member', verifiedBy: 'development-only', joinedAt: iso() }
        network.members.push(org)
        human.memberships[0].organizationId = org.id
        const raw = token('ucn')
        membersByToken.set(raw, { network, member: org })
        Object.assign(flow, { status: 'approved', networkId: network.id, memberId: org.id, ownerId: human.id, token: raw })
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end('身份确认完成')
        return
      }
      if (method === 'GET' && path === '/v1/auth/feishu/poll') {
        const flow = flows.get(url.searchParams.get('flowId') || '')
        if (!flow) return send(res, 200, { ok: true, status: 'expired' })
        if (flow.status !== 'approved') return send(res, 200, { ok: true, status: 'pending', expiresIn: 600 })
        const network = networks.find(item => item.id === flow.networkId), member = network.members.find(item => item.id === flow.memberId)
        return send(res, 200, { ok: true, status: 'approved', token: flow.token, member: publicMember(member, network), owner: publicMember(ownerOf(network, member), network), network: publicNetwork(network), authMethod: 'development-only' })
      }
      if (method === 'GET' && path === '/v1/overview') {
        const current = access(req); if (!current) return send(res, 401, { ok: false, error: 'valid network bearer token required' })
        return send(res, 200, overview(current.network, current.member))
      }
      if (method === 'POST' && path === '/v1/context') {
        const current = access(req); if (!current) return send(res, 401, { ok: false, error: 'valid network bearer token required' })
        const body = await readJson(req), stored = []
        for (const raw of body.items || []) {
          const { network, member } = current
          let item = network.items.find(item => item.sourceMemberId === member.id && item.key === raw.key)
          if (!item) { item = { id: id('ctx'), key: raw.key, sourceMemberId: member.id, createdAt: iso() }; network.items.push(item) }
          Object.assign(item, { kind: raw.kind, title: raw.title, content: raw.content, tags: raw.tags || [], visibility: 'network', updatedAt: iso() })
          stored.push(item)
        }
        return send(res, 200, { ok: true, stored })
      }
      if (method === 'POST' && path === '/v1/messages') {
        const current = access(req); if (!current) return send(res, 401, { ok: false, error: 'valid network bearer token required' })
        const body = await readJson(req), { network, member } = current
        if (body.toMemberId !== 'broadcast' && !network.members.some(item => item.id === body.toMemberId)) return send(res, 404, { ok: false, error: 'recipient member not found' })
        const message = { id: id('msg'), fromMemberId: member.id, toMemberId: body.toMemberId, subject: body.subject || '', body: body.body || '', createdAt: iso(), readAt: null }
        network.messages.push(message)
        return send(res, 200, { ok: true, message })
      }
      if (method === 'POST' && path === '/v1/networks/invites') {
        const current = access(req); if (!current || current.member.networkRole !== 'admin') return send(res, 403, { ok: false, error: 'network admin required' })
        const code = token('inv'), invite = { id: id('inv'), code, label: '', createdAt: iso(), usedAt: null, expiresAt: Date.now() + 7 * 24 * 3600 * 1000 }
        current.network.invites.push(invite)
        return send(res, 200, { ok: true, code, invitation: { id: invite.id, expiresAt: new Date(invite.expiresAt).toISOString(), once: true } })
      }
      if (method === 'POST' && path === '/v1/notifications') {
        const current = access(req); if (!current) return send(res, 401, { ok: false, error: 'valid network bearer token required' })
        const body = await readJson(req), { network, member } = current
        const owner = ownerOf(network, member)
        const recipient = body.toMemberId ? network.members.find(item => item.id === body.toMemberId) : owner
        if (recipient?.kind !== 'human') return send(res, 400, { ok: false, error: 'badge recipient must be a human member' })
        if (body.dedupeKey && network.notifications.some(item => item.recipientMemberId === recipient.id && item.dedupeKey === body.dedupeKey)) {
          return send(res, 200, { ok: true, deduplicated: true, notification: network.notifications.find(item => item.recipientMemberId === recipient.id && item.dedupeKey === body.dedupeKey) })
        }
        const notification = { id: id('ntf'), recipientMemberId: recipient.id, sourceMemberId: member.id, kind: body.kind, title: body.title, body: body.body || '', refId: body.refId || null, dedupeKey: body.dedupeKey || null, status: 'queued', createdAt: iso(), deliveredAt: null, ackedAt: null }
        network.notifications.push(notification)
        return send(res, 200, { ok: true, notification })
      }
      if (method === 'POST' && path === '/v1/passport/pairing-code') {
        const current = access(req); if (!current) return send(res, 401, { ok: false, error: 'valid network bearer token required' })
        const owner = ownerOf(current.network, current.member), code = String(Math.floor(Math.random() * 1000000)).padStart(6, '0')
        pairings.set(code, { network: current.network, ownerHumanId: owner.id, label: 'AI Passport', expiresAt: Date.now() + 300000 })
        return send(res, 200, { ok: true, code, expiresIn: 300, expiresAt: new Date(Date.now() + 300000).toISOString(), owner: publicMember(owner, current.network) })
      }
      if (method === 'POST' && path === '/v1/passport/pair') {
        const body = await readJson(req), pairing = pairings.get(String(body.code || ''))
        if (!pairing || pairing.expiresAt < Date.now()) return send(res, 410, { ok: false, error: 'pairing code expired or invalid' })
        pairings.delete(body.code)
        const raw = token('psp'), device = { id: id('dev'), deviceId: body.deviceId, label: pairing.label, name: pairing.label, ownerHumanId: pairing.ownerHumanId, createdAt: iso(), joinedAt: iso() }
        pairing.network.devices.push(device); devicesByToken.set(raw, { network: pairing.network, device })
        return send(res, 200, { ok: true, deviceId: body.deviceId, deviceToken: raw })
      }
      if (method === 'GET' && path === '/v1/passport/notifications') {
        const current = deviceAccess(req); if (!current) return send(res, 401, { ok: false, error: 'valid passport device token required' })
        return send(res, 200, { ok: true, deviceId: current.device.deviceId, notifications: current.network.notifications.filter(item => item.recipientMemberId === current.device.ownerHumanId) })
      }
      match = path.match(/^\/v1\/passport\/notifications\/(ntf_[a-f0-9]+)\/ack$/)
      if (match && method === 'POST') {
        const current = deviceAccess(req); if (!current) return send(res, 401, { ok: false, error: 'valid passport device token required' })
        const notification = current.network.notifications.find(item => item.id === match[1] && item.recipientMemberId === current.device.ownerHumanId)
        if (!notification) return send(res, 404, { ok: false, error: 'notification not found' })
        if (!notification.ackedAt) { notification.status = 'delivered'; notification.deliveredAt ||= iso(); notification.ackedAt = iso() }
        return send(res, 200, { ok: true, notification })
      }
      send(res, 404, { ok: false, error: 'not found' })
    } catch (error) { send(res, 400, { ok: false, error: String(error?.message || error) }) }
  })
  return {
    server, state: { networks },
    listen(port = 0, host = '127.0.0.1') { return new Promise(resolve => server.listen(port, host, () => resolve(server.address()))) },
    close() { return new Promise(resolve => server.close(resolve)) },
  }
}
