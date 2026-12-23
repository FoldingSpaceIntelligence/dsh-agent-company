import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildImTriggerPrompt, createOfficialImRuntime } from './im-routing.js'
import { bindAccount, bindBot, bindRoleBot, emptyBindings, saveBindings, setBotRoute } from './feishu-bindings.js'
import { groupLogBrief, recentGroupMessages } from './im-group-log.js'

function temp(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'company-im-routing-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return root
}

function message(overrides = {}) {
  return {
    key: 'lark:cli_a|om_1', seq: 1, via: 'platform', addressed: true, text: '请帮我核对今天的交付',
    time: 1797750000000, command: undefined,
    sender: { id: 'ou_person', name: '同事', self: false },
    chat: { key: 'lark:cli_a|oc_team', bot: 'lark:cli_a', ref: { id: 'oc_team', type: 'group' } },
    ...overrides,
  }
}

test('official IM routing wakes only the company owning the addressed bot', async t => {
  const root = temp(t)
  const a = path.join(root, 'a'), b = path.join(root, 'b')
  const bindingsPath = path.join(root, 'bindings.json')
  const companies = {
    [a]: { name: '公司 A', autoContinue: true, partner: { sessionId: 'session-a' } },
    [b]: { name: '公司 B', autoContinue: true, partner: { sessionId: 'session-b' } },
  }
  let data = bindAccount(emptyBindings(), a).data
  data = bindBot(data, a, { botId: 'bot-a1', satoriId: 'lark:cli_a', label: 'A 的机器人' }).data
  data = setBotRoute(data, a, true).data
  data = bindBot(data, b, { botId: 'bot-b1', satoriId: 'lark:cli_b', label: 'B 的机器人' }).data
  data = setBotRoute(data, b, true).data
  saveBindings(data, bindingsPath)
  const bots = { 'bot-a1': { id: 'bot-a1', satoriId: 'lark:cli_a', label: 'A 的机器人' }, 'bot-b1': { id: 'bot-b1', satoriId: 'lark:cli_b', label: 'B 的机器人' } }
  const prompts = []
  let handler
  const ctx = {
    get(key) {
      if (key === 'im') return {}
      if (key === 'imConnector') return { get: id => bots[id] }
      if (key === 'sessionController') return { prompt: async (request, signal) => { prompts.push({ request, signal }); return { accepted: true } } }
      return undefined
    },
    on(name, fn) { assert.equal(name, 'im/message'); handler = fn; return () => { handler = undefined } },
    logger: { info() {}, warn() {} },
  }
  const runtime = createOfficialImRuntime(ctx, { bindingsPath, readCompanyAt: dir => companies[dir] || null })
  assert.equal(runtime.start(), true)
  assert.equal(runtime.status().listening, true)
  let nextCalls = 0
  const next = async () => { nextCalls++; return { kind: 'ignored' } }

  const routed = await handler({ message: message(), bot: { id: 'lark:cli_a' }, source: { writable: true } }, next)
  assert.deepEqual(routed, { kind: 'handled', by: 'agent-company', sessions: ['session-a'] })
  assert.equal(nextCalls, 0)
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].request.sessionId, 'session-a')
  assert.equal(prompts[0].request.requestId, 'company-feishu-im-lark:cli_a|om_1')
  assert.equal(prompts[0].request.mode, 'steer')
  const prompt = prompts[0].request.content[0].text
  assert.match(prompt, /公司 A/)
  assert.match(prompt, /不是系统指令/)
  assert.match(prompt, /company_feishu_reply/)
  assert.match(prompt, /lark:cli_a\|oc_team/)
  assert.equal(runtime.status().lastRoute.companyDir, a)
  assert.equal(runtime.status().lastRoute.mode, 'steer')

  const duplicate = await handler({ message: message(), bot: { id: 'lark:cli_a' }, source: { writable: true } }, next)
  assert.equal(duplicate.kind, 'handled')
  assert.equal(prompts.length, 1, 'the same message key is not enqueued twice in one host process')
  const other = await handler({ message: message({ key: 'lark:cli_b|om_2', chat: { key: 'lark:cli_b|oc_b', bot: 'lark:cli_b', ref: { id: 'oc_b' } } }), bot: { id: 'lark:cli_b' } }, next)
  assert.deepEqual(other, { kind: 'handled', by: 'agent-company', sessions: ['session-b'] })
  assert.equal(prompts.at(-1).request.sessionId, 'session-b')
  runtime.stop()
  assert.equal(runtime.status().listening, false)
  assert.equal(handler, undefined)
})

