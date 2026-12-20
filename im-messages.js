/**
 * Helpers for company-scoped official IM notifications.
 *
 * Pure validation and idempotency-key helpers; the actual publication goes
 * through the official ctx.im.send service with a durable operationId.
 */
import path from 'node:path'
import { createHash } from 'node:crypto'

export const MAX_IM_NOTIFY_CHARS = 4000
export const MAX_SUMMARY_ID_CHARS = 80

export function validateSummaryId(value) {
  const summaryId = typeof value === 'string' ? value.trim() : ''
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(summaryId) || summaryId.length > MAX_SUMMARY_ID_CHARS) {
    return { ok: false, error: 'summaryId 需为 1–80 位字母/数字/._:-，用作稳定幂等标识。' }
  }
  return { ok: true, value: summaryId }
}

export function validateChatId(value) {
  const chatId = typeof value === 'string' ? value.trim() : ''
  if (!/^[A-Za-z0-9_:.@-]{1,120}$/.test(chatId)) {
    return { ok: false, error: 'chatId 格式无效（需为平台群/会话 ID，如 oc_ 开头）。' }
  }
  return { ok: true, value: chatId }
}

const FORBIDDEN_MESSAGE_PATTERNS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
  /(?:app[_ -]?secret|tenant[_ -]?access[_ -]?token|refresh[_ -]?token|access[_ -]?token|bearer)\s*[:：=]\s*\S{6,}/i,
  /\bBearer\s+[A-Za-z0-9._~+/-]{8,}/i,
  /(?:password|passwd|密码|口令)\s*[:：=]\s*\S{4,}/i,
  /(?:验证码|校验码|verification\s*code)\s*[:：]?\s*\d{4,8}/i,
  /\b(?:sk|pk|ghp|gho|xoxb|xoxp)-[A-Za-z0-9_-]{12,}\b/,
]

/** Validate a sanitized summary before any official send; never echo the rejected content. */
export function validateNotifyContent(value) {
  if (typeof value !== 'string') return { ok: false, error: 'content 必须是字符串摘要。' }
  const text = value.trim()
  if (!text) return { ok: false, error: 'content 不能为空。' }
  if (text.length > MAX_IM_NOTIFY_CHARS) return { ok: false, error: `content 超过 ${MAX_IM_NOTIFY_CHARS} 字符上限。` }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return { ok: false, error: 'content 含控制字符，拒绝发送。' }
  if (FORBIDDEN_MESSAGE_PATTERNS.some(pattern => pattern.test(text))) {
    return { ok: false, error: 'content 疑似含凭据、密码或验证码，拒绝发送；请先脱敏。' }
  }
  return { ok: true, value: text }
}

/** Stable idempotency key: company + summary id + sha256(content). */
export function notifyOperationId(companyDir, summaryId, content) {
  const company = createHash('sha256').update(path.resolve(String(companyDir))).digest('hex').slice(0, 16)
  const digest = createHash('sha256').update(String(content), 'utf8').digest('hex').slice(0, 24)
  return `agent-company-im-notify:${company}:${summaryId}:${digest}`
}

/** Official send results include `partial`; it is never reported as success. */
export function classifySendResult(result) {
  const status = result?.status
  const error = typeof result?.error === 'string' ? result.error.slice(0, 240) : ''
  if (status === 'confirmed') {
    return {
      status: 'confirmed',
      ...(result?.message?.key ? { messageId: String(result.message.key).slice(0, 200) } : {}),
    }
  }
  if (status === 'failed') return { status: 'failed', ...(error ? { error } : {}) }
  if (status === 'uncertain' || status === 'partial') {
    return { status: 'uncertain', ...(status === 'partial' ? { partial: true } : {}), ...(error ? { error } : {}) }
  }
  return { status: 'uncertain', ...(error ? { error } : { error: '官方发送接口返回了未知状态' }) }
}

/** Hash identifiers before writing an audit row, so no chat/user content enters logs. */
export function auditHash(value) {
  return createHash('sha256').update(String(value || '')).digest('hex').slice(0, 10)
}
