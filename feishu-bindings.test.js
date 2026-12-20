import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  emptyBindings, companyKey, loadBindings, saveBindings, bindingFor,
  bindAccount, unbindAccount, bindBot, unbindBot, setBotRoute, sharedAccountCount, maskAppId,
} from './feishu-bindings.js'

function tempFile(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'feishu-bindings-'))
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }))
  return path.join(directory, 'feishu-bindings.json')
}

test('account bindings can be shared across companies and unbinding one leaves others intact', () => {
  const a = '/tmp/company-a', b = '/tmp/company-b'
  let data = bindAccount(emptyBindings(), a, 'feishu-user:default', '2026-12-20T05:00:00.000Z').data
  data = bindAccount(data, b, 'feishu-user:default', '2026-12-20T05:01:00.000Z').data
  assert.equal(bindingFor(data, a).account.accountRef, 'feishu-user:default')
  assert.equal(bindingFor(data, b).account.accountRef, 'feishu-user:default')
  assert.equal(sharedAccountCount(data, 'feishu-user:default'), 2)
  const removed = unbindAccount(data, a)
  assert.equal(removed.changed, true)
  assert.equal(bindingFor(removed.data, a), null)
  assert.equal(bindingFor(removed.data, b).account.accountRef, 'feishu-user:default')
  assert.equal(sharedAccountCount(removed.data, 'feishu-user:default'), 1)
})

test('bot ids are exclusive to one company and unbinding keeps the account binding', () => {
  const a = '/tmp/company-a', b = '/tmp/company-b'
  let data = bindAccount(emptyBindings(), a).data
  data = bindAccount(data, b).data
  data = bindBot(data, a, { botId: 'bot-abc123', satoriId: 'lark:cli_a', label: 'A 机器人' }).data
  assert.throws(
    () => bindBot(data, b, { botId: 'bot-abc123', satoriId: 'lark:cli_a', label: 'A 机器人' }),
    error => error.code === 'BOT_CONFLICT' && error.conflictDir === '/tmp/company-a',
  )
  const other = bindBot(data, b, { botId: 'bot-def456', satoriId: 'lark:cli_b', label: 'B 机器人' }).data
  assert.equal(bindingFor(other, a).bot.botId, 'bot-abc123')
  assert.equal(bindingFor(other, b).bot.botId, 'bot-def456')
  const unbound = unbindBot(other, a)
  assert.equal(unbound.changed, true)
  assert.equal(bindingFor(unbound.data, a).bot, undefined)
  assert.equal(bindingFor(unbound.data, a).account.accountRef, 'feishu-user:default', 'bot unbind must not clear the account reference')
  assert.equal(bindingFor(unbound.data, b).bot.botId, 'bot-def456')
})

test('binding file is atomic, 0600, and strips unexpected secret-like fields', t => {
  const file = tempFile(t)
  const dir = '/tmp/company-secret'
  const data = {
    version: 1,
    companies: {
      [companyKey(dir)]: {
        companyDir: dir,
        account: { accountRef: 'feishu-user:default', boundAt: 'at', accessToken: 'must-not-be-saved' },
        bot: { botId: 'bot-secret1', satoriId: 'lark:cli_secret', label: 'Bot', boundAt: 'at', secret: 'must-not-be-saved' },
        updatedAt: 'at',
        token: 'must-not-be-saved',
      },
    },
  }
  saveBindings(data, file)
  assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  const raw = fs.readFileSync(file, 'utf8')
  assert.equal(raw.includes('must-not-be-saved'), false)
  const loaded = loadBindings(file)
  assert.equal(loaded.companies[companyKey(dir)].account.accountRef, 'feishu-user:default')
  assert.equal(loaded.companies[companyKey(dir)].bot.botId, 'bot-secret1')
  assert.equal(loaded.companies[companyKey(dir)].accessToken, undefined)
  assert.equal(fs.readdirSync(path.dirname(file)).filter(name => name.endsWith('.tmp')).length, 0)
})

test('malformed files and invalid bot records degrade to empty/safe state', t => {
  const file = tempFile(t)
  fs.writeFileSync(file, '{not json')
  assert.deepEqual(loadBindings(file), emptyBindings())
  assert.throws(() => bindBot(emptyBindings(), '/tmp/company-a', { botId: 'not-a-bot', satoriId: '', label: 'x' }), /机器人引用/)
  const minimal = bindBot(emptyBindings(), '/tmp/company-a', { botId: 'bot-1', satoriId: 'lark:cli_x', label: 'x' }).data
  assert.equal(bindingFor(minimal, '/tmp/company-a').bot.satoriId, undefined, 'platform app ids are not stored in the bindings file')
  assert.equal(maskAppId('cli_a1b2c3d4'), '••••c3d4')
  assert.equal(maskAppId(''), '')
})

test('live routing is per company, requires a bot, and resets when that bot changes', () => {
  const a = '/tmp/company-route-a', b = '/tmp/company-route-b'
  assert.throws(() => setBotRoute(emptyBindings(), a, true), /先为本公司绑定/)
  let data = bindBot(emptyBindings(), a, { botId: 'bot-route1', satoriId: 'lark:cli_a', label: 'A bot' }).data
  data = bindBot(data, b, { botId: 'bot-route2', satoriId: 'lark:cli_b', label: 'B bot' }).data
  data = setBotRoute(data, a, true, '2026-12-20T06:00:00.000Z').data
  assert.equal(bindingFor(data, a).route.enabled, true)
  assert.equal(bindingFor(data, b).route, undefined, 'enabling one company does not enable another')
  data = bindBot(data, a, { botId: 'bot-route1', satoriId: 'lark:cli_a', label: 'Renamed' }).data
  assert.equal(bindingFor(data, a).route.enabled, true, 'rebinding the same bot keeps its route')
  data = bindBot(data, a, { botId: 'bot-route3', satoriId: 'lark:cli_c', label: 'C bot' }).data
  assert.equal(bindingFor(data, a).route, undefined, 'swapping to another bot never inherits unattended routing')
  data = setBotRoute(data, a, true).data
  data = unbindBot(data, a).data
  assert.equal(bindingFor(data, a), null)
})

test('routing fields stay local and whitelist-only when saving the binding file', t => {
  const file = tempFile(t)
  const dir = '/tmp/company-route-secret'
  const data = setBotRoute(bindBot(emptyBindings(), dir, { botId: 'bot-route4', satoriId: 'lark:cli_x', label: 'A' }).data, dir, true).data
  data.companies[companyKey(dir)].route.secret = 'must-not-be-saved'
  saveBindings(data, file)
  const loaded = loadBindings(file)
  assert.deepEqual(Object.keys(loaded.companies[companyKey(dir)].route).sort(), ['enabled', 'updatedAt'])
  assert.equal(fs.readFileSync(file, 'utf8').includes('must-not-be-saved'), false)
})
