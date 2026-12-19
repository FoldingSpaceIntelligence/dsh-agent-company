#!/usr/bin/env node
/**
 * Unified Context Network — reference gateway (v0.2).
 *
 * Zero third-party dependencies. Run `node gateway/server.mjs --dev-auth` for a local
 * Feishu-shaped development login; production Feishu OAuth needs an app id,
 * app secret and an approved redirect URL. Raw bearer tokens, OAuth access
 * tokens and raw Feishu subject ids are never persisted in the state file.
 */
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'

export const VERSION = '0.2.0'
export const CONTEXT_KINDS = new Set(['profile', 'need', 'offer', 'capability', 'decision', 'update', 'question', 'answer', 'resource'])
export const LINK_RELATIONS = new Set(['collaborates_with', 'depends_on', 'shares_context_with', 'can_help'])
export const NOTIFICATION_KINDS = new Set(['approval', 'todo'])
const MEMBER_SCOPES = ['context:read', 'context:write', 'directory:read', 'links:write', 'messages:read', 'messages:write', 'notifications:write']
const ADMIN_SCOPES = [...MEMBER_SCOPES, 'network:admin']
const MAX_BODY = 1024 * 1024
const FLOW_TTL_MS = 10 * 60 * 1000
const PAIR_TTL_MS = 5 * 60 * 1000

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status }
}

const nowIso = () => new Date().toISOString()
const digest = value => createHash('sha256').update(String(value)).digest('hex')
const token = (prefix = 'ucn') => `${prefix}_${randomBytes(24).toString('base64url')}`
const sameHash = (left, right) => {
  const a = Buffer.from(String(left || ''), 'hex'), b = Buffer.from(String(right || ''), 'hex')
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b)
}
const text = (value, max, label, required = true) => {
  if (value === undefined || value === null) value = ''
  if (typeof value !== 'string') throw new HttpError(400, `${label} must be a string`)
  const clean = value.trim()
  if (required && !clean) throw new HttpError(400, `${label} is required`)
  if (clean.length > max) throw new HttpError(400, `${label} exceeds ${max} characters`)
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean)) throw new HttpError(400, `${label} contains control characters`)
  return clean
}
function assertId(value, label, pattern = /^[A-Za-z0-9_.:-]{4,100}$/) {
  if (typeof value !== 'string' || !pattern.test(value)) throw new HttpError(400, `${label} is invalid`)
  return value
}
function scopeCheck(member, scope) {
  if (!member?.scopes?.includes(scope)) throw new HttpError(403, `missing scope ${scope}`)
}

function emptyState() {
  // A gateway starts empty. Networks are created by verified companies; there
  // is no pre-seeded, branded or operator-owned default network.
  return { version: 2, networks: [] }
}

function loadState(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (parsed?.version === 2 && Array.isArray(parsed.networks)) return parsed
    // Migrate a v0.1 single-network file to the same multi-network shape. No
    // network is invented for an empty/new deployment.
    if (parsed?.version === 1 && parsed.network?.id) {
      const members = (parsed.members || []).map(member => member.kind === 'organization'
        ? { networkRole: 'admin', ...member } : member)
      const creator = members.find(member => member.kind === 'organization')?.id || null
      return { version: 2, networks: [{ ...parsed.network, joinPolicy: 'invite-only', createdByMemberId: creator, invites: [], members,
        items: parsed.items || [], links: parsed.links || [], messages: parsed.messages || [], notifications: parsed.notifications || [], devices: parsed.devices || [] }] }
    }
    throw new Error('unsupported state format')
  } catch (error) {
    if (error?.code !== 'ENOENT') throw new Error(`无法读取网关状态：${error.message}`)
    return emptyState()
  }
}

function saveState(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.${randomBytes(5).toString('hex')}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
  fs.renameSync(temporary, file)
}

function readJson(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > limit) { reject(new HttpError(413, 'request body too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      if (!chunks.length) return resolve({})
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('root must be an object')
        resolve(value)
      } catch { reject(new HttpError(400, 'invalid JSON body')) }
    })
  })
}

function readFormOrJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > 64 * 1024) { reject(new HttpError(413, 'request body too large')); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('error', reject)
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      try {
        const type = String(req.headers['content-type'] || '')
        if (type.includes('application/json')) resolve(JSON.parse(raw || '{}'))
        else resolve(Object.fromEntries(new URLSearchParams(raw)))
      } catch { reject(new HttpError(400, 'invalid form')) }
    })
  })
}

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
  res.end(body)
}

function html(res, status, body) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" })
  res.end(body)
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])

