import test from 'node:test'
import assert from 'node:assert/strict'
import { validateSummaryId, validateChatId, validateNotifyContent, notifyOperationId, classifySendResult } from './im-messages.js'

test('notify validation accepts sanitized summaries and rejects secret-like content', () => {
  assert.equal(validateSummaryId('summary:2026-12-20.1').ok, true)
  assert.equal(validateSummaryId('').ok, false)
  assert.equal(validateSummaryId('has space').ok, false)
  assert.equal(validateChatId('oc_abc123').ok, true)
  assert.equal(validateChatId('bad chat').ok, false)
  assert.deepEqual(validateNotifyContent('  公司摘要：已验证 121 项测试。  '), { ok: true, value: '公司摘要：已验证 121 项测试。' })
  for (const value of [
    '验证码：123456', 'password: hunter2', 'app_secret: abcdef123456', 'Bearer abc.def.ghi',
    '-----BEGIN PRIVATE KEY----- abc', 'ghp-1234567890abcdef', '', 'x'.repeat(4001),
  ]) assert.equal(validateNotifyContent(value).ok, false, value)
  assert.equal(validateNotifyContent('禁止外发凭据说明：请勿在群里发送验证码。').ok, true, 'ordinary safety language without a code value is allowed')
})

test('operation id is stable per company/summary/content and changes with content', () => {
  const a = notifyOperationId('/tmp/company-a', 'sum-1', '摘要一')
  assert.equal(a, notifyOperationId('/tmp/company-a', 'sum-1', '摘要一'))
  assert.notEqual(a, notifyOperationId('/tmp/company-b', 'sum-1', '摘要一'))
  assert.notEqual(a, notifyOperationId('/tmp/company-a', 'sum-2', '摘要一'))
  assert.notEqual(a, notifyOperationId('/tmp/company-a', 'sum-1', '摘要二'))
  assert.match(a, /^agent-company-im-notify:[0-9a-f]{16}:sum-1:[0-9a-f]{24}$/)
})

test('send results classify partial and unknown as uncertain, never confirmed', () => {
  assert.deepEqual(classifySendResult({ status: 'confirmed', message: { key: 'om_1' } }), { status: 'confirmed', messageId: 'om_1' })
  assert.deepEqual(classifySendResult({ status: 'failed', error: 'denied' }), { status: 'failed', error: 'denied' })
  assert.equal(classifySendResult({ status: 'partial' }).status, 'uncertain')
  assert.equal(classifySendResult({ status: 'partial' }).partial, true)
  assert.equal(classifySendResult({ status: 'uncertain', error: 'timeout' }).status, 'uncertain')
  assert.equal(classifySendResult({ status: 'weird' }).status, 'uncertain')
  assert.equal(classifySendResult(null).status, 'uncertain')
})