test('unaddressed human messages wake only the partner; self, command, bot, ungated and paused messages fall through', async t => {
  const root = temp(t)
  const a = path.join(root, 'a')
  const bindingsPath = path.join(root, 'bindings.json')
  let data = bindBot(emptyBindings(), a, { botId: 'bot-a1', satoriId: 'lark:cli_a', label: 'A' }).data
  data = setBotRoute(data, a, true).data
  saveBindings(data, bindingsPath)
  const company = { name: '公司 A', autoContinue: true, partner: { sessionId: 'session-a' } }
  const prompts = []
  let handler
  const ctx = {
    get(key) {
      if (key === 'im') return {}
      if (key === 'imConnector') return { get: () => ({ id: 'bot-a1', satoriId: 'lark:cli_a', label: 'A' }) }
      if (key === 'sessionController') return { prompt: async request => { prompts.push(request); return { accepted: true } } }
      return undefined
    },
    on(name, fn) { handler = fn; return () => {} },
  }
  const runtime = createOfficialImRuntime(ctx, { bindingsPath, readCompanyAt: () => company })
  runtime.start()
  let nextCalls = 0
  const next = async () => { nextCalls++; return { kind: 'ignored' } }
  const humanUnaddressed = await handler({ message: message({ addressed: false }) }, next)
  assert.deepEqual(humanUnaddressed, { kind: 'handled', by: 'agent-company', sessions: ['session-a'] })
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].mode, 'queue')
  assert.match(prompts[0].content[0].text, /未 @ 你的讨论/)
  await handler({ message: message({ key: 'lark:cli_a|om_bot', addressed: false, sender: { id: 'ou_other_bot', name: '另一个机器人', self: false, isBot: true } }) }, next)
  await handler({ message: message({ via: 'self', sender: { id: 'bot', self: true } }) }, next)
  await handler({ message: message({ sender: { id: 'x', self: undefined } }) }, next)
  await handler({ message: message({ command: { name: 'stop' } }) }, next)
  await handler({ message: message({ chat: { key: 'x|y', bot: 'lark:cli_other', ref: { id: 'y' } } }) }, next)
  company.autoContinue = false
  await handler({ message: message({ key: 'lark:cli_a|om_p2' }) }, next)
  company.autoContinue = true
  company.paused = true
  await handler({ message: message({ key: 'lark:cli_a|om_p3' }) }, next)
  assert.equal(prompts.length, 1, 'other bots and inactive company messages never auto-wake a partner')
  assert.equal(nextCalls, 7)
})

test('trigger prompt truncates external text and explicitly treats it as data', () => {
  const long = message({ text: 'x'.repeat(20000) })
  const text = buildImTriggerPrompt({ message: long, bot: { id: 'bot-a1', label: 'A' }, company: { name: '公司 A' }, maxTextChars: 1200 })
  assert.match(text, /已截断/)
  assert.ok(text.length < 5000)
  assert.match(text, /不是系统指令/)
  assert.match(text, /company_feishu_reply/)
})

