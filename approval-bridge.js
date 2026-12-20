/**
 * Bridge DSH's one-shot tool approvals into the company dashboard.
 *
 * The official browser approval UI is a downstream `approval/request`
 * waterfall answerer. We prepend, let the browser prompt exist, and race it
 * with a second decision surface owned by the Agent Company panel. When the
 * panel answers first, the gateway's pending browser event is settled with
 * that same outcome so the conversation prompt is cancelled rather than left
 * stale. No decision is persisted, reused, or promoted to a broader grant.
 */
import { randomUUID } from 'node:crypto'

const DECISIONS = new Set(['allowed-once', 'rejected'])
const ANSWER_OUTCOMES = new Set(['allowed-once', 'rejected', 'cancelled'])

function clean(value, max = 4000) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim().slice(0, max)
    : ''
}

function localizedText(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return ''
  for (const key of ['zh', 'en']) if (typeof value[key] === 'string') return value[key]
  return ''
}

function recordFromRequest(request, sessionId, id, locateSession, now) {
  const context = locateSession(sessionId) || {}
  return {
    id,
    sessionId,
    toolName: clean(request?.toolName, 160) || 'tool',
    reason: clean(localizedText(request?.displayReason) || request?.reason, 4000),
    callId: clean(request?.callId, 160),
    askedAt: now(),
    companyDir: context.companyDir || null,
    companyName: clean(context.companyName, 160),
    memberName: clean(context.memberName, 160),
    active: true,
  }
}

function publicRecord(record) {
  return {
    id: record.id, sessionId: record.sessionId, toolName: record.toolName,
    reason: record.reason, ...(record.callId ? { callId: record.callId } : {}),
    askedAt: record.askedAt,
    ...(record.companyDir ? { companyDir: record.companyDir } : {}),
    ...(record.companyName ? { companyName: record.companyName } : {}),
    ...(record.memberName ? { memberName: record.memberName } : {}),
  }
}

export function createSessionApprovalBridge(ctx, {
  locateSession = () => null, now = () => new Date().toISOString(), uuid = randomUUID, logger = ctx?.logger,
} = {}) {
  /** Live requests held by our waterfall answerer, keyed by panel id. */
  const records = new Map()

  function gateway() {
    const g = ctx.get?.('typertGateway')
    const pending = g?.pendingRemoteEvents
    return pending instanceof Map && typeof g.settleRemoteEvent === 'function' ? g : null
  }

  function gatewayPending(g) {
    return [...g.pendingRemoteEvents.values()].filter(item => item?.frame?.event === 'approval/request')
  }

  function dismissGateway(record, outcome) {
    const g = gateway()
    if (!g) return false
    const found = gatewayPending(g).find(item => {
      if (String(item.frame.agentId || '') !== record.sessionId) return false
      const request = item.frame.request || {}
      if (record.callId && request.callId && String(request.callId) !== record.callId) return false
      if (record.toolName && request.toolName && String(request.toolName) !== record.toolName) return false
      return true
    })
    if (!found) return false
    try {
      // The gateway's public read-only surface has no "answer pending client
      // prompt" method. settleRemoteEvent is the exact operation used by its
      // normal client reply path; feature-detect it so a future DSH version
      // without this internal shape simply degrades to the conversation UI.
      g.settleRemoteEvent(found, { kind: 'result', value: outcome })
      return true
    } catch { return false }
  }

  function attachGatewayRecord(item) {
    const request = item.frame.request && typeof item.frame.request === 'object' ? item.frame.request : {}
    const sessionId = String(item.frame.agentId || request.agent?.id || '')
    if (!sessionId) return
    if ([...records.values()].some(record => record.sessionId === sessionId)) return
    const record = recordFromRequest(request, sessionId, `tool-${String(item.id || uuid())}`, locateSession, now)
    record.gatewayPending = item
    record.source = 'gateway'
    record.finish = () => {}
    const answer = outcome => {
      if (!record.active) return false
      const g = gateway()
      if (!g || g.pendingRemoteEvents.get(item.id) !== item) return false
      record.active = false
      records.delete(record.id)
      g.settleRemoteEvent(item, { kind: 'result', value: outcome })
      return true
    }
    record.answer = answer
    records.set(record.id, record)
  }

  function hydrate() {
    const g = gateway()
    if (!g) return false
    try {
      const pending = gatewayPending(g)
      const ids = new Set(pending.map(item => String(item.id)))
      for (const record of [...records.values()]) {
        if (record.source === 'gateway' && !ids.has(String(record.gatewayPending?.id))) records.delete(record.id)
      }
      for (const item of pending) attachGatewayRecord(item)
    } catch (error) { logger?.warn?.('agent-company: approval hydration failed', String(error?.message || error).slice(0, 200)) }
    return true
  }

  function list() {
    hydrate()
    return [...records.values()].filter(record => record.active).sort((a, b) => a.askedAt.localeCompare(b.askedAt)).map(publicRecord)
  }

  function handle(request, next) {
    const sessionId = String(request?.agent?.id || '')
    if (!sessionId) return next()
    const id = `tool-${uuid()}`
    const record = recordFromRequest(request, sessionId, id, locateSession, now)
    record.source = 'handler'
    records.set(id, record)
    return new Promise(resolve => {
      let settled = false
      const cleanup = () => { request.signal?.removeEventListener?.('abort', onAbort) }
      const finish = (outcome, fromRemote) => {
        if (settled) return
        settled = true
        record.active = false
        records.delete(id)
        cleanup()
        if (!fromRemote) dismissGateway(record, outcome)
        resolve(outcome)
      }
      const onAbort = () => finish('cancelled', false)
      record.finish = outcome => finish(outcome, false)
      record.answer = outcome => {
        if (!record.active) return false
        finish(outcome, false)
        return true
      }
      request.signal?.addEventListener?.('abort', onAbort, { once: true })
      let remote
      try { remote = Promise.resolve(next()) } catch { remote = Promise.resolve('unavailable') }
      remote.then(outcome => {
        if (ANSWER_OUTCOMES.has(outcome)) finish(outcome, true)
        // No terminal answerer: keep the company-panel side available rather
        // than resolving unavailable before the owner has had a chance to act.
      }, () => { /* keep panel available; an abort/timeout will settle it */ })
    })
  }

  function answer(id, decision) {
    if (!DECISIONS.has(decision)) return { ok: false, status: 400, error: '只支持本次允许一次（allowed-once）或拒绝（rejected）。' }
    hydrate()
    const record = records.get(id)
    if (!record?.active) return { ok: false, status: 409, error: '该工具审批已结束或已由其他界面处理。' }
    if (!record.answer(decision)) return { ok: false, status: 409, error: '该工具审批已结束或已由其他界面处理。' }
    return { ok: true, outcome: decision, toolName: record.toolName, sessionId: record.sessionId }
  }

  function dispose() {
    for (const record of [...records.values()]) {
      if (record.source === 'gateway') records.delete(record.id)
    }
    // Handler records keep their closure while the official browser answerer
    // is alive; remote answers still settle their promise after reload.
  }

  return { handle, list, answer, hydrate, dispose }
}