function publicMember(member, network) {
  return {
    id: member.id, kind: member.kind, name: member.name, about: member.about || '',
    capabilities: member.capabilities || [], scopes: member.scopes || [],
    networkRole: member.kind === 'organization' ? (member.networkRole || 'member') : undefined,
    ownerHumanId: member.ownerHumanId || null, verified: member.verifiedBy || null,
    joinedAt: member.joinedAt, ...(network?.id ? { networkId: network.id } : {}),
  }
}

function publicNetwork(network) {
  return { id: network.id, name: network.name, joinPolicy: network.joinPolicy || 'invite-only', createdAt: network.createdAt }
}

export function createGateway(options = {}) {
  const devAuth = options.devAuth === true
  const publicBaseUrl = String(options.publicBaseUrl || 'http://127.0.0.1:8787').replace(/\/+$/, '')
  const dataFile = path.resolve(options.dataFile || path.join(os.homedir(), '.dsh', 'agent-company', 'context-gateway', 'state.json'))
  const feishu = {
    appId: String(options.feishu?.appId || ''),
    appSecret: String(options.feishu?.appSecret || ''),
    scope: String(options.feishu?.scope || 'user_profile'),
    authorizeUrl: String(options.feishu?.authorizeUrl || 'https://accounts.feishu.cn/open-apis/authen/v1/authorize'),
    tokenUrl: String(options.feishu?.tokenUrl || 'https://open.feishu.cn/open-apis/authen/v2/oauth/token'),
    userInfoUrl: String(options.feishu?.userInfoUrl || 'https://open.feishu.cn/open-apis/authen/v1/user_info'),
  }
  const feishuConfigured = Boolean(feishu.appId && feishu.appSecret)
  const redirectUri = `${publicBaseUrl}/auth/feishu/callback`
  const state = loadState(dataFile)
  const flows = new Map(), pairings = new Map()
  let persist = false
  const requestBase = req => options.publicBaseUrl ? publicBaseUrl : `http://${req.headers.host || '127.0.0.1'}`
  const write = () => { saveState(dataFile, state); persist = false }
  const touch = () => { persist = true }
  const flush = () => { if (persist) write() }

  const prune = () => {
    const now = Date.now()
    for (const [id, flow] of flows) if (flow.expiresAt < now) flows.delete(id)
    for (const [code, pairing] of pairings) if (pairing.expiresAt < now) pairings.delete(code)
  }

  function bearer(req) {
    const header = String(req.headers.authorization || '')
    if (!header.startsWith('Bearer ')) return ''
    const raw = header.slice(7).trim()
    return raw || ''
  }
  function memberByToken(req) {
    const raw = bearer(req)
    if (!raw) return null
    const hashed = digest(raw)
    for (const network of state.networks) {
      const member = network.members.find(item => sameHash(item.tokenHash, hashed))
      if (member) return { network, member }
    }
    return null
  }
  function requireMember(req) {
    const access = memberByToken(req)
    if (!access) throw new HttpError(401, 'valid network bearer token required')
    return access
  }
  function deviceByToken(req) {
    const raw = bearer(req)
    if (!raw) return null
    const hashed = digest(raw)
    for (const network of state.networks) {
      const device = network.devices.find(item => sameHash(item.tokenHash, hashed))
      if (device) return { network, device }
    }
    return null
  }
  function issueMemberToken(member) {
    const raw = token('ucn')
    member.tokenHash = digest(raw)
    member.tokenRotatedAt = nowIso()
    return raw
  }
  function networkById(id) { return state.networks.find(network => network.id === id) || null }
  function memberById(network, id) { return network.members.find(member => member.id === id) || null }
  function visibleItem(member, item) {
    return item.visibility === 'network' || item.sourceMemberId === member.id
  }
  function ensureHuman(network, name, provider, subjectHash) {
    let human = network.members.find(member => member.kind === 'human' && member.identityHash === subjectHash)
    if (!human) {
      human = { id: `hum_${randomBytes(6).toString('hex')}`, kind: 'human', name, identityProvider: provider, identityHash: subjectHash, verifiedBy: provider === 'feishu' ? 'feishu-oauth' : 'development-only', scopes: [], joinedAt: nowIso() }
      network.members.push(human)
    } else human.name = name
    return human
  }
  function addOwnerLink(network, human, company) {
    if (!network.links.some(link => link.fromMemberId === human.id && link.toMemberId === company.id && link.relation === 'owner_of')) {
      network.links.push({ id: `lnk_${randomBytes(6).toString('hex')}`, fromMemberId: human.id, toMemberId: company.id, relation: 'owner_of', note: '', createdByMemberId: human.id, createdAt: nowIso() })
    }
  }

  async function approveFlow(flow, identity) {
    if (flow.expiresAt < Date.now()) throw new HttpError(410, 'authorization flow expired')
    if (flow.status === 'approved') return flow
    const name = text(identity.name, 80, 'display name')
    const provider = identity.provider === 'feishu' ? 'feishu' : 'feishu-dev'
    const subjectHash = digest(`${provider}:${identity.subject}`)
    let network, human, company
    if (flow.action === 'create') {
      network = { id: `net_${randomBytes(9).toString('hex')}`, name: flow.networkName, joinPolicy: 'invite-only', createdAt: nowIso(), createdByMemberId: null, invites: [], members: [], items: [], links: [], messages: [], notifications: [], devices: [] }
      human = ensureHuman(network, name, provider, subjectHash)
      company = { id: `org_${randomBytes(6).toString('hex')}`, kind: 'organization', externalAgentId: flow.agentId, name: flow.companyName, about: '', capabilities: [], ownerHumanId: human.id, verifiedBy: provider === 'feishu' ? 'feishu-owner' : 'development-only', networkRole: 'admin', scopes: [...ADMIN_SCOPES], joinedAt: nowIso() }
      network.members.push(company)
      network.createdByMemberId = company.id
      state.networks.push(network)
    } else {
      network = networkById(flow.networkId)
      if (!network) throw new HttpError(410, '授权对应的网络不存在')
      const invite = network.invites.find(item => item.id === flow.inviteId)
      if (!invite || invite.usedAt || !(Date.parse(invite.expiresAt) > Date.now())) throw new HttpError(410, '邀请码已失效或已被使用')
      human = ensureHuman(network, name, provider, subjectHash)
      company = network.members.find(member => member.kind === 'organization' && member.externalAgentId === flow.agentId)
      if (!company) {
        company = { id: `org_${randomBytes(6).toString('hex')}`, kind: 'organization', externalAgentId: flow.agentId, name: flow.companyName, about: '', capabilities: [], ownerHumanId: human.id, verifiedBy: provider === 'feishu' ? 'feishu-owner' : 'development-only', networkRole: 'member', scopes: [...MEMBER_SCOPES], joinedAt: nowIso() }
        network.members.push(company)
      } else {
        company.name = flow.companyName; company.ownerHumanId = human.id
      }
      invite.usedAt = nowIso(); invite.usedByMemberId = company.id
    }
    addOwnerLink(network, human, company)
    const raw = issueMemberToken(company)
    flow.status = 'approved'; flow.approvedAt = nowIso(); flow.networkId = network.id; flow.memberId = company.id; flow.humanId = human.id; flow.issuedToken = raw
    touch(); flush()
    return flow
  }

  function feishuAuthorizationUrl(flow) {
    const url = new URL(feishu.authorizeUrl)
    url.searchParams.set('client_id', feishu.appId)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('state', flow.id)
    url.searchParams.set('scope', feishu.scope)
    return String(url)
  }

  async function finishFeishuOAuth(code, flow) {
    const tokenResponse = await fetch(feishu.tokenUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ grant_type: 'authorization_code', client_id: feishu.appId, client_secret: feishu.appSecret, code, redirect_uri: redirectUri }), signal: AbortSignal.timeout(10000) })
    const tokenBody = await tokenResponse.json().catch(() => ({}))
    if (!tokenResponse.ok || tokenBody.code || !tokenBody.access_token) throw new Error('飞书用户令牌交换失败')
    const infoResponse = await fetch(feishu.userInfoUrl, { headers: { authorization: `Bearer ${tokenBody.access_token}` }, signal: AbortSignal.timeout(10000) })
    const infoBody = await infoResponse.json().catch(() => ({}))
    const who = infoBody?.data || {}
    if (!infoResponse.ok || infoBody.code || !who.open_id) throw new Error('无法读取飞书用户身份')
    const display = who.name || who.en_name || who.open_id
    return { name: display, subject: who.union_id || who.open_id, provider: 'feishu' }
  }

  function authorizationPage(res, flow) {
    if (devAuth) {
      return html(res, 200, `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Context 网络 · 开发鉴权</title><style>body{font-family:-apple-system,BlinkMacSystemFont,sans-serif;max-width:560px;margin:60px auto;padding:0 24px;color:#17212b;background:#f6f8fa}main{background:white;border:1px solid #d7dde3;border-radius:16px;padding:28px}h1{font-size:22px}code{font-size:24px;letter-spacing:3px;background:#edf2f7;padding:4px 10px;border-radius:8px}input{width:100%;box-sizing:border-box;padding:12px;border:1px solid #bbc6d1;border-radius:10px;margin:8px 0 16px}button{background:#146ef5;color:white;border:0;border-radius:10px;padding:12px 18px;font-size:16px;cursor:pointer}.warn{background:#fff4dc;padding:12px;border-radius:10px;font-size:14px;line-height:1.6}small{color:#5d6b79}</style><main><h1>公司 Context 网络</h1><p>开发模式模拟飞书身份，用于本地联调，不会访问飞书，也不能用于生产。</p><p>设备验证码 <code>${escapeHtml(flow.userCode)}</code></p><div class="warn">当前网关未配置 FEISHU_APP_ID / FEISHU_APP_SECRET。此页面只证明入网、工作证通知和消息协议的端到端流程；真实部署必须使用飞书 OAuth。</div><form method="post" action="/auth/dev/${flow.id}/approve"><label for="displayName">模拟员工姓名</label><input id="displayName" name="displayName" value="开发测试员工" maxlength="40" required><button type="submit">以该员工身份继续</button></form><p><small>批准后请回到 DSH 智能公司窗口，插件会自动完成入网。</small></p></main></html>`)
    }
    return null
  }

  async function route(req, res) {
    const url = new URL(req.url || '/', publicBaseUrl)
    const pathname = url.pathname.replace(/\/+$/, '') || '/'
    const method = req.method || 'GET'
    prune()

    if (method === 'GET' && pathname === '/v1/health') {
      const members = state.networks.flatMap(network => network.members)
      return json(res, 200, { ok: true, service: 'unified-context-gateway', version: VERSION, auth: { provider: devAuth ? 'feishu-dev' : 'feishu', configured: devAuth || feishuConfigured, mode: devAuth ? 'development-only' : 'feishu-oauth' }, counts: { networks: state.networks.length, members: members.length, organizations: members.filter(m => m.kind === 'organization').length, humans: members.filter(m => m.kind === 'human').length, items: state.networks.reduce((sum, network) => sum + network.items.length, 0), devices: state.networks.reduce((sum, network) => sum + network.devices.length, 0) } })
    }
    if (method === 'POST' && pathname === '/v1/auth/feishu/start') {
      if (!devAuth && !feishuConfigured) throw new HttpError(503, '飞书鉴权尚未配置：服务端需要 FEISHU_APP_ID、FEISHU_APP_SECRET 与已批准的回调地址')
      const body = await readJson(req, 32 * 1024)
      const agentId = assertId(body.agentId, 'agentId')
      const companyName = text(body.companyName, 100, 'companyName')
      const action = String(body.action || '')
      if (action !== 'create' && action !== 'join') throw new HttpError(400, 'action must be create or join')
      let networkName = '', networkId = null, inviteId = null
      if (action === 'create') {
        networkName = text(body.networkName, 100, 'networkName')
      } else {
        const inviteCode = text(body.inviteCode, 200, 'inviteCode')
        const inviteDigest = digest(inviteCode)
        let found = null
        for (const network of state.networks) {
          const invite = (network.invites || []).find(item => !item.usedAt && Date.parse(item.expiresAt) > Date.now() && sameHash(item.codeHash, inviteDigest))
          if (invite) { found = { network, invite }; break }
        }
        if (!found) throw new HttpError(410, '邀请码无效、已使用或已过期')
        networkId = found.network.id; inviteId = found.invite.id
      }
      if (flows.size > 500) throw new HttpError(429, 'too many pending authorization flows')
      const flow = { id: `flow_${randomBytes(18).toString('hex')}`, userCode: randomInt(0, 0xffffffff).toString(16).toUpperCase().padStart(8, '0'), status: 'pending', action, networkName, networkId, inviteId, agentId, companyName, createdAt: Date.now(), expiresAt: Date.now() + FLOW_TTL_MS }
      flows.set(flow.id, flow)
      const verificationUrl = devAuth ? `${requestBase(req)}/auth/dev/${flow.id}` : feishuAuthorizationUrl(flow)
      return json(res, 200, { ok: true, flowId: flow.id, action, networkName: flow.networkName || null, userCode: flow.userCode, verificationUrl, expiresIn: FLOW_TTL_MS / 1000, pollIntervalSec: 2, provider: devAuth ? 'feishu-dev' : 'feishu' })
    }
    if (method === 'GET' && pathname === '/v1/auth/feishu/poll') {
      const flow = flows.get(url.searchParams.get('flowId') || '')
      if (!flow) return json(res, 200, { ok: true, status: 'expired' })
      if (flow.status === 'approved') {
        const network = networkById(flow.networkId)
        const member = network ? memberById(network, flow.memberId) : null
        const owner = network && member?.ownerHumanId ? memberById(network, member.ownerHumanId) : null
        return json(res, 200, { ok: true, status: 'approved', token: flow.issuedToken, member: member ? publicMember(member, network) : null, owner: owner ? publicMember(owner, network) : null, network: network ? publicNetwork(network) : null, authMethod: member?.verifiedBy || null })
      }
      return json(res, 200, { ok: true, status: flow.expiresAt < Date.now() ? 'expired' : 'pending', expiresIn: Math.max(0, Math.ceil((flow.expiresAt - Date.now()) / 1000)) })
    }
    let match = pathname.match(/^\/auth\/dev\/(flow_[a-f0-9]+)$/)
    if (match && method === 'GET') {
      if (!devAuth) throw new HttpError(404, 'not found')
      const flow = flows.get(match[1])
      if (!flow) return html(res, 410, '<!doctype html><meta charset="utf-8"><p>授权流程不存在或已过期，请回到 DSH 重新发起。</p>')
      return authorizationPage(res, flow)
    }
    match = pathname.match(/^\/auth\/dev\/(flow_[a-f0-9]+)\/approve$/)
    if (match && method === 'POST') {
      if (!devAuth) throw new HttpError(404, 'not found')
      const flow = flows.get(match[1])
      if (!flow) return html(res, 410, '<!doctype html><meta charset="utf-8"><p>授权流程不存在或已过期，请回到 DSH 重新发起。</p>')
      const form = await readFormOrJson(req)
      await approveFlow(flow, { name: form.displayName, subject: `dev-${flow.agentId}`, provider: 'feishu-dev' })
      return html(res, 200, '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Context 网络 · 已授权</title><style>body{font-family:-apple-system,sans-serif;max-width:560px;margin:80px auto;padding:0 24px;color:#17212b}main{background:#e9f8ef;border:1px solid #a8dbbb;border-radius:16px;padding:28px}</style><main><h1>开发模式身份确认完成</h1><p>请回到 DSH 智能公司，在「Context 网络」标签等待自动入网完成。</p></main></html>')
    }
    if (pathname === '/auth/feishu/callback' && method === 'GET') {
      if (!feishuConfigured) throw new HttpError(404, 'not configured')
      const flow = flows.get(url.searchParams.get('state') || '')
      if (!flow) return html(res, 410, '<!doctype html><meta charset="utf-8"><p>登录状态不存在或已过期，请回到 DSH 重新发起。</p>')
      if (url.searchParams.get('error')) { flow.status = 'denied'; return html(res, 400, '<!doctype html><meta charset="utf-8"><p>你已取消飞书授权，可以关闭本页并回到 DSH 重试。</p>') }
      const code = url.searchParams.get('code') || ''
      if (!code) return html(res, 400, '<!doctype html><meta charset="utf-8"><p>缺少飞书授权码，请回到 DSH 重新发起。</p>')
      try {
        const identity = await finishFeishuOAuth(code, flow)
        await approveFlow(flow, identity)
        return html(res, 200, '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Context 网络 · 已授权</title><style>body{font-family:-apple-system,sans-serif;max-width:560px;margin:80px auto;padding:0 24px;color:#17212b}main{background:#e9f8ef;border:1px solid #a8dbbb;border-radius:16px;padding:28px}</style><main><h1>飞书身份确认完成</h1><p>请回到 DSH 智能公司，在「Context 网络」标签等待自动入网完成。</p></main></html>')
      } catch (error) {
        return html(res, 502, `<!doctype html><meta charset="utf-8"><p>飞书鉴权未完成：${escapeHtml(error.message)}。请回到 DSH 重试。</p>`)
      }
    }

    const passportDeviceRoute = pathname === '/v1/passport/pair' || pathname === '/v1/passport/notifications' || /^\/v1\/passport\/notifications\/ntf_[a-f0-9]+\/ack$/.test(pathname)
    const access = passportDeviceRoute ? null : requireMember(req)
    const network = access?.network || null
    const member = access?.member || null
    if (method === 'GET' && pathname === '/v1/me') {
      return json(res, 200, { ok: true, network: publicNetwork(network), me: publicMember(member, network), owner: member.ownerHumanId ? publicMember(memberById(network, member.ownerHumanId), network) : null })
    }
    if (method === 'GET' && pathname === '/v1/directory') {
      scopeCheck(member, 'directory:read')
      return json(res, 200, { ok: true, network: publicNetwork(network), members: network.members.map(item => publicMember(item, network)) })
    }
    if (pathname === '/v1/context' && method === 'GET') {
      scopeCheck(member, 'context:read')
      const since = url.searchParams.get('since') || ''
      const items = network.items.filter(item => visibleItem(member, item) && (!since || item.updatedAt > since)).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)).slice(0, 500)
      return json(res, 200, { ok: true, items, cursor: items.at(-1)?.updatedAt || since || null })
    }
    if (pathname === '/v1/context' && method === 'POST') {
      scopeCheck(member, 'context:write')
      const body = await readJson(req)
      if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) throw new HttpError(400, 'items must contain 1–30 entries')
      const stored = []
      for (const raw of body.items) {
        if (!raw || typeof raw !== 'object') throw new HttpError(400, 'each item must be an object')
        const key = assertId(raw.key, 'item key', /^[A-Za-z0-9_.:-]{2,100}$/)
        const kind = String(raw.kind || '')
        if (!CONTEXT_KINDS.has(kind)) throw new HttpError(400, 'unsupported context kind')
        const title = text(raw.title, 180, 'title')
        const content = text(raw.content, 4000, 'content')
        const tags = raw.tags === undefined ? [] : raw.tags
        if (!Array.isArray(tags) || tags.length > 12) throw new HttpError(400, 'tags must be an array of at most 12 entries')
        const cleanTags = tags.map(tag => text(tag, 32, 'tag'))
        const visibility = raw.visibility === undefined ? 'network' : raw.visibility
        if (visibility !== 'network') throw new HttpError(400, 'only network visibility is supported in v0.1')
        const now = nowIso()
        let item = network.items.find(entry => entry.sourceMemberId === member.id && entry.key === key)
        if (!item) { item = { id: `ctx_${randomBytes(7).toString('hex')}`, key, sourceMemberId: member.id, createdAt: now }; network.items.push(item) }
        Object.assign(item, { kind, title, content, tags: cleanTags, visibility, updatedAt: now })
        stored.push(item)
      }
      touch(); flush()
      return json(res, 200, { ok: true, stored })
    }
    if (pathname === '/v1/links' && method === 'GET') {
      scopeCheck(member, 'directory:read')
      return json(res, 200, { ok: true, links: network.links })
    }
    if (pathname === '/v1/links' && method === 'POST') {
      scopeCheck(member, 'links:write')
      const body = await readJson(req)
      const toMemberId = assertId(body.toMemberId, 'toMemberId')
      const target = memberById(network, toMemberId)
      if (!target) throw new HttpError(404, 'target member not found')
      if (target.id === member.id) throw new HttpError(400, 'cannot link a member to itself')
      const relation = String(body.relation || '')
      if (!LINK_RELATIONS.has(relation)) throw new HttpError(400, 'unsupported relation')
      const note = text(body.note, 300, 'note', false)
      let link = network.links.find(item => item.fromMemberId === member.id && item.toMemberId === target.id && item.relation === relation)
      if (!link) { link = { id: `lnk_${randomBytes(6).toString('hex')}`, fromMemberId: member.id, toMemberId: target.id, relation, note, createdByMemberId: member.id, createdAt: nowIso() }; network.links.push(link); touch(); flush() }
      return json(res, 200, { ok: true, link })
    }
    if (pathname === '/v1/messages' && method === 'GET') {
      scopeCheck(member, 'messages:read')
      const messages = network.messages.filter(item => item.fromMemberId === member.id || item.toMemberId === member.id || item.toMemberId === 'broadcast').slice(-300)
      return json(res, 200, { ok: true, messages })
    }
    if (pathname === '/v1/messages' && method === 'POST') {
      scopeCheck(member, 'messages:write')
      const body = await readJson(req, 32 * 1024)
      const toMemberId = body.toMemberId === 'broadcast' ? 'broadcast' : assertId(body.toMemberId, 'toMemberId')
      if (toMemberId !== 'broadcast' && !memberById(network, toMemberId)) throw new HttpError(404, 'recipient member not found')
      if (toMemberId === member.id) throw new HttpError(400, 'cannot message yourself')
      const message = { id: `msg_${randomBytes(8).toString('hex')}`, fromMemberId: member.id, toMemberId, subject: text(body.subject, 160, 'subject', false), body: text(body.body, 4000, 'body'), createdAt: nowIso(), readAt: null }
      network.messages.push(message); touch(); flush()
      return json(res, 200, { ok: true, message })
    }
    if (pathname === '/v1/networks/invites' && method === 'POST') {
      scopeCheck(member, 'network:admin')
      const body = await readJson(req, 4096)
      const label = text(body.label, 80, 'label', false)
      const requested = Number(body.expiresInSec)
      const expiresInSec = Math.max(300, Math.min(30 * 24 * 3600, Number.isFinite(requested) ? requested : 7 * 24 * 3600))
      const raw = token('inv')
      const invitation = { id: `inv_${randomBytes(8).toString('hex')}`, codeHash: digest(raw), label, createdByMemberId: member.id, createdAt: nowIso(), expiresAt: new Date(Date.now() + expiresInSec * 1000).toISOString(), usedAt: null, usedByMemberId: null }
      network.invites = network.invites || []
      network.invites.push(invitation)
      if (network.invites.length > 500) network.invites.splice(0, network.invites.length - 500)
      touch(); flush()
      return json(res, 200, { ok: true, code: raw, invitation: { id: invitation.id, label, expiresAt: invitation.expiresAt, once: true } })
    }
    if (pathname === '/v1/notifications' && method === 'POST') {
      scopeCheck(member, 'notifications:write')
      const body = await readJson(req, 32 * 1024)
      const kind = String(body.kind || '')
      if (!NOTIFICATION_KINDS.has(kind)) throw new HttpError(400, 'notification kind must be approval or todo')
      let recipient = null
      if (body.toMemberId) { recipient = memberById(network, assertId(body.toMemberId, 'toMemberId')); if (recipient?.kind !== 'human') throw new HttpError(400, 'badge recipient must be a human member') }
      else if (member.kind === 'human') recipient = member
      else recipient = memberById(network, member.ownerHumanId)
      if (!recipient) throw new HttpError(409, 'no verified human recipient for this organization')
      const title = text(body.title, 120, 'title'), noticeBody = text(body.body, 500, 'body', false)
      const refId = text(body.refId, 120, 'refId', false), dedupeKey = text(body.dedupeKey, 160, 'dedupeKey', false)
      if (dedupeKey) {
        const existing = network.notifications.find(item => item.recipientMemberId === recipient.id && item.dedupeKey === dedupeKey)
        if (existing) return json(res, 200, { ok: true, notification: existing, deduplicated: true })
      }
      const notification = { id: `ntf_${randomBytes(8).toString('hex')}`, recipientMemberId: recipient.id, sourceMemberId: member.id, kind, title, body: noticeBody, refId: refId || null, dedupeKey: dedupeKey || null, status: 'queued', createdAt: nowIso(), deliveredAt: null, ackedAt: null }
      network.notifications.push(notification)
      if (network.notifications.length > 5000) network.notifications.splice(0, network.notifications.length - 5000)
      touch(); flush()
      return json(res, 200, { ok: true, notification })
    }
    if (pathname === '/v1/passport/pairing-code' && method === 'POST') {
      const ownerHuman = member.kind === 'human' ? member : memberById(network, member.ownerHumanId)
      if (!ownerHuman) throw new HttpError(409, 'no verified human owner')
      const body = await readJson(req, 1024)
      const label = text(body.label, 60, 'label', false) || 'AI Passport'
      if (pairings.size > 500) throw new HttpError(429, 'too many pairing requests')
      const code = String(randomInt(0, 1000000)).padStart(6, '0')
      const expiresAt = Date.now() + PAIR_TTL_MS
      pairings.set(code, { networkId: network.id, ownerHumanId: ownerHuman.id, label, expiresAt })
      return json(res, 200, { ok: true, code, expiresIn: PAIR_TTL_MS / 1000, expiresAt: new Date(expiresAt).toISOString(), owner: publicMember(ownerHuman, network) })
    }
    if (pathname === '/v1/passport/pair' && method === 'POST') {
      const body = await readJson(req, 2048)
      const deviceId = assertId(body.deviceId, 'deviceId', /^[A-Za-z0-9_.:-]{4,80}$/)
      const code = String(body.code || '')
      const pairing = pairings.get(code)
      if (!pairing || pairing.expiresAt < Date.now()) throw new HttpError(410, 'pairing code expired or invalid')
      pairings.delete(code)
      const pairingNetwork = networkById(pairing.networkId)
      if (!pairingNetwork) throw new HttpError(410, 'pairing network no longer exists')
      const raw = token('psp'); const existing = pairingNetwork.devices.find(device => device.deviceId === deviceId)
      if (existing) Object.assign(existing, { tokenHash: digest(raw), ownerHumanId: pairing.ownerHumanId, label: pairing.label, updatedAt: nowIso() })
      else pairingNetwork.devices.push({ id: `dev_${randomBytes(6).toString('hex')}`, deviceId, label: pairing.label, ownerHumanId: pairing.ownerHumanId, tokenHash: digest(raw), createdAt: nowIso() })
      touch(); flush()
      return json(res, 200, { ok: true, deviceId, deviceToken: raw })
    }
    if (pathname === '/v1/passport/devices' && method === 'GET') {
      const ownerHuman = member.kind === 'human' ? member : memberById(network, member.ownerHumanId)
      const devices = network.devices.filter(device => device.ownerHumanId === ownerHuman?.id).map(({ tokenHash, ...safe }) => ({ ...safe, paired: true }))
      return json(res, 200, { ok: true, devices })
    }
    if (pathname === '/v1/passport/notifications' && method === 'GET') {
      const deviceAccess = deviceByToken(req)
      if (!deviceAccess) throw new HttpError(401, 'valid passport device token required')
      const notifications = deviceAccess.network.notifications.filter(item => item.recipientMemberId === deviceAccess.device.ownerHumanId).slice(-200)
      return json(res, 200, { ok: true, deviceId: deviceAccess.device.deviceId, notifications })
    }
    match = pathname.match(/^\/v1\/passport\/notifications\/(ntf_[a-f0-9]+)\/ack$/)
    if (match && method === 'POST') {
      const deviceAccess = deviceByToken(req)
      if (!deviceAccess) throw new HttpError(401, 'valid passport device token required')
      const item = deviceAccess.network.notifications.find(entry => entry.id === match[1] && entry.recipientMemberId === deviceAccess.device.ownerHumanId)
      if (!item) throw new HttpError(404, 'notification not found')
      if (!item.ackedAt) { item.status = 'delivered'; item.deliveredAt = item.deliveredAt || nowIso(); item.ackedAt = nowIso(); touch(); flush() }
      return json(res, 200, { ok: true, notification: item })
    }
    if (pathname === '/v1/overview' && method === 'GET') {
      scopeCheck(member, 'context:read')
      const owner = member.kind === 'human' ? member : memberById(network, member.ownerHumanId)
      const visibleItems = network.items.filter(item => visibleItem(member, item)).slice(-200)
      const messages = network.messages.filter(item => item.fromMemberId === member.id || item.toMemberId === member.id || item.toMemberId === 'broadcast').slice(-50)
      const notifications = network.notifications.filter(item => item.recipientMemberId === owner?.id).slice(-50).map(({ dedupeKey, ...safe }) => safe)
      const devices = network.devices.filter(item => item.ownerHumanId === owner?.id).map(({ tokenHash, ...safe }) => ({ ...safe, paired: true }))
      return json(res, 200, { ok: true, network: publicNetwork(network), me: publicMember(member, network), owner: owner ? publicMember(owner, network) : null, members: network.members.map(item => publicMember(item, network)), items: visibleItems, links: network.links, messages, notifications, devices })
    }
    throw new HttpError(404, 'not found')
  }

  const server = http.createServer((req, res) => {
    route(req, res).catch(error => {
      const status = Number.isInteger(error?.status) ? error.status : 500
      if (!res.headersSent) json(res, status, { ok: false, error: error?.message || String(error) })
      else res.end()
    })
  })
  return {
    server, state, dataFile, flows, pairings,
    listen(port = 0, host = '127.0.0.1') { return new Promise(resolve => server.listen(port, host, () => resolve(server.address()))) },
    close() { return new Promise(resolve => server.close(resolve)) },
  }
}