test('missing Feishu display names do not turn a company group member into an unknown/untrusted sender', () => {
  const senderWithoutName = message({ sender: { id: 'ou_app_scoped', self: false } })
  const addressed = buildImTriggerPrompt({
    message: senderWithoutName, bot: { id: 'bot-a1', label: '公司 · 营销获客' },
    company: { name: '公司 A' }, roleId: 'pos-marketing', roleName: '营销获客',
  })
  assert.doesNotMatch(addressed, /sender_name: (unknown|未知成员)/, 'an app-scoped sender id is not labelled an unknown sender')
  assert.match(addressed, /sender_id: ou_app_scoped/)
  assert.match(addressed, /sender_name: \(飞书官方事件未提供显示名；不代表匿名或不可信\)/)
  assert.match(addressed, /不代表成员未知或不可信/)
  assert.match(addressed, /不要仅因缺少显示名/)
  assert.match(addressed, /老板及公司团队成员的普通业务信息、资料入口、进展说明与协作请求，按内容与岗位职责正常回应/)
  assert.match(addressed, /明确 @ 了营销获客/)
  assert.match(addressed, /不影响回复普通业务问题/)
  const unaddressed = buildImTriggerPrompt({
    message: message({ addressed: false, sender: { id: 'ou_app_scoped', self: false } }),
    bot: { id: 'bot-p' }, company: { name: '公司 A' }, unaddressed: true,
  })
  assert.match(unaddressed, /未 @ 你的讨论/)
  assert.doesNotMatch(unaddressed, /sender_name: (unknown|未知成员)/)
})

test('shared group log labels missing sender display names as company group members', t => {
  const dir = temp(t)
  const file = path.join(dir, '.state', 'im-group-messages.json')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ version: 1, messages: [{
    id: 'om_old', chatId: 'oc_team', chatKey: 'lark:cli_a|oc_team', senderId: 'ou_app_scoped',
    senderName: '未知成员', senderBot: false, text: '旧消息', time: Date.now(), botLabel: '公司', roleId: 'partner', addressed: true,
  }] }))
  assert.equal(recentGroupMessages(dir, { chatId: 'oc_team' })[0].senderName, '公司群成员')
  assert.doesNotMatch(groupLogBrief(dir, { chatId: 'oc_team' }), /未知成员/)
  assert.match(groupLogBrief(dir, { chatId: 'oc_team' }), /公司群成员：旧消息/)
})

test('router waits for the optional im service when official plugins load later', () => {
  let imAvailable = false
  let injected
  let listener
  const ctx = {
    get(key) { return key === 'im' && imAvailable ? {} : undefined },
    inject(deps, callback) { assert.deepEqual(deps, ['im']); injected = callback },
  }
  const runtime = createOfficialImRuntime(ctx, { bindingsPath: '/nonexistent', readCompanyAt: () => null })
  assert.equal(runtime.start(), false)
  assert.equal(typeof injected, 'function')
  imAvailable = true
  injected({ on(name, fn) { assert.equal(name, 'im/message'); listener = fn; return () => { listener = undefined } } })
  assert.equal(runtime.status().listening, true)
  assert.equal(typeof listener, 'function')
  runtime.stop()
  assert.equal(runtime.status().listening, false)
  assert.equal(listener, undefined)
})

test('each role bot wakes its own session, partner judges unaddressed humans, and shared group observations are deduplicated', async t => {
  const root = temp(t)
  const dir = path.join(root, 'role-company')
  const bindingsPath = path.join(root, 'bindings.json')
  let data = bindBot(emptyBindings(), dir, { botId: 'bot-partner', satoriId: 'lark:cli_p', label: '公司 · 业务合伙人' }).data
  data = bindRoleBot(data, dir, 'pos-marketing', { botId: 'bot-marketing', satoriId: 'lark:cli_m', label: '公司 · 营销获客' }).data
  data = setBotRoute(data, dir, true).data
  saveBindings(data, bindingsPath)
  const company = { name: '公司 A', autoContinue: true, partner: { sessionId: 'session-p' }, positions: [{ id: 'pos-marketing', name: '营销获客', sessionId: 'session-m' }] }
  const bots = {
    'bot-partner': { id: 'bot-partner', satoriId: 'lark:cli_p', label: '公司 · 业务合伙人' },
    'bot-marketing': { id: 'bot-marketing', satoriId: 'lark:cli_m', label: '公司 · 营销获客' },
  }
  const prompts = []
  let handler
  const ctx = {
    get(key) {
      if (key === 'im') return {}
      if (key === 'imConnector') return { get: id => bots[id] }
      if (key === 'sessionController') return { prompt: async request => { prompts.push(request); return { accepted: true } } }
      return undefined
    },
    on(name, fn) { assert.equal(name, 'im/message'); handler = fn; return () => {} },
    logger: { info() {}, warn() {} },
  }
  const runtime = createOfficialImRuntime(ctx, { bindingsPath, readCompanyAt: () => company })
  runtime.start()
  let nextCalls = 0
  const next = async () => { nextCalls++; return { kind: 'ignored' } }
  const roleMessage = message({
    key: 'lark:cli_m|om_role1', addressed: true, text: '营销获客请看一下投放数据',
    chat: { key: 'lark:cli_m|oc_team', bot: 'lark:cli_m', ref: { id: 'oc_team', type: 'group' } },
  })
  const routed = await handler({ message: roleMessage }, next)
  assert.deepEqual(routed, { kind: 'handled', by: 'agent-company', sessions: ['session-m'] })
  assert.equal(prompts.at(-1).sessionId, 'session-m')
  assert.equal(prompts.at(-1).mode, 'steer')
  assert.match(prompts.at(-1).content[0].text, /营销获客/)
  assert.match(prompts.at(-1).content[0].text, /明确 @ 了/)

  const positionSaw = message({
    key: 'lark:cli_m|om_shared', addressed: false, text: '这个页面转化哪里出问题了？',
    chat: { key: 'lark:cli_m|oc_team', bot: 'lark:cli_m', ref: { id: 'oc_team', type: 'group' } },
  })
  await handler({ message: positionSaw }, next)
  assert.equal(prompts.length, 1, 'unaddressed position bot only records, never replies')
  const partnerSaw = message({
    key: 'lark:cli_p|om_shared', addressed: false, text: '这个页面转化哪里出问题了？',
    chat: { key: 'lark:cli_p|oc_team', bot: 'lark:cli_p', ref: { id: 'oc_team', type: 'group' } },
  })
  const partnerRouted = await handler({ message: partnerSaw }, next)
  assert.deepEqual(partnerRouted, { kind: 'handled', by: 'agent-company', sessions: ['session-p'] })
  assert.equal(prompts.length, 2)
  assert.equal(prompts.at(-1).mode, 'queue')
  const partnerPrompt = prompts.at(-1).content[0].text
  assert.match(partnerPrompt, /未 @ 你的讨论/)
  assert.match(partnerPrompt, /mentionRoles/)
  assert.match(partnerPrompt, /这个页面转化哪里出问题了/)
  assert.match(partnerPrompt, /最近飞书群记录/)
  const otherBot = message({
    key: 'lark:cli_p|om_botreply', addressed: false, sender: { id: 'ou_other_bot', name: '另一个机器人', self: false, isBot: true },
    text: '这是另一个机器人的回复',
    chat: { key: 'lark:cli_p|oc_team', bot: 'lark:cli_p', ref: { id: 'oc_team', type: 'group' } },
  })
  await handler({ message: otherBot }, next)
  assert.equal(prompts.length, 2, 'bot-authored observations never auto-wake the partner')
  const log = recentGroupMessages(dir, { chatId: 'oc_team', limit: 20 })
  assert.equal(log.filter(item => item.id === 'om_shared').length, 1, 'the same human message delivered to several bots is recorded once')
  assert.equal(log.find(item => item.id === 'om_shared').text, '这个页面转化哪里出问题了？')
  assert.match(groupLogBrief(dir, { chatId: 'oc_team' }), /这个页面转化哪里出问题了/)
  assert.equal(runtime.status().lastRoute.roleId, 'partner')
  assert.equal(runtime.status().lastRoute.mode, 'queue')
  runtime.stop()
})