function parseCli(argv) {
  const args = { port: Number(process.env.PORT || 8787), host: process.env.HOST || '127.0.0.1', devAuth: process.env.CONTEXT_GATEWAY_DEV_AUTH === '1' }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = Number(argv[++i])
    else if (argv[i] === '--host') args.host = argv[++i]
    else if (argv[i] === '--data') args.dataFile = argv[++i]
    else if (argv[i] === '--dev-auth') args.devAuth = true
    else if (argv[i] === '--help') { console.log('Usage: node server.mjs [--port 8787] [--host 127.0.0.1] [--data state.json] [--dev-auth]'); process.exit(0) }
  }
  return args
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseCli(process.argv.slice(2))
  const feishu = { appId: process.env.FEISHU_APP_ID || '', appSecret: process.env.FEISHU_APP_SECRET || '', scope: process.env.FEISHU_OAUTH_SCOPE || 'user_profile', authorizeUrl: process.env.FEISHU_AUTHORIZE_URL || undefined, tokenUrl: process.env.FEISHU_TOKEN_URL || undefined, userInfoUrl: process.env.FEISHU_USERINFO_URL || undefined }
  const publicBaseUrl = process.env.GATEWAY_PUBLIC_URL || `http://127.0.0.1:${args.port}`
  const gateway = createGateway({ ...args, publicBaseUrl, feishu, dataFile: args.dataFile || process.env.GATEWAY_DATA_FILE })
  const address = await gateway.listen(args.port, args.host)
  console.log(`Unified Context gateway ${VERSION} listening at http://${address.address}:${address.port} · networks=${gateway.state.networks.length} · auth=${args.devAuth ? 'DEVELOPMENT-ONLY (not Feishu)' : (feishu.appId && feishu.appSecret ? 'feishu-oauth' : 'not configured')}`)
  if (args.host !== '127.0.0.1' && args.host !== '::1' && args.devAuth) console.warn('WARNING: dev auth must never be exposed outside localhost. Configure Feishu OAuth for a shared deployment.')
  process.on('SIGTERM', () => gateway.close().then(() => process.exit(0)))
  process.on('SIGINT', () => gateway.close().then(() => process.exit(0)))
}