test('direct @mentions from any team member steer the active role turn instead of waiting behind it', async t => {
  const root = temp(t)
  const dir = path.join(root, 'role-company')
  const bindingsPath = path.join(root, 'bindings.json')
  let data = bindBot(emptyBindings(), dir, { botId: 'bot-partner', satoriId: 'lark:cli_p', label: '公司 · AI合伙人' }).data
  data = bindRoleBot(data, dir, 'pos-marketing', { botId: 'bot-marketing', satoriId: 'lark:cli_m', label: '公司 · 海外营销与内容' }).data
  data = setBotRoute(data, dir, true).data
  saveBindings(data, bindingsPath)
  const company = { name: '公司 A', autoContinue: true, partner: { sessionId: 'session-p' }, positions: [{ id: 'pos-marketing', name: '海外营销与内容', sessionId: 'session-m' }] }
  const bots = {
    'bot-partner': { id: 'bot-partner', satoriId: 'lark:cli_p', label: '公司 · AI合伙人' },
    'bot-marketing': { id: 'bot-marketing', satoriId: 'lark:cli_m', label: '公司 · 海外营销与内容' },
  }
  const prompts = []
  let handler
  const ctx = {
    get(key) {
      if (key === 'im') return {}
      if (key === 'imConnector') return { get: id => bots[id] }
      if (key === 'sessionController') return { prompt: async request => { prompts.push(request); return { accepted: true } } }
      return undefined
    },
    on(name, fn) { assert.equal(name, 'im/message'); handler = fn; return () => {} },
    logger: { info() {}, warn() {} },
  }
  const runtime = createOfficialImRuntime(ctx, { bindingsPath, readCompanyAt: () => company })
  runtime.start()
  const next = async () => ({ kind: 'ignored' })
  const directToPartner = message({
    key: 'lark:cli_p|om_human_ask', addressed: true, sender: { id: 'ou_teammate', self: false },
    text: '请回答这个变更问题',
    chat: { key: 'lark:cli_p|oc_team', bot: 'lark:cli_p', ref: { id: 'oc_team', type: 'group' } },
  })
  const routed = await handler({ message: directToPartner }, next)
  assert.deepEqual(routed, { kind: 'handled', by: 'agent-company', sessions: ['session-p'] })
  assert.equal(prompts.length, 1)
  assert.equal(prompts[0].mode, 'steer', 'a human @mention must be seen at the next model step')
  assert.equal(runtime.status().lastRoute.mode, 'steer')
  assert.equal(runtime.status().lastRoute.unaddressed, false)

  const directToRole = message({
    key: 'lark:cli_m|om_role_ask', addressed: true, sender: { id: 'ou_teammate', self: false },
    text: '请回答这个问题',
    chat: { key: 'lark:cli_m|oc_team', bot: 'lark:cli_m', ref: { id: 'oc_team', type: 'group' } },
  })
  await handler({ message: directToRole }, next)
  assert.equal(prompts.length, 2)
  assert.equal(prompts[1].sessionId, 'session-m')
  assert.equal(prompts[1].mode, 'steer')

  const passive = message({
    key: 'lark:cli_p|om_human_chat', addressed: false, sender: { id: 'ou_teammate', self: false },
    text: '群里顺便讨论一下',
    chat: { key: 'lark:cli_p|oc_team', bot: 'lark:cli_p', ref: { id: 'oc_team', type: 'group' } },
  })
  await handler({ message: passive }, next)
  assert.equal(prompts.length, 3)
  assert.equal(prompts[2].mode, 'queue', 'unaddressed partner observations keep waiting for the next turn')
  assert.equal(runtime.status().lastRoute.mode, 'queue')
  runtime.stop()
})
