import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply } from './index.js'
import { reviewTime, resourceHeader, reviewHeader, operatingReview, contextSections, normalizeImInfo, imInfoBrief, policyOf } from './operations.js'
import { restoreCompany } from './portable.js'
import { seed } from './team.js'
import { createGateway } from './test-support/context-gateway-stub.mjs'
const manifest = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

function fixture(t, extra = {}, bootstrap = false, reloaded = false, options = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-fixture-')))
  const disposers = []
  t.after(() => {
    for (const dispose of disposers.splice(0).reverse()) {
      try { dispose() } catch { /* test cleanup best effort */ }
    }
    assert.equal(path.dirname(fs.realpathSync(root)), fs.realpathSync(os.tmpdir()))
    assert.match(path.basename(root), /^company-fixture-[a-zA-Z0-9]+$/)
    fs.rmSync(root, { recursive: true })
  })
  const dir = path.join(root, 'sample')
  const file = path.join(dir, '.company/company.json')
  if (!bootstrap) fs.mkdirSync(path.dirname(file), { recursive: true })
  const original = JSON.stringify({ name: 'sample', partner: { sessionId: 'boss' }, positions: [{ id: 'pos-a', sessionId: 'role', name: '质检', responsibility: '测评' }], ...extra })
  if (!bootstrap) fs.writeFileSync(file, original)
  const tools = {}, routes = {}, hooks = {}, events = [], wakes = [], prompts = []
  const schedule = {
    list: async () => ({ items: wakes }),
    create: async w => { events.push('create'); const entry = { ...w, id: `wake-${wakes.length + 1}` }; wakes.push(entry); return entry },
    run: async () => events.push('run'),
    edit: async request => {
      events.push('edit')
      const index = wakes.findIndex(w => w.id === request?.id)
      if (index < 0) return { id: request?.id, code: 'schedule_not_found' }
      if (request.action === 'delete') { wakes.splice(index, 1); return { id: request.id, deleted: true } }
      wakes[index] = { ...wakes[index], ...(request.patch || {}) }
      return wakes[index]
    },
  }
  const sessionController = { prompt: async (request, signal) => {
    prompts.push({ request, signal })
    return { accepted: true }
  } }
  const services = {
    schedule, sessionController, systemPrompt: { section: s => { hooks.prompt = s.text } },
    feishuAuthStatus: { available: false, authorized: false, verified: false, userReady: false, missingScopes: [] },
  }
  if (Array.isArray(options.wakes)) wakes.push(...options.wakes)
  else if (reloaded && options.seedWake !== false) wakes.push({ id: 'wake-existing', title: '[公司续跑] sample', target: { kind: 'session', sessionId: 'boss' }, timing: { kind: 'after', after_seconds: 600 } })
  apply({ tools: { register: tool => { tools[tool.name] = tool } }, effect: fn => {
      const dispose = fn()
      if (typeof dispose === 'function') disposers.push(dispose)
    },
    webServer: { register: route => { routes[route.path] = route.handler } },
    get: key => services[key], on: (name, fn) => {
      const prev = hooks[name]
      hooks[name] = prev ? (...args) => Promise.all([prev(...args),fn(...args)]) : fn
    },
  }, {
    companiesRoot: root, bootstrap, contextNetworkFile: path.join(root, 'context-networks.json'),
    feishuBindingsFile: path.join(root, 'feishu-bindings.json'),
    feishuLegacyConfigFile: path.join(root, 'feishu-live.json'),
    feishuRoutingAuditFile: path.join(root, 'feishu-routing-audit.jsonl'),
    feishuAuthStatus: async () => services.feishuAuthStatus,
    reconcileWakesOnLoad: reloaded,
    ...(options.config || {}),
  })
  const call = async (name, args = {}, id = 'role', cwd) => (await tools[`company_${name}`].execute(args, { agent: { id, session:{ header:{ cwd } } } })).summary
  async function api(body, kind = 'owner', endpoint = body ? '/company/action' : '/company/state', targetDir = dir) {
    const req = [Buffer.from(JSON.stringify({ dir: targetDir, ...body }))]
    req.method = body ? 'POST' : 'GET'
    req.url = endpoint
    const result = {}
    await routes[endpoint.split('?')[0]](req, {
      writeHead: code => { result.status = code }, end: v => { result.data = JSON.parse(v) },
    }, { principal: { kind } })
    return result
  }
  const end = (id, kind = 'completed') => hooks['session/event']({ id }, { type: 'turn/end', data: { reason: { kind } } })
  return { api, call, end, events, wakes, prompts, services, tools, hooks, file, original, dir, root, emit: (...a)=>hooks['session/event'](...a), prompt: id => hooks.prompt({ session: { id } }), state: async () => (await api()).data.companies[0].company }
}

test('owner operation escalates, deduplicates, stops on reply without approval', async t => {
  const f=fixture(t), input={question:'请你完成手机验证',humanAction:true,category:'test',scope:'2026-12-15 登录'}
  await f.call('ask',input); await f.call('ask',input)
  const {asks}=await f.state(); assert.equal(asks.length,1)
  const [a]=asks
  assert.equal(a.category,'critical');assert.equal(a.ownerAction,'login');assert.equal(a.reminderEnabled,false)
  const reply = kind => f.emit({id:'role'},{type:'user/message',data:{source:{kind},message:{content:[{type:'text',text:'操作失败'}]}}})
  await reply('schedule'); assert.ok(!(await f.state()).asks[0].repliedAt)
  await reply('user');assert.ok((await f.state()).asks[0].repliedAt)
  await f.call('stop_reminder',{id:a.id,reason:'feedback'})
  const last=(await f.state()).asks[0]; assert.equal(last.status,'withdrawn'); assert.ok(!last.answer)
  await assert.rejects(f.call('ask',{...input,notes:'https://example.invalid/scan'}),/敏感/)
})

test('stale non-manual decision ask can be withdrawn without becoming an answer', async t => {
  const f = fixture(t)
  await f.call('ask', { question: '旧方案是否继续采用', category: 'critical', options: 'A 采用|B 不采用' }, 'role')
  const ask = (await f.state()).asks[0]
  assert.equal(ask.status, 'open')
  assert.equal(ask.ownerAction, undefined)
  await assert.rejects(f.call('stop_reminder', { id: ask.id, reason: 'expired' }, 'stranger'), /原提问成员/)
  await f.call('stop_reminder', { id: ask.id, reason: 'expired' }, 'role')
  const last = (await f.state()).asks[0]
  assert.equal(last.status, 'withdrawn')
  assert.equal(last.stopReason, 'expired')
  assert.equal(last.answer, undefined)
  assert.equal(last.answeredAt, undefined)
  assert.match(await f.call('answer', { id: ask.id }, 'boss'), /已撤下/)
  await f.call('ask', { question: '另一条旧方案问题', category: 'critical' }, 'role')
  const second = (await f.state()).asks.find(a => a.status === 'open')
  await f.call('stop_reminder', { id: second.id, reason: 'unneeded' }, 'boss')
  assert.equal((await f.state()).asks.find(a => a.id === second.id).status, 'withdrawn')
})

test('automatic panel fallback requires a real verification entry and never resurrects a dismissed ask',async t=>{
  const f=fixture(t,{autoContinue:true})
  const emit = text=>f.emit({id:'role'},{type:'assistant/message',data:{message:{content:[{type:'text',text}]}}})
  const toolSignal = (url, code='ABCD-EFGH')=>f.emit({id:'role'},{type:'tool/result',data:{message:{content:[{type:'text',text:JSON.stringify({verification_uri:url,user_code:code})}]}}})
  const userSay = text=>f.emit({id:'role'},{type:'user/message',data:{source:{kind:'user'},message:{content:[{type:'text',text}]}}})
  await emit('不需要你扫码');assert.equal((await f.state()).asks.length,0)
  await emit('请直接到 DSH「插件 → 飞书」页面尝试登录')
  await emit('请到官方插件页尝试登录，或使用官方页面完成连接')
  assert.equal((await f.state()).asks.length,0,'ordinary login guidance must not create an ask')
  await emit('请你用手机扫一下，private-data')
  assert.equal((await f.state()).asks.length,0,'plain text without a verification entry must not auto-fill')

  await toolSignal('https://accounts.feishu.cn/oauth/v1/device/verify?code=FIRST-CODE','ABCD-EFGH')
  await emit('请用手机扫码完成登录，private-data')
  let {asks}=await f.state()
  assert.equal(asks.length,1)
  assert.equal(asks[0].ownerAction,'scan')
  assert.equal(asks[0].scope,'会话操作补登')
  assert.equal(asks[0].reminderEnabled,false)
  assert.match(asks[0].autoFingerprint,/^[0-9a-f]{24}$/)
  const stored=JSON.stringify(await f.state())
  for(const secret of ['private-data','FIRST-CODE','ABCD-EFGH','accounts.feishu.cn','verification_uri']) assert.equal(stored.includes(secret),false,`ledger must not persist ${secret}`)
  const first=asks[0]

  await emit('请用手机扫码完成登录，private-data')
  assert.equal((await f.state()).asks.filter(a=>a.status==='open').length,1,'duplicate event never creates a second open ask')
  await f.call('stop_reminder',{id:first.id,reason:'unneeded'},'role')
  assert.equal((await f.state()).asks[0].status,'withdrawn')

  await toolSignal('https://accounts.feishu.cn/oauth/v1/device/verify?code=SECOND-CODE','WXYZ-1234')
  await emit('请用手机扫码完成登录，private-data')
  asks=(await f.state()).asks
  assert.equal(asks.length,1,'a dismissed auto ask must not be recreated even with a new link/code')
  assert.equal(asks[0].status,'withdrawn')

  await userSay('下一条新消息')
  await emit('请用手机扫码完成登录，private-data')
  assert.equal((await f.state()).asks.length,1,'tool signal resets on a new user turn')
})

test('existing open ask or answered auto ask prevents duplicate auto-fill',async t=>{
  const f=fixture(t,{autoContinue:true})
  const emit = text=>f.emit({id:'role'},{type:'assistant/message',data:{message:{content:[{type:'text',text}]}}})
  const signal = ()=>f.emit({id:'role'},{type:'tool/result',data:{message:{content:[{type:'text',text:JSON.stringify({verification_uri:'https://accounts.feishu.cn/oauth/v1/device/verify?code=CODE'})}]}}})
  const manual=await f.call('ask',{question:'请核对普通问题',humanAction:true,scope:'手动作业'},'role')
  assert.match(manual,/已登记本人操作/)
  await signal(); await emit('请用手机扫码完成登录')
  let asks=(await f.state()).asks
  assert.equal(asks.filter(a=>a.status==='open' && a.scope==='会话操作补登').length,0,'an existing open ask blocks auto-fill')
  const manualId=asks.find(a=>a.scope==='手动作业').id
  await f.call('stop_reminder',{id:manualId,reason:'unneeded'},'boss')
  await signal(); await emit('请用手机扫码完成登录')
  asks=(await f.state()).asks
  const auto=asks.find(a=>a.scope==='会话操作补登')
  assert.ok(auto,'after the manual ask is closed a genuine verification request may still auto-fill once')
  assert.equal(asks.filter(a=>a.scope==='会话操作补登' && a.status==='open').length,1)
  // Mark the auto ask as answered; a repeated similar request must not recreate it.
  const raw=JSON.parse(fs.readFileSync(f.file,'utf8'))
  raw.asks.find(a=>a.id===auto.id).status='answered'
  fs.writeFileSync(f.file,JSON.stringify(raw))
  await signal(); await emit('请用手机扫码完成登录')
  const after=(await f.state()).asks.filter(a=>a.scope==='会话操作补登')
  assert.equal(after.length,1,'answered auto ask suppresses a similar repeat')
  assert.equal(after[0].status,'answered')
})

test('business review fails closed on bad data; no inference from agent activity', async t => {
  const job={id:'cm-a',status:'active',owner:'pos-a',title:'测试业务'}
  const f=fixture(t,{commissions:[job]})
  const head=`### 经营五因子\n|${reviewHeader}|\n|${'---|'.repeat(10)}\n`
  const line='|客户需求|cm-a|待验证|目标用户意向未知|有效留资率|样本表|排除测试数据|2025-12-01|2025-12-02|是|'
  const check = val=>operatingReview({commissions:[job],positions:[]},contextSections(head+val),new Date(2025,11,2))
  assert.equal(check(line).rows[0].review,true);assert.equal(check(line).rows[1].status,'缺记录')
  for(const bad of [line+'\n'+line,line.replace('cm-a','cm-b'),line.replace('12-02','02-30'),line.replace('待验证','达标').replace('样本表','—')]) {
    assert.equal(check(bad).invalid,true);assert.equal(check(bad).focus,null)
  }
  fs.writeFileSync(path.join(path.dirname(f.file),'../UNIFIED-CONTEXT.md'),head+line)
  const r=(await f.api()).data.companies[0].context.brain.review
  assert.deepEqual(r.flow,{active:1,followup:0,waiting:0,missingEvidence:1})
  assert.equal(r.focus,'客户需求');assert.equal(r.rows[0].assigned,true)
  assert.match(f.prompt('role'),/有效留资率/);assert.match(await f.call('context'),/到期需核实/)
})

const inventory = `|${resourceHeader}|\n|---|---|---|---|---|---|---|---|\n`
const resource = '|平台|示例目录|查测试资料|docs/|质检|可用|仅内部核对|2026-12-15|'

test('local inventory is shared with members and owner, refreshed without writing the ledger, not exported', async t => {
  const f = fixture(t)
  const file = path.resolve(f.file,'../../RESOURCES.md')
  const library = async () => (await f.api()).data.companies[0].context.resources
  assert.equal((await library()).error,'missing')
  fs.writeFileSync(file, inventory+resource)
  assert.equal((await library()).rows[0].purpose,'查测试资料')
  assert.match(await f.call('context'), /示例目录 .*查测试资料/)
  assert.match(f.prompt('role'),/RESOURCES.md/)
  assert.equal((await f.api(null,'guest')).status,403)
  fs.writeFileSync(file,inventory+resource.replace('可用','受限'))
  assert.equal((await library()).rows[0].status,'受限')
  assert.match(await f.call('context',{},'boss'),/示例目录 .*受限/)
  assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
  const pack = await f.api({action:'export_pack'})
  assert.equal(pack.status,200)
  assert.doesNotMatch(JSON.stringify(pack.data),/RESOURCES.md|示例目录/)
})

test('export/import HTTP round trip keeps the plan, milestones and task dates in a paused handoff', async t => {
  const at = new Date().toISOString(), end = new Date(Date.now() + 86400000).toISOString()
  const f = fixture(t, {
    plan: { summary: '完成迁移验证', startAt: at, endAt: end, reviewEverySeconds: 600, updatedAt: at,
      milestones: [{ id: 'g1-import', title: '验证公司包恢复', owner: 'pos-a', dueAt: end, status: 'active', note: '核对排期' }] },
    commissions: [{ id: 'cm-import-check', title: '检查导入数据', detail: '恢复计划和日期', owner: 'partner',
      status: 'active', createdAt: at, updatedAt: at, startAt: at, dueAt: end }],
  })
  const { registry } = teamHost(f)
  const exported = await f.api({ action: 'export_pack' })
  assert.equal(exported.status, 200)
  const pack = exported.data.pack
  const ledger = JSON.parse(pack.files.find(item => item.path === '.company/company.json').content)
  assert.equal(pack.inventory.schema, 2)
  assert.equal(pack.inventory.planMilestones, 1)
  assert.equal(pack.inventory.datedCommissions, 1)
  assert.deepEqual([ledger.plan.milestones[0].title, ledger.plan.milestones[0].dueAt], ['验证公司包恢复', end])
  assert.deepEqual([ledger.commissions[0].startAt, ledger.commissions[0].dueAt], [at, end])
  const imported = await f.api({ name: '迁移验收', pack }, 'owner', '/company/import')
  assert.equal(imported.status, 200, JSON.stringify(imported.data))
  const row = (await f.api()).data.companies.find(entry => entry.dir === imported.data.dir)
  assert.ok(row, 'imported company is visible in state')
  assert.equal(row.company.paused, true)
  assert.equal(row.company.needsHandoff, true)
  assert.notEqual(row.company.partner.sessionId, 'boss')
  assert.equal(row.company.plan.milestones[0].title, '验证公司包恢复')
  assert.equal(row.company.plan.milestones[0].dueAt, end)
  assert.equal(row.company.commissions[0].startAt, at)
  assert.equal(row.company.commissions[0].dueAt, end)
  assert.ok(registry.list().some(workspace => workspace.path === fs.realpathSync(row.dir)))
})

test('unified context carries Feishu access instructions and keeps login and bot ownership in DSH plugins', async t => {
  const f = fixture(t)
  const output = await f.call('context')
  for (const phrase of ['飞书接入（统一上下文 → 飞书通信）', 'DSH 官方飞书插件的共享用户授权', '每个岗位各有一个专属',
    '创建机器人', '飞书全量群消息权限', '旧全局桥已移除', '官方托管分派', 'company_feishu_reply', 'company_im_notify(summaryId, chatId, content)']) assert.ok(output.includes(phrase), phrase)
  assert.equal(output.includes('company_im_setup'), false, 'the removed legacy bridge tool is no longer suggested')
})

test('curated company IM directory flows into unified context without raw chat ids or secrets', async t => {
  const f = fixture(t)
  const file = path.join(path.dirname(f.file), 'im-info.json')
  fs.writeFileSync(file, JSON.stringify({
    version: 1, updatedAt: '2026-12-16T17:05:09.000Z',
    contacts: [{ name: '示例联系人', role: '业务负责人 · 交付验收', work: '公司方向、资源与交付验收' }],
    assistantNote: '示例助手账号是助手身份；Automation Bot 是机器人身份，不是人类判断人。',
    liveNote: '实时桥只接收私聊与示例协作群；其余工作群巡检兜底。',
    channels: [{ name: '示例协作群', mode: 'bot', work: '默认交付与双人评审', chatId: 'example_chat_route_01' }],
    wikis: [{ name: '示例产品资料', description: '产品资料', pages: ['项目规划', '市场调研'] }],
    mailboxes: [{ address: 'contact@example.test', kind: '公共邮箱', access: '只读', work: '商务合作与渠道机会' }],
  }))
  const output = await f.call('context')
  for (const text of ['公司 IM 信息 · 飞书', '示例联系人 · 业务负责人 · 交付验收 — 对接：公司方向、资源与交付验收',
    '示例助手账号是助手身份', '示例协作群（机器人） — 默认交付与双人评审',
    '示例产品资料 — 产品资料：项目规划、市场调研', 'contact@example.test · 公共邮箱 · 只读 — 商务合作与渠道机会']) assert.ok(output.includes(text), text)
  assert.ok(!output.includes('example_chat_route_01'), 'chat routing ids stay out of the model context brief')
  const normalized = normalizeImInfo({ version: 1, channels: [{ name: 'x', mode: 'unexpected', chatId: '../secret' }, { name: '', mode: 'bot' }], mailboxes: [{ address: ' a@b.test ' }, null], wikis: [{ name: 'Wiki', pages: ['ok', 7] }] })
  assert.deepEqual(normalized.channels, [{ name: 'x', mode: '', work: '' }])
  assert.deepEqual(normalized.mailboxes, [{ address: 'a@b.test', kind: '', access: '', work: '' }])
  assert.deepEqual(normalized.wikis, [{ name: 'Wiki', description: '', pages: ['ok'] }])
  assert.equal(imInfoBrief(null), '')
})

test('local inventory omits raw notes, phone numbers, credentials, duplicate and invalid rows', async t => {
  const f = fixture(t)
  const file = path.resolve(f.file,'../../RESOURCES.md')
  const library = async () => (await f.api()).data.companies[0].context.resources
  fs.writeFileSync(file, 'bad header')
  assert.equal((await library()).error,'format')
  const bad = ['18800000000','user@example.org','token=test','https://example.org/?invite=abcd'].map(v=>resource.replace('示例目录',v))
  fs.writeFileSync(file, 'unpublished\n'+inventory+[resource,...bad,resource,resource.replace('示例目录','新项').replace('12-15','02-30')].join('\n'))
  const lib = await library()
  assert.equal(lib.rows.length,1)
  assert.deepEqual(lib.skipped,[5,6,7,8,9,10])
  assert.doesNotMatch(JSON.stringify(lib)+await f.call('context'),/18800000000|example.org|token=test|unpublished/)
})

test('inventory refuses symbolic links and does not follow another company directory', async t => {
  const f = fixture(t)
  const file = path.resolve(f.file,'../../RESOURCES.md')
  fs.writeFileSync(path.resolve(file,'../../other.md'),inventory+resource)
  fs.symlinkSync('../other.md',file)
  assert.equal((await f.api()).data.companies[0].context.resources.error,'unavailable')
  assert.doesNotMatch(await f.call('context'),/示例目录/)
})

test('goal, role instructions, answer follow-up and experiment results share a read-only brain', async t => {
  const f = fixture(t, { initialRequest:'减少错发', initialSource:'owner',
    commissions:[{ id:'cm-a', owner:'pos-a', title:'下单测试', status:'active' }, {id:'cm-b', owner:'partner', title:'归档', status:'blocked', dependsOn:['cm-a']}],
    asks:[{ id:'ask-a', commissionId:'cm-a', status:'answered', answeredAt:'2025-01-01T00:00:00Z' }],
    efficiency:{iterations:[{id:'it-1',title:'对照组',verdict:'refuted',evidence:'样本复测',reusable:true},{id:'it-2',verdict:'validated',reusable:true},{id:'it-3',verdict:'running'}]} })
  const brain = async () => (await f.api()).data.companies[0].context.brain
  assert.deepEqual((await brain()).rows[0].waiting,['cm-a'])
  assert.deepEqual((await brain()).lessons,['it-1'])
  assert.match(await f.call('context'), /复盘 it-1 .*样本复测/)
  assert.match(await f.call('context'), /老板提出的公司目标.*减少错发/)
  assert.doesNotMatch(f.prompt('role'), /减少错发/)
  assert.match(f.prompt('role'), /pos-a \/ cm-a：核对答复/)
  assert.doesNotMatch(f.prompt('role'), /partner \/ cm-b：/)
  assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
  await f.call('update_commission',{id:'cm-a',title:'检查'})
  assert.deepEqual((await brain()).rows[1].check,['ask-a'])
  await f.call('update_commission',{id:'cm-a',progress:'已复测',evidence:'记录 2',source:'记录表',next:'对照'})
  assert.equal((await brain()).complete,1)
  assert.deepEqual((await brain()).rows[1].check,[])
  assert.equal((await brain()).blocked,1)
})

test('later edits to legacy evidence trigger review, not a second execution or assumed acceptance', async t => {
  const f = fixture(t, {commissions:[{id:'cm-old',status:'active',progress:'已处理',evidence:'旧记录',updatedAt:'2026-12-15T02:40:26Z'}],
    asks:[{id:'ask-1',commissionId:'cm-old',status:'answered',answeredAt:'2026-12-15T02:37:00Z'}]})
  assert.match(await f.call('context', {}, 'boss'), /旧记录有后续更新，核对答复后的回传/)
  assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
})

test('export → restore → bind partner and role → fresh owner confirmation → continue work', async t => {
  const f = fixture(t,{version:1, initialRequest:'验证订单', commissions:[{id:'cm-a',title:'测试',status:'active',owner:'pos-a'}]})
  const body = {action:'export_pack'}
  assert.equal((await f.api(body,'guest')).status,403)
  const {pack} = (await f.api(body)).data
  assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
  const dir = path.resolve(f.file,'../../../restored')
  restoreCompany(pack, dir)
  const post = more => f.api({dir,action:'resume',...more})
  assert.equal((await post()).status,409)
  assert.match(await f.call('open',{},'new-partner',dir), /仍暂停/)
  assert.match(await f.call('status',{},'new-partner'), /自动运行已关闭/)
  await assert.rejects(f.call('resume',{},'new-partner'), /交接/)
  await assert.rejects(f.call('alarm',{afterSeconds:60},'new-partner'), /交接/)
  await assert.rejects(f.call('update_commission',{id:'cm-a',progress:'不应写入'},'new-partner'), /交接/)
  assert.doesNotMatch(f.prompt('new-partner'),/持续运行|岗位边界/)
  await assert.rejects(f.call('bind_position',{positionId:'pos-a'},'new-partner'), /独立/)
  await f.call('bind_position',{positionId:'efficiency'},'new-efficiency',dir)
  await f.call('bind_position',{positionId:'pos-a'},'tester',dir)
  f.end('new-partner'); f.end('new-efficiency'); f.end('tester')
  assert.equal(f.wakes.length,0)
  assert.match(await f.call('context',{},'tester'),/验证订单/)
  const read = () => JSON.parse(fs.readFileSync(path.join(dir,'.company/company.json')))
  assert.equal((await post({confirmPartner:'new-partner',reviewedAt:'stale'})).status,409)
  assert.equal((await post({confirmPartner:'new-partner',reviewedAt:read().updatedAt})).status,200)
  assert.equal(read().needsHandoff,false)
  await f.call('update_commission',{id:'cm-a',progress:'新机回传',evidence:'测试通过'},'tester')
  assert.equal(read().commissions[0].progress,'新机回传')
  assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
  assert.equal(f.wakes.length,3)
})

test('version, evidence updates, real clocks, first report immutable and local audits excluded from exports',async t=>{
  const f=fixture(t), read=async()=> (await f.api()).data.companies[0].context.brain.lab
  assert.equal((await f.api()).data.pluginVersion,manifest.version)
  assert.ok('update' in (await f.api()).data, 'state exposes the persisted last update result across HMR reloads')
  await f.call('add_commission',{title:'sample'})
  const id=(await f.state()).commissions[0].id
  await f.call('ask',{commissionId:id,question:'confirm?',scope:'sample 1',category:'critical'})
  const askId=(await f.state()).asks[0].id
  assert.equal((await f.api({action:'answer_ask',askId,answer:'ok'})).status,200)
  await f.call('update_commission',{id,progress:'checked',evidence:'record-1',source:'table'})
  const at=(await f.state()).asks[0].firstReportAt;assert.ok(at)
  await f.call('update_commission',{id,reportState:'ready',progress:'checked',evidence:'record-2'})
  assert.equal((await f.state()).asks[0].firstReportAt,at)
  await f.call('update_commission',{id,reviewDecision:'accept'},'boss')
  const audit={track:'harness',level:2,metric:'4/5',evidence:'private-local-evidence'}
  await assert.rejects(f.call('efficiency_update',{audit:{...audit,level:8}}))
  await f.call('efficiency_update',{model:4,tools:3,data:2,feedback:2,audit})
  await f.call('iteration',{title:'sample',hypothesis:'test',verdict:'refuted',evidence:'contradiction'})
  const d=await read();assert.equal(d.score,48);assert.equal(d.infra[1].level,2);assert.equal(d.flow.execution.n,1);assert.equal(d.flow.sync.n,1)
  assert.match(await f.call('context'),/实际能力指数.*48/);assert.doesNotMatch(JSON.stringify((await f.api({action:'export_pack'})).data.pack),/private-local-evidence/)
})

test('legacy reads do not write, ratings keep decimals and outcomes require evidence', async t => {
  const f = fixture(t, { efficiency: { factors: { model: 2.7 }, iterations: [{ verdict: 'validated', evidence: ' ' }, { verdict: 'refuted', evidence: 'sample' }] } })
  assert.match(await f.call('status'), /基模 2.7.*已验证迭代 1/)
  assert.equal((await f.state()).policy.rules.download, 'ai', 'new company defaults low-risk free public downloads to autonomous; legacy explicit rules remain unchanged')
  assert.equal(fs.readFileSync(f.file, 'utf8'), f.original)
  assert.equal(f.prompt('unrelated'), '')
  assert.match(f.prompt('role'), /测评/)
  assert.doesNotMatch(f.prompt('role'), /等合伙人分配/)
})

test('company rules require owner, paired criteria and the current revision', async t => {
  const f = fixture(t)
  const policy = (await f.state()).policy
  const body = { action: 'set_policy', policy }
  policy.goal = '减少遗漏'
  assert.equal((await f.api(body, 'guest')).status, 403)
  assert.equal((await f.api(body)).status, 400)
  policy.accept = '样本全部验证'
  policy.rules.test = 'human'
  assert.equal((await f.api(body)).status, 200)
  assert.equal((await f.api(body)).status, 409)
  assert.match(f.prompt('role'), /样本全部验证/)
  assert.match(await f.call('context'), /测.*→ 人判断/)
  assert.match(await f.call('ask', { category: 'draft', question: '做内部草稿？' }), /可自主/)
  assert.equal((await f.state()).asks.length, 0)
  await f.call('ask', { category: 'test', question: '复测？' })
  assert.equal((await f.state()).asks.length, 1)
  await assert.rejects(f.call('note', { text: '复测', category: 'test', evidence: '12' }))
  await assert.rejects(f.call('note', { text: '起草', category: 'draft' }))
  await f.call('note', { text: '起草', category: 'draft', evidence: '报告第 2 页' })
  assert.equal((await f.state()).decisions[0].owner, '质检')
})

test('goal-aligned reversible work proceeds without a routine approval while critical matters still wait', async t => {
  const f = fixture(t, { policy: { rules: { research: 'ai', draft: 'ai', test: 'ai', download: 'human' } } })
  const policy = (await f.state()).policy
  assert.equal(policyOf().rules.download, 'ai', 'new companies start with free public downloads as independent work')
  assert.equal(policy.rules.download, 'human', 'an existing company’s explicit or legacy human rule is not silently widened')
  const brief = await f.call('context')
  const rolePrompt = f.prompt('role')
  for (const phrase of ['最小可逆尝试', '其他独立工作', '不把普通执行路径']) {
    assert.ok(brief.includes(phrase), `context includes ${phrase}`)
    assert.ok(rolePrompt.includes(phrase), `operating prompt includes ${phrase}`)
  }
  const before = (await f.state()).asks.length
  const autonomous = await f.call('ask', { question: '内部草稿的措辞是否选甲？', category: 'draft' })
  assert.match(autonomous, /最小可逆尝试/)
  assert.equal((await f.state()).asks.length, before)
  await assert.rejects(f.call('ask', { question: '是否自主支付？', category: 'unexpected' }), /判断类别无效/)
  assert.equal((await f.state()).asks.length, before)
  const humanAction = await f.call('ask', { question: '请你扫码验证', category: 'draft', humanAction: true })
  assert.match(humanAction, /本人操作/)
  assert.equal((await f.state()).asks.at(-1).category, 'critical')
  const critical = await f.call('ask', { question: '是否修改已确认目标？', category: 'critical' })
  assert.match(critical, /只暂停依赖此答复的步骤/)
  assert.equal((await f.state()).asks.at(-1).category, 'critical')
  assert.match(f.prompt('boss'), /最高运营决策者/)
  assert.match(f.prompt('role'), /最小可逆尝试/)
})

test('old full-width menus become independent answers; a stale menu cannot be approved in bulk', async t => {
  const choices = ['A 选择甲（推荐）', 'B 仅这次选择乙', 'C 稍后再说']
  const options = choices.join(' ｜ ')
  const f = fixture(t, { asks: [{ id: 'ask-legacy', ownerSessionId:'role', status:'open', options, optionList:[options] }] })
  assert.deepEqual((await f.state()).asks[0].optionList, choices)
  assert.equal(fs.readFileSync(f.file,'utf8'), f.original)
  const body = { action:'answer_ask', askId:'ask-legacy' }
  assert.equal((await f.api({ ...body, answer:options })).status, 400)
  assert.equal((await f.api({ ...body, answer:'B', option:true })).status, 409)
  assert.equal(f.prompts.length, 0)
  assert.equal((await f.api({ ...body, answer:choices[1], option:true })).data.delivery, 'sent')
  assert.equal((await f.state()).asks[0].answer, choices[1])
  assert.equal(f.prompts.length, 1)
  assert.match(await f.call('answer', {id:body.askId}), /当前为原提问岗位/)
  assert.match(await f.call('answer', {id:body.askId}, 'boss'), /仅供核对，不得据此执行/)
})

test('mixed menus, custom answers, array caches and URL punctuation stay distinct', async t => {
  const f = fixture(t, { asks: [{optionList:['甲；含说明','乙']}, {options:['甲│乙']}] })
  for (const options of ['甲；乙;丙', '甲；含说明 | 乙\n丙 ｜ 丙 ｜ 其他：____', 'https://example.org/a;b；乙']) {
    await f.call('ask', { question:options, options })
  }
  const asks = (await f.state()).asks
  assert.deepEqual(asks.map(a => a.optionList), [['甲；含说明','乙'],['甲','乙'],['甲','乙','丙'],['甲；含说明','乙','丙'],['https://example.org/a;b','乙']])
  const reply = '都不选；请另拟方案'
  assert.equal((await f.api({ action:'answer_ask',askId:asks[2].id,answer:reply })).data.ask.answer, reply)
})

test('legacy chart reads only the original mission section, not the current goal or neighboring content', async t => {
  const f = fixture(t, { policy:{goal:'最新目标'}, commissions:[{id:'cm-a',title:'普通任务'}] })
  const read = async () => (await f.api()).data.companies[0].context.origin
  assert.equal(await read(), null)
  const file = path.join(path.dirname(path.dirname(f.file)), 'BRIEF.md')
  fs.writeFileSync(file, '# 旧公司\n## 使命\n**初始目标**\n1. 交付\n## 私有\n不公开')
  assert.deepEqual(await read(), {source:'brief',line:2,title:'使命',text:'初始目标\n1. 交付'})
  assert.equal(fs.readFileSync(f.file,'utf8'), f.original)
  const g = fixture(t)
  fs.symlinkSync(file, path.join(path.dirname(path.dirname(g.file)), 'BRIEF.md'))
  assert.equal((await g.api()).data.companies[0].context.origin, null)
})

function teamHost(f) {
  if (globalThis.makeIsolatedHost) return globalThis.makeIsolatedHost(f.services)
  const rooms = new Map(), titles = new Map()
  const registry = f.services.workspaceRegistry = {
    list:()=>Array.from(rooms.values()), get:id=>rooms.get(id), resolveByPath:dir=>registry.list().find(w=>w.path===dir),
    async create(dir) {
      const id = `ws-${rooms.size}`
      if (registry.resolveByPath(dir)) return registry.resolveByPath(dir)
      const ws = { id, path:fs.realpathSync(dir), sessionIds:[] }
      rooms.set(id,ws);return ws
    },
  }
  Object.assign(f.services.sessionController,{
    async create({workspaceId,sessionId}) {
      const w = registry.get(workspaceId)
      assert.ok(!registry.list().some(r=>r.sessionIds.includes(sessionId)))
      w.sessionIds.push(sessionId);return {sessionId}
    },
    async rename({sessionId,title}) {titles.set(sessionId,title)},
  })
  return {registry,titles}
}

test('blank startup: actual workspace membership, paused onboarding, five independent wake targets',async t=>{
  const f=fixture(t,{},true), {registry,titles}=teamHost(f)
  await t.waitFor(()=>assert.equal(titles.size,5),{timeout:2500,interval:10})
  const [w]=registry.list(), ids=w.sessionIds
  assert.equal(new Set(ids).size,5)
  assert.match(await f.call('setup',{},'installer'),/"members":5/)
  assert.equal(registry.list().length,1);assert.equal(w.sessionIds.length,5)
  const c=await f.state(), dir=c.dir
  assert.equal(c.paused,true);assert.equal(c.autoContinue,false);assert.equal(c.needsHandoff,true)
  assert.deepEqual(new Set([c.partner,c.efficiencyPartner,...c.positions].map(p=>p.sessionId)),new Set(ids))
  assert.equal(c.efficiencyPartner.name,'效率部合伙人')
  assert.deepEqual(c.positions.map(p=>p.name),['营销获客','独立站与履约','产品与 App'])
  assert.equal(new Set(c.commissions.map(j=>j.owner)).size,5)
  assert.ok(c.commissions.some(j=>j.owner==='efficiency'))
  assert.equal((await f.api()).data.companies[0].workspaceId,w.id)
  assert.ok(fs.existsSync(path.join(w.path,'UNIFIED-CONTEXT.md')))
  await assert.rejects(f.call('setup',{},c.partner.sessionId))
  await assert.rejects(f.call('bind_position',{positionId:c.positions[0].id,force:true},c.partner.sessionId))
  const resume={dir,action:'resume',workspaceId:w.id,confirmPartner:c.partner.sessionId,reviewedAt:c.updatedAt}
  assert.equal((await f.api(resume)).status,400);assert.equal(f.wakes.length,0)
  assert.equal((await f.api({dir,action:'set_policy',policy:{...c.policy,goal:'验证样例',accept:'四份证据'}})).status,200)
  resume.reviewedAt=(await f.state()).updatedAt
  assert.equal((await f.api({...resume,workspaceId:'wrong'})).status,400)
  assert.equal((await f.api(resume,'guest')).status,403);assert.equal(f.wakes.length,0)
  assert.equal((await f.api(resume)).status,200)
  await t.waitFor(()=>assert.equal(f.wakes.length,5))
  assert.deepEqual(new Set(f.wakes.map(w=>w.target.sessionId)),new Set(ids))
  for (const wake of f.wakes) {
    const id=wake.target.sessionId, owner=c.efficiencyPartner.sessionId===id?'efficiency':c.positions.find(p=>p.sessionId===id)?.id || 'partner'
    for (const prompt of [wake.prompt,f.prompt(id)]) {
      assert.match(prompt,/【并行工作指令】/)
      if(owner==='efficiency'){assert.match(prompt,/效率部合伙人/);assert.match(prompt,/不代替业务/)}else{assert.ok(prompt.includes(`owner=${owner}`));assert.match(prompt,/dependsOn/)}
    }
  }
})

test('import: retry after partial creation and lost receipt, no rebinding, no automatic start',async t=>{
  const f=fixture(t), {registry}=teamHost(f), controller=f.services.sessionController
  const source=path.join(path.dirname(path.dirname(path.dirname(f.file))),'safe.company.json')
  const pack=(await f.api({action:'export_pack'})).data.pack
  fs.writeFileSync(source,JSON.stringify(pack))
  const create=controller.create.bind(controller);let calls=0
  controller.create=async args=>{const r=await create(args);if(++calls===2)throw Error('lost receipt');return r}
  const setup=()=>f.call('setup',{name:'import',source},'installer')
  await assert.rejects(setup(),/lost receipt/)
  assert.match(await setup(),/"members":3/);await setup()
  const [ws]=registry.list();assert.equal(calls,3);assert.equal(ws.sessionIds.length,3)
  assert.ok(!ws.sessionIds.some(id=>['boss','role'].includes(id)))
  const entry=(await f.api()).data.companies.find(e=>e.dir===ws.path)
  assert.ok(entry.company.needsHandoff && entry.company.paused)
  assert.equal((await f.api({action:'prepare_team',dir:entry.dir})).status,200)
  await assert.rejects(f.call('setup',{name:'sample'},'installer'))
  assert.equal(f.wakes.length,0);assert.equal(fs.readFileSync(f.file,'utf8'),f.original)
})

test('a founding request is captured once, independent of later goal edits and commissions', async t => {
  const f = fixture(t)
  const policy = (await f.state()).policy
  const save = {action:'set_policy',initialRequest:'最早提出来的需求',policy}
  assert.equal((await f.api(save,'guest')).status, 403)
  assert.equal((await f.api(save)).status, 200)
  policy.revision++
  assert.equal((await f.api({ ...save,initialRequest:'改写' })).status,409)
  assert.equal((await f.api({action:'set_policy',policy:{...policy,goal:'新目标',accept:'新标准'}})).status,200)
  teamHost(f)
  const result = await f.api({ name:'new', initialRequest:'从这里开始' }, 'owner','/company/prepare')
  assert.equal(result.status,200)
  const { companies } = (await f.api()).data
  assert.equal(companies.find(c => c.company.name === 'sample').context.origin.text,save.initialRequest)
  const created = companies.find(c => c.dir === result.data.dir)
  assert.equal(created.context.origin.text,'从这里开始')
  assert.equal(created.company.commissions[0].title,'拆解并推进公司初始目标', 'task card gets a concise title, not the whole founding goal')
  assert.match(created.company.commissions[0].detail,/从这里开始/, 'the founding goal is retained in the task detail')
  assert.equal(created.company.paused,false);assert.equal(created.company.needsHandoff,false);assert.equal(created.company.autoContinue,true, 'panel creation starts immediately')
  delete f.services.workspaceRegistry
  await f.call('open',{name:'using-tool',commission:'起点'},'founder')
  await f.call('open',{commission:'另一委托'},'founder')
  const other = (await f.api()).data.companies.find(c => c.company.partner.sessionId === 'founder')
  assert.deepEqual(other.context.origin,{source:'commission',text:'起点'})
})

test('one decision per scope, owner-only answer cannot be overwritten or reused', async t => {
  const f = fixture(t, { paused: true })
  const ask = { question: '同意方案？', scope: 'v1' }
  await f.call('ask', ask)
  await f.call('ask', { ...ask, question: ' 同意方案? ' }, 'boss')
  const [a] = (await f.state()).asks
  await f.call('answer', { id: a.id, answer: '伪造' })
  assert.equal((await f.state()).asks[0].status, 'open')
  const body = { action: 'answer_ask', askId: a.id, answer: '仅限本次' }
  assert.equal((await f.api(body, 'guest')).status, 403)
  assert.equal((await f.api(body)).status, 200)
  assert.equal((await f.api(body)).status, 409)
  assert.match(await f.call('ask', ask), /仅限本次/)
  assert.equal((await f.state()).asks.length, 1)
  await f.call('ask', { ...ask, scope: 'v2' })
  assert.equal((await f.state()).asks.length, 2)
  assert.deepEqual(f.events, [])
})

test('parallel members only advance their own work, completion requires evidence', async t => {
  const f = fixture(t)
  const job = { title: '补测', owner: 'pos-a' }
  await f.call('add_commission', job)
  await f.call('add_commission', job)
  assert.equal((await f.state()).commissions.length, 1)
  const { id } = (await f.state()).commissions[0]
  await assert.rejects(f.call('update_commission', { id, status: 'done' }))
  await f.call('update_commission', { id, status: 'blocked', next: '改用匿名样本' })
  assert.match(await f.call('status'), /改用匿名样本/)
  await f.call('update_commission', { id, reportState: 'ready', evidence: '7 项通过' })
  await assert.rejects(f.call('update_commission', { id, status: 'done', evidence: '7 项通过' }), /不能自行验收/)
  await assert.rejects(f.call('pause'))
  await assert.rejects(f.call('add_commission', { title: '抢单', owner: 'partner' }))
})

test('workers submit evidence for independent acceptance and waiting is distinct from being blocked', async t => {
  const f = fixture(t)
  await f.call('add_commission', { title: '独立验收门禁', owner: 'pos-a' })
  const { id } = (await f.state()).commissions[0]
  await assert.rejects(f.call('update_commission', { id, status: 'done', evidence: '自报完成' }), /不能自行验收/)
  await f.call('update_commission', { id, reportState: 'ready', evidence: '第一次：7项通过', next: '补第二部分' })
  let job = (await f.state()).commissions[0]
  assert.equal(job.status, 'active')
  assert.equal(job.reviewState, 'pending')
  assert.equal(job.attempts, 1)
  await assert.rejects(f.call('update_commission', { id, reviewDecision: 'accept' }, 'role'), /业务合伙人/)
  await f.call('update_commission', { id, reviewDecision: 'reject', reviewNote: '缺少边界样本' }, 'boss')
  job = (await f.state()).commissions[0]
  assert.equal(job.status, 'active')
  assert.equal(job.reviewState, 'rejected')
  assert.equal(job.reviewNote, '缺少边界样本')
  assert.equal(job.completedAt, undefined)
  assert.match(await f.call('status', {}, 'boss'), /验收状态：rejected/)
  await f.call('update_commission', { id, reportState: 'waiting', waitingOn: 'external', waitTarget: '等供应商回传证书', waitCheckAt: '2099-01-02T09:30:00Z', next: '到期核对；先做另一条独立项' })
  job = (await f.state()).commissions[0]
  assert.equal(job.waitingOn, 'external')
  assert.equal(job.reportState, 'waiting')
  assert.match(job.waitCheckAt, /^2099-01-02T09:30/)
  assert.match(await f.call('context'), /临时等待：external/)
  await f.call('update_commission', { id, reportState: 'progress', progress: '样本已补' })
  job = (await f.state()).commissions[0]
  assert.equal(job.waitingOn, undefined, 'progress clears the temporary wait')
  await f.call('update_commission', { id, reportState: 'ready', evidence: '第二次：7项+边界样本通过' })
  job = (await f.state()).commissions[0]
  assert.equal(job.reviewState, 'pending')
  assert.equal(job.attempts, 2)
  await f.call('update_commission', { id, reviewDecision: 'accept', reviewNote: '核对证据通过' }, 'boss')
  job = (await f.state()).commissions[0]
  assert.equal(job.status, 'done')
  assert.equal(job.reviewState, 'accepted')
  assert.equal(job.acceptedBy, 'boss')
  assert.equal(job.reportState, 'accepted')
  assert.equal(job.attemptLog.length, 2)
})

test('stable event ids make retried commission writes idempotent', async t => {
  const f = fixture(t)
  await f.call('add_commission', { title: '事件幂等', owner: 'pos-a' })
  const { id } = (await f.state()).commissions[0]
  await f.call('update_commission', { id, reportState: 'ready', evidence: '首份证据', eventId: 'evt-ready-1' })
  let job = (await f.state()).commissions[0]
  assert.equal(job.attempts, 1)
  assert.equal(job.evidence, '首份证据')
  const historyBefore = (await f.state()).history.length
  const duplicate = await f.call('update_commission', { id, reportState: 'ready', evidence: '篡改后的重复证据', eventId: 'evt-ready-1' })
  assert.match(duplicate, /未再次修改|已处理/)
  job = (await f.state()).commissions[0]
  assert.equal(job.attempts, 1, 'duplicate delivery must not create a second attempt')
  assert.equal(job.evidence, '首份证据', 'duplicate delivery must not overwrite accepted evidence')
  assert.equal((await f.state()).history.length, historyBefore, 'duplicate delivery must not append history')
  await assert.rejects(f.call('update_commission', { id, progress: '冒用事件标识', eventId: 'evt-ready-1' }, 'boss'), /其他成员/)
  await f.call('update_commission', { id, reviewDecision: 'reject', reviewNote: '缺边界样本', eventId: 'evt-reject-1' }, 'boss')
  const afterReject = await f.state()
  const again = await f.call('update_commission', { id, reviewDecision: 'accept', eventId: 'evt-reject-1' }, 'boss')
  assert.match(again, /已处理/)
  const final = await f.state()
  assert.equal(final.commissions[0].reviewState, 'rejected', 'replayed reject must not later flip into an accept')
  assert.equal(final.history.length, afterReject.history.length)
})

test('waitCheckAt pulls the next wake to its check time while other active work keeps normal cadence', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  await f.call('add_commission', { title: '等待外部回执', owner: 'pos-a' })
  const id = (await f.state()).commissions[0].id
  const soon = new Date(Date.now() + 120_000).toISOString()
  await f.call('update_commission', { id, reportState: 'waiting', waitingOn: 'external', waitTarget: '等对方回执', waitCheckAt: soon, next: '到期核对' })
  await f.end('role')
  await settle()
  let wake = f.wakes.filter(item => item.target.sessionId === 'role').at(-1)
  assert.match(wake.prompt, /等待核对到期/)
  assert.ok(wake.timing.after_seconds >= 100 && wake.timing.after_seconds <= 125, `wait due should pull wake forward, got ${wake.timing.after_seconds}`)
  await f.call('update_commission', { id, reportState: 'progress', progress: '回执提前到了' })
  await f.end('role')
  await settle()
  wake = f.wakes.filter(item => item.target.sessionId === 'role').at(-1)
  assert.doesNotMatch(wake.prompt, /等待核对到期/)
  assert.equal(wake.timing.after_seconds, 900)
  const later = new Date(Date.now() + 3_600_000).toISOString()
  await f.call('update_commission', { id, reportState: 'waiting', waitingOn: 'human', waitTarget: '等本人周末回复', waitCheckAt: later, next: '到点核对' })
  await f.end('role')
  await settle()
  wake = f.wakes.filter(item => item.target.sessionId === 'role').at(-1)
  assert.match(wake.prompt, /等待核对到期/)
  assert.ok(wake.timing.after_seconds >= 3590 && wake.timing.after_seconds <= 3610, 'when only waiting work remains, next wake follows its later check time')
  await f.call('add_commission', { title: '另一条独立工作', owner: 'pos-a' }, 'boss')
  await f.end('role')
  await settle()
  wake = f.wakes.filter(item => item.target.sessionId === 'role').at(-1)
  assert.equal(wake.timing.after_seconds, 900, 'independent active work restores normal cadence rather than sleeping until the later wait date')
})

test('write tool receipts stay concise instead of echoing the whole company brief', async t => {
  const f = fixture(t)
  const added = await f.call('add_commission', { title: '回执体量验证', detail: '用短回执代替全量简报', owner: 'pos-a' }, 'boss')
  assert.match(added, /已新增委托 cm-/)
  assert.match(added, /回执体量验证/)
  assert.match(added, /负责：pos-a/)
  assert.doesNotMatch(added, /统一上下文：/)
  assert.ok(added.length < 260, `add_commission receipt too long: ${added.length}`)
  const job = (await f.state()).commissions[0]
  const updated = await f.call('update_commission', { id: job.id, progress: '已测回执体量', evidence: '本地基线 metrics JSON', source: 'work/efficiency/metrics-2026-12-21.json', next: '复测' }, 'role')
  assert.match(updated, new RegExp(`已更新委托 ${job.id}`))
  assert.doesNotMatch(updated, /统一上下文：/)
  assert.doesNotMatch(updated, /证据：/)
  assert.ok(updated.length < 180, `update_commission receipt too long: ${updated.length}`)
  const positioned = await f.call('add_position', { name: '测试岗位', responsibility: '仅用于回执体量断言' }, 'boss')
  assert.match(positioned, /已新增岗位 pos-/)
  assert.match(positioned, /未启动会话/)
  assert.doesNotMatch(positioned, /统一上下文：/)
  assert.ok(positioned.length < 260, `add_position receipt too long: ${positioned.length}`)
  // The full ledger is still available on demand through company_status.
  const status = await f.call('status')
  assert.match(status, /已测回执体量/)
  assert.match(status, /本地基线 metrics JSON/)
})

test('company_status compacts done commissions to one line while context keeps full evidence', async t => {
  const f = fixture(t)
  await f.call('add_commission', { title: '已完成块压缩验证', owner: 'pos-a', detail: 'DETAIL_SHOULD_NOT_BE_IN_COMPACT_STATUS' }, 'boss')
  const doneJob = (await f.state()).commissions[0]
  await f.call('update_commission', { id: doneJob.id, reportState: 'ready', progress: 'DONE_PROGRESS_SENTINEL', evidence: 'DONE_EVIDENCE_SENTINEL', source: 'DONE_SOURCE_SENTINEL', next: 'DONE_NEXT_SENTINEL' }, 'role')
  await f.call('update_commission', { id: doneJob.id, reviewDecision: 'accept' }, 'boss')
  const savedDone = (await f.state()).commissions.find(item => item.id === doneJob.id)
  const status = await f.call('status', {}, 'boss')
  assert.match(status, new RegExp(`- 委托 ${doneJob.id} \\[done\\] 已完成块压缩验证（负责：pos-a，完成于 .+）`))
  assert.doesNotMatch(status, /DONE_PROGRESS_SENTINEL/)
  assert.doesNotMatch(status, /DONE_EVIDENCE_SENTINEL/)
  assert.doesNotMatch(status, /DONE_SOURCE_SENTINEL/)
  assert.doesNotMatch(status, /DONE_NEXT_SENTINEL/)
  assert.doesNotMatch(status, /DETAIL_SHOULD_NOT_BE_IN_COMPACT_STATUS/)
  assert.match(status, new RegExp(savedDone.completedAt.replace(/[.]/g, '\\.')))
  // Active, blocked and paused commissions keep their full blocks.
  for (const [title, state] of [['在办完整块', 'active'], ['受阻完整块', 'blocked'], ['暂停完整块', 'paused']]) {
    await f.call('add_commission', { title, owner: 'pos-a' }, 'boss')
    const job = (await f.state()).commissions.find(item => item.title === title)
    await f.call('update_commission', { id: job.id, status: state, progress: `${title}-PROGRESS`, next: `${title}-NEXT`, evidence: `${title}-EVIDENCE` }, 'boss')
    const out = await f.call('status', {}, 'boss')
    assert.match(out, new RegExp(`- 委托 ${job.id} \\[${state}\\] ${title}（负责：pos-a）`))
    assert.match(out, new RegExp(`${title}-PROGRESS`))
    assert.match(out, new RegExp(`${title}-NEXT`))
    assert.match(out, new RegExp(`${title}-EVIDENCE`))
  }
  // Default context is a bounded current-memory view: completed history is
  // hidden unless explicitly recalled by query, so old evidence cannot look
  // like current instructions or open work.
  const context = await f.call('context', {}, 'boss')
  assert.doesNotMatch(context, /DONE_EVIDENCE_SENTINEL/)
  assert.doesNotMatch(context, /DONE_PROGRESS_SENTINEL/)
  assert.doesNotMatch(context, /DONE_NEXT_SENTINEL/)
  assert.doesNotMatch(context, /DETAIL_SHOULD_NOT_BE_IN_COMPACT_STATUS/)
  const recalled = await f.call('context', { query: 'DONE_EVIDENCE_SENTINEL' }, 'boss')
  assert.match(recalled, /历史\/工作项/)
  assert.match(recalled, /DONE_EVIDENCE_SENTINEL/)
})

test('each company has its own efficiency partner with efficiency-only authority', async t => {
  const f = fixture(t, {
    paused: false, autoContinue: true,
    efficiencyPartner: { name: '效率部合伙人', sessionId: 'efficiency-role' },
  })
  const status = await f.call('status', {}, 'efficiency-role')
  assert.match(status, /业务合伙人：/)
  assert.match(status, /效率部合伙人：/)
  assert.match(status, /不代替业务合伙人/)
  const prompt = f.prompt('efficiency-role')
  assert.match(prompt, /效率部合伙人/)
  assert.match(prompt, /不代替业务合伙人/)
  assert.doesNotMatch(prompt, /你是.*最高运营决策者/)
  await assert.rejects(f.call('plan_update', { summary: '越权改业务计划' }, 'efficiency-role'), /业务合伙人/)
  await assert.rejects(f.call('add_position', { name: '效率部私设岗位', responsibility: '不应创建' }, 'efficiency-role'), /业务合伙人/)
  await assert.rejects(f.call('pause', { reason: '越权暂停' }, 'efficiency-role'), /业务合伙人/)
  await assert.rejects(f.call('add_commission', { title: '接管业务', owner: 'partner' }, 'efficiency-role'), /效率部合伙人/)
  await assert.rejects(f.call('add_commission', { title: '指派岗位', owner: 'pos-a' }, 'efficiency-role'), /效率部合伙人/)
  await f.call('add_commission', { title: '缩短回传等待', detail: '记录基线与验证结果', owner: 'efficiency' }, 'efficiency-role')
  let saved = await f.state()
  const efficiencyJob = saved.commissions.find(job => job.title === '缩短回传等待')
  assert.equal(efficiencyJob.owner, 'efficiency')
  await assert.rejects(f.call('update_commission', { id: efficiencyJob.id, reportState: 'ready' }, 'efficiency-role'), /evidence/)
  await f.call('update_commission', { id: efficiencyJob.id, reportState: 'ready', evidence: '实测等待由 20 分降到 8 分' }, 'efficiency-role')
  assert.equal((await f.state()).commissions.find(job => job.id === efficiencyJob.id).reviewState, 'pending')
  await f.call('update_commission', { id: efficiencyJob.id, reviewDecision: 'accept' }, 'boss')
  assert.equal((await f.state()).commissions.find(job => job.id === efficiencyJob.id).status, 'done')
  const businessJob = await f.call('add_commission', { title: '业务交付', owner: 'partner' }, 'boss')
  assert.match(businessJob, /业务交付/)
  const assigned = await f.call('add_commission', { title: '核查协作等待', owner: 'efficiency' }, 'boss')
  assert.match(assigned, /核查协作等待/)
  assert.ok(f.wakes.some(wake => wake.target.sessionId === 'efficiency-role'))
  await f.call('efficiency_update', { tools: 3, note: '等待样本不足，先取证' }, 'efficiency-role')
  await f.call('efficiency_update', { audit: { track: 'outcomes', level: 1, metric: '回传耗时样本', evidence: '本地实测表' } }, 'efficiency-role')
  saved = await f.state()
  assert.equal(saved.efficiency.audits.at(-1).by, 'efficiency')
  await f.call('iteration', { title: '回传等待下降', hypothesis: '统一模板会缩短等待', action: '补齐字段', evidence: '等待由20分降到8分', verdict: 'validated' }, 'efficiency-role')
  await f.call('note', { category: 'test', text: '等待样本已整理', evidence: '本地实测表' }, 'efficiency-role')
  saved = await f.state()
  assert.equal(saved.decisions.at(-1).owner, '效率部合伙人')
  assert.equal(saved.efficiency.iterations.at(-1).verdict, 'validated')
})

test('efficiency auto wake stays on efficiency and OKR governance, not business task reporting', async t => {
  const f = fixture(t, { paused: false, autoContinue: true, efficiencyPartner: { name: '效率部合伙人', sessionId: 'efficiency-role' } })
  f.prompt('efficiency-role')
  f.end('efficiency-role')
  await new Promise(resolve => setImmediate(resolve))
  const wake = f.wakes.find(w => w.target.sessionId === 'efficiency-role')
  assert.ok(wake, 'efficiency session should get its automatic wake')
  assert.match(wake.prompt, /效率部基建复盘/)
  assert.match(wake.prompt, /不是业务值班/)
  assert.match(wake.prompt, /不要检阅或播报具体业务任务状态/)
  assert.match(wake.prompt, /OKR\/目标治理/)
  assert.match(wake.prompt, /保持静默/)
  assert.doesNotMatch(wake.prompt, /公司效率部值班/)
  assert.doesNotMatch(wake.prompt, /信息是否顺畅|委托是否粒度适中|协作是否等待/)
})

test('startup reconciliation restores member wakes missing from an already-running company', async t => {
  const f = fixture(t, {
    paused: false, autoContinue: true,
    efficiencyPartner: { name: '效率部合伙人', sessionId: 'efficiency-role' },
  }, false, true)
  await new Promise(resolve => setTimeout(resolve, 20))
  const byTarget = new Map(f.wakes.map(wake => [wake.target.sessionId, wake]))
  assert.deepEqual([...byTarget.keys()].sort(), ['boss', 'efficiency-role', 'role'])
  assert.equal(byTarget.get('boss').timing.after_seconds, 600)
  assert.equal(byTarget.get('role').timing.after_seconds, 900)
  assert.equal(byTarget.get('efficiency-role').timing.after_seconds, 3600)
  assert.match(byTarget.get('role').prompt, /公司自动续跑/)
  const count = f.wakes.length
  f.end('role'); f.end('boss'); f.end('efficiency-role')
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(f.wakes.length, count, 'recovery must reuse existing wakes instead of stacking duplicates')
})

test('the continuity watchdog restores every running member after all one-shot wakes disappear', async t => {
  const settle = ms => new Promise(resolve => setTimeout(resolve, ms))
  const startedAt = new Date().toISOString()
  const f = fixture(t, { paused: false, autoContinue: true, operating: { startedAt } }, false, true, {
    seedWake: false,
    config: { continuityWatchdogMs: 25 },
  })
  await settle(40)
  assert.deepEqual(f.wakes.map(wake => wake.target.sessionId).sort(), ['boss', 'role'])
  assert.ok(f.wakes.every(wake => wake.timing.after_seconds === 5), 'a fresh host start immediately schedules a recovery check when all wakes were missing')
  assert.ok(f.wakes.every(wake => wake.prompt.includes('公司启动恢复')))
  // Simulate all persisted triggers disappearing (lost timers or host restart).
  f.wakes.length = 0
  await settle(65)
  assert.deepEqual(f.wakes.map(wake => wake.target.sessionId).sort(), ['boss', 'role'], 'heartbeat rebuilds the run without waiting for a session turn-end event')
  // An unstarted company with no starts marker is not revived by the watchdog.
  const untouched = fixture(t, { paused: false, autoContinue: true }, false, true, { seedWake: false, config: { continuityWatchdogMs: 25 } })
  await settle(40)
  assert.equal(untouched.wakes.length, 0)
  // If DSH's own session auto-resume already restarted one worker, startup
  // reconciliation leaves it alone and only opens the missing one.
  const f2 = fixture(t, { paused: false, autoContinue: true, operating: { startedAt } }, false, true, { seedWake: false })
  f2.services.sessionController.state = async ({ sessionId }) => ({ running: sessionId === 'boss', active: sessionId === 'boss' })
  await settle(40)
  assert.deepEqual(f2.wakes.map(wake => wake.target.sessionId), ['role'])
})

test('every running turn has a durable recovery wake, even if its normal end handler never runs', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  f.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle()
  assert.equal(f.wakes.length, 1, 'starting a turn immediately persists a scheduler-owned recovery wake')
  assert.equal(f.wakes[0].target.sessionId, 'role')
  assert.equal(f.wakes[0].timing.after_seconds, 900)
  assert.match(f.wakes[0].prompt, /公司会话恢复检查/)
  assert.match(f.wakes[0].prompt, /company_ask\(humanAction:true/)
  assert.match(f.prompt('role'), /绝不要求用户回复“继续”/)
  const recoveryId = f.wakes[0].id
  // A normal turn end reuses this same DSH task, not a duplicate.
  await f.end('role')
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.equal(f.wakes[0].id, recoveryId)
  assert.doesNotMatch(f.wakes[0].prompt, /公司会话恢复检查/)
  assert.match(f.wakes[0].prompt, /公司自动续跑/)
  // A future automatic wake that already exists is the safety wake; don't add another.
  const future = new Date(Date.now() + 600_000).toISOString()
  const f2 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 }, false, false, {
    wakes: [{ id: 'future-auto', title: '[公司续跑] sample', prompt: 'existing', timing: { kind: 'after', after_seconds: 600 }, scheduledAt: future, target: { kind: 'session', sessionId: 'role' } }],
  })
  f2.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle()
  assert.equal(f2.wakes.length, 1)
  assert.equal(f2.wakes[0].id, 'future-auto')
  // A paused company is never armed, and turn-start does not wait for the model.
  const paused = fixture(t, { paused: true, wakeAfterSeconds: 900 })
  paused.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle()
  assert.equal(paused.wakes.length, 0)
})

test('turn end waits for in-flight recovery arming so no duplicate recovery check is left', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  const originalCreate = f.services.schedule.create
  let release
  const gate = new Promise(resolve => { release = resolve })
  f.services.schedule.create = async wake => { await gate; return originalCreate(wake) }
  f.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle(5)
  const ending = f.end('role')
  await settle(5)
  assert.equal(f.wakes.length, 0, 'both creates are still blocked behind the gate')
  release()
  await ending
  await settle(30)
  assert.equal(f.wakes.length, 1, 'exactly one auto wake remains')
  assert.match(f.wakes[0].prompt, /公司自动续跑/)
  assert.doesNotMatch(f.wakes[0].prompt, /公司会话恢复检查/)
  // The next turn start can still arm a fresh recovery wake.
  f.services.schedule.create = originalCreate
  f.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 2 } })
  await settle(20)
  assert.equal(f.wakes.length, 2)
  assert.ok(f.wakes.some(w => /公司会话恢复检查/.test(w.prompt)))
})

test('planWake keeps one scheduler-owned auto wake and removes duplicate auto wakes', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const auto = (id, minutes) => ({ id, title: '[公司续跑] sample', prompt: 'existing', timing: { kind: 'after', after_seconds: minutes * 60 }, scheduledAt: new Date(Date.now() + minutes * 60000).toISOString(), target: { kind: 'session', sessionId: 'role' } })
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 }, false, false, { wakes: [auto('dup-1', 10), auto('dup-2', 20), auto('dup-3', 30)] })
  await f.end('role')
  await settle(30)
  assert.equal(f.wakes.length, 1, 'duplicates are deleted, one task remains')
  assert.equal(f.wakes[0].id, 'dup-1')
  assert.match(f.wakes[0].prompt, /公司自动续跑/)
  assert.doesNotMatch(f.wakes[0].prompt, /公司会话恢复检查/)
  assert.equal(f.wakes[0].timing.after_seconds, 900)
})

test('turn end re-arms the current safety wake even when a delivered auto wake is listed first', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const old = { id: 'old-delivered', title: '[公司续跑] sample', prompt: 'old recovery prompt', timing: { kind: 'after', after_seconds: 900 }, scheduledAt: new Date(Date.now() - 60_000).toISOString(), lastDelivery: { deliveredAt: new Date(Date.now() - 30_000).toISOString() }, target: { kind: 'session', sessionId: 'role' } }
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 }, false, false, { wakes: [old] })
  f.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle()
  const safety = f.wakes.find(wake => wake.id !== 'old-delivered')
  assert.ok(safety, 'a fresh safety wake was created for this turn')
  await f.end('role')
  await settle(30)
  assert.equal(f.wakes.length, 1, 'the delivered duplicate is removed, the current safety wake is the only one left')
  assert.equal(f.wakes[0].id, safety.id)
  assert.match(f.wakes[0].prompt, /公司自动续跑/)
  assert.doesNotMatch(f.wakes[0].prompt, /公司会话恢复检查/)
})

test('turn end rearm waits for a concurrent arming pass instead of dropping its safety wake', async t => {
  const settle = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  f.emit({ id: 'role' }, { type: 'turn/start', data: { turn: 1 } })
  await settle(20)
  const safety = f.wakes.find(wake => /公司会话恢复检查/.test(wake.prompt || ''))
  assert.ok(safety, 'safety wake created on turn start')
  const originalList = f.services.schedule.list
  let release
  const gate = new Promise(resolve => { release = resolve })
  let blocked = 0
  f.services.schedule.list = async () => { blocked += 1; await gate; return originalList() }
  // company_resume arms every member with empty options, like the continuity watchdog:
  // that planWake returns without editing when a pending wake exists, but it holds the
  // per-session arming slot while its schedule.list is still in flight.
  await f.call('resume', {}, 'boss')
  await settle(10)
  assert.ok(blocked >= 1, 'a concurrent planWake is in flight holding the arming slot')
  await f.end('role')
  await settle(10)
  release()
  await settle(1500)
  const roleWakes = f.wakes.filter(wake => wake.target?.sessionId === 'role')
  assert.equal(roleWakes.length, 1, 'the current safety wake is the only wake for the session')
  assert.equal(roleWakes[0].id, safety.id)
  assert.match(roleWakes[0].prompt, /公司自动续跑/)
  assert.doesNotMatch(roleWakes[0].prompt, /公司会话恢复检查/)
  f.services.schedule.list = originalList
})

test('partner must deliver a checkpoint and real progress; idle loops trigger corrective wake and stall state', async t => {
  const settle = () => new Promise(resolve => setImmediate(resolve))
  const f = fixture(t, { paused: false, autoContinue: true, plan: { reviewEverySeconds: 1200 } })
  f.end('boss')
  await settle()
  let cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 1)
  assert.equal(cp.stalled, false)
  assert.equal(f.wakes[0].timing.after_seconds, 60)
  assert.match(f.wakes[0].prompt, /公司运行纠偏/)
  // Normal next check after an actual management action and a review checkpoint.
  f.wakes.length = 0
  await f.call('plan_update', { review: { revision: 0, result: '已向岗位下发下一项可验收工作', gap: '还没有交付结果', next: '核对回传并验收或改派' }, nextCheckSeconds: 120 }, 'boss')
  await f.call('note', { text: '已补齐站点岗下一项工作', category: 'draft', evidence: 'company.json#commission-next' }, 'boss')
  f.end('boss')
  await settle()
  cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 0)
  assert.equal(cp.nextAction, '核对回传并验收或改派')
  assert.ok(cp.lastCheckpointAt)
  assert.ok(f.wakes[0].timing.after_seconds >= 110 && f.wakes[0].timing.after_seconds <= 120)
  assert.doesNotMatch(f.wakes[0].prompt, /公司运行纠偏/)
  // The first status-only turn gets one short corrective probe. After the
  // company is already stalled it must return to the normal review cadence
  // instead of launching a high-frequency retry loop while a person is needed.
  for (let i = 1; i <= 2; i++) {
    f.wakes.length = 0
    f.end('boss')
    await settle()
    cp = (await f.state()).operating
    assert.equal(cp.idleTurns, i)
    assert.equal(f.wakes[0].timing.after_seconds, i === 1 ? 60 : 1200)
    assert.match(f.wakes[0].prompt, /公司运行纠偏/)
  }
  assert.equal(cp.stalled, true)
  f.wakes.length = 0
  f.end('boss')
  await settle()
  cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 3)
  assert.equal(f.wakes[0].timing.after_seconds, 1200, 'a persistent stall does not speed up into a noise loop')
  assert.match(cp.lastResult, /已向岗位/)
  // A later real action clears the stall and does not leave the company paused.
  f.wakes.length = 0
  await f.call('plan_update', { review: { revision: 0, result: '已验收一个阶段交付', gap: '还差首单闭环', next: '继续推进收款验证' } }, 'boss')
  await f.call('note', { text: '已验收阶段交付并转为下一任务', category: 'test', evidence: 'company.json#cm-next-result' }, 'boss')
  f.end('boss')
  await settle()
  const final = await f.state()
  assert.equal(final.paused, false)
  assert.equal(final.operating.idleTurns, 0)
  assert.equal(final.operating.stalled, false)
  assert.equal(final.operating.nextAction, '继续推进收款验证')
})

test('partner review-only checkpoints while waiting get one probe, then normal review cadence', async t => {
  const settle = () => new Promise(resolve => setImmediate(resolve))
  const f = fixture(t, { paused: false, autoContinue: true, plan: { reviewEverySeconds: 1200 } })
  const review = { revision: 0, result: '等待外部回执，无新证据', gap: '外部审核未回复', next: '按等待核对点复核，不重复外发' }
  await f.call('plan_update', { review, nextCheckSeconds: 1200 }, 'boss')
  f.end('boss')
  await settle()
  let cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 1)
  assert.equal(cp.stalled, false)
  assert.equal(f.wakes[0].timing.after_seconds, 60)
  assert.match(f.wakes[0].prompt, /公司运行纠偏/)

  for (let i = 2; i <= 4; i++) {
    f.wakes.length = 0
    await f.call('plan_update', { review, nextCheckSeconds: 1200 }, 'boss')
    f.end('boss')
    await settle()
    cp = (await f.state()).operating
    assert.equal(cp.idleTurns, i)
    assert.equal(cp.stalled, true)
    assert.equal(f.wakes[0].timing.after_seconds, 1200, 'stalled review-only turns keep the normal review cadence')
    assert.doesNotMatch(f.wakes[0].prompt, /公司运行纠偏/, 'submitted review checkpoints are not repeatedly labelled as correction')
    assert.match(f.wakes[0].prompt, /公司合伙人计划复盘/)
  }
})

test('missing review checkpoint still triggers corrective prompt even after stalled review-only turns', async t => {
  const settle = () => new Promise(resolve => setImmediate(resolve))
  const f = fixture(t, { paused: false, autoContinue: true, plan: { reviewEverySeconds: 1200 } })
  const review = { revision: 0, result: '等待外部回执，无新证据', gap: '外部审核未回复', next: '按等待核对点复核' }
  await f.call('plan_update', { review }, 'boss')
  f.end('boss')
  await settle()
  f.wakes.length = 0
  await f.call('plan_update', { review }, 'boss')
  f.end('boss')
  await settle()
  let cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 2)
  assert.equal(cp.stalled, true)
  assert.equal(f.wakes[0].timing.after_seconds, 1200)
  assert.doesNotMatch(f.wakes[0].prompt, /公司运行纠偏/)

  // Ending a stalled turn without the required review checkpoint is still corrected.
  f.wakes.length = 0
  f.end('boss')
  await settle()
  cp = (await f.state()).operating
  assert.equal(cp.idleTurns, 3)
  assert.equal(f.wakes[0].timing.after_seconds, 1200)
  assert.match(f.wakes[0].prompt, /公司运行纠偏/)
})

test('unrelated schedules do not block work, concurrent hooks coalesce, waiting backs off', async t => {
  const f = fixture(t, { commissions: [{ title: 'test', status: 'blocked', owner: 'pos-a' }] })
  f.wakes.push({ title: '个人提醒', target: { kind: 'session', sessionId: 'role' } })
  f.end('role'); f.end('role'); f.end('boss', 'blocked')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.wakes.length, 3)
  assert.equal(f.wakes[1].timing.after_seconds, 3600)
  assert.match(f.wakes[1].prompt, /独立任务/)
  f.end('role')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(f.wakes.length, 3)
})

test('one blocked commission or pending decision does not stop independent work in the same role', async t => {
  const f = fixture(t, {
    commissions: [
      { id: 'cm-wait', owner: 'pos-a', title: '等待授权步骤', status: 'blocked', next: '等待本人操作后继续此项' },
      { id: 'cm-free', owner: 'pos-a', title: '独立公开资料核对', status: 'active', next: '从公开资料取证' },
    ],
    asks: [{ id: 'ask-one', status: 'open', category: 'critical', ownerSessionId: 'role', ownerRoleId: 'pos-a', question: '需要本人授权' }],
  })
  const guidance = await f.call('update_commission', { id: 'cm-wait', status: 'blocked', progress: '此步骤需本人授权', next: '改做独立资料核对' }, 'role')
  assert.match(guidance, /只停这项真实依赖.*独立/)
  assert.equal((await f.state()).commissions.find(item => item.id === 'cm-free').status, 'active')
  f.end('role')
  await new Promise(resolve => setImmediate(resolve))
  const roleWake = f.wakes.find(item => item.target.sessionId === 'role')
  assert.equal(roleWake?.timing.after_seconds, 900, 'independent active work keeps the normal role cadence while an ask is open')
  assert.match(roleWake?.prompt || '', /最小可逆尝试/)
})

test('abnormal turn ends re-arm the wake chain with a recovery prompt', async t => {
  const f = fixture(t, { wakeAfterSeconds: 600 })
  const settle = () => new Promise(resolve => setImmediate(resolve))

  await f.emit({ id: 'role' }, { type: 'turn/end', data: { reason: { kind: 'aborted', reason: { kind: 'disposed' } } } })
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.deepEqual(f.wakes[0].target, { kind: 'session', sessionId: 'role' })
  assert.equal(f.wakes[0].timing.after_seconds, 600)
  assert.match(f.wakes[0].title, /异常结束后续跑/)
  assert.match(f.wakes[0].prompt, /aborted/)
  assert.match(f.wakes[0].prompt, /从断点继续/)

  // A pending wake already exists; another abnormal end must not stack a duplicate.
  await f.emit({ id: 'role' }, { type: 'turn/end', data: { reason: { kind: 'aborted' } } })
  await settle()
  assert.equal(f.wakes.length, 1)

  f.wakes.length = 0
  await f.emit({ id: 'role' }, { type: 'turn/end', data: { reason: { kind: 'error', error: { code: 'TRANSPORT', message: 'write EPIPE' } } } })
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.match(f.wakes[0].prompt, /TRANSPORT/)
  assert.ok((await f.state()).history.some(entry => /异常结束/.test(entry.text || '')))

  f.wakes.length = 0
  await f.emit({ id: 'role' }, { type: 'turn/end', data: { reason: { kind: 'error', error: { code: 'QUOTA', message: 'insufficient balance' } } } })
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.match(f.wakes[0].title, /配额恢复重试/)
  assert.equal(f.wakes[0].timing.after_seconds, 60)
  assert.match(f.wakes[0].prompt, /没有终止或删除/)
  let quotaState = (await f.state()).operating.quotaRetries
  assert.equal(quotaState.role.attempts, 1)
  assert.ok(quotaState.role.nextRetryAt)
  // A second failed probe backs off, but remains a recoverable pending task.
  f.wakes.length = 0
  await f.emit({ id: 'role' }, { type: 'turn/end', data: { reason: { kind: 'error', error: { code: 'QUOTA', message: 'Insufficient Balance' } } } })
  await settle()
  assert.equal(f.wakes[0].timing.after_seconds, 120)
  assert.equal((await f.state()).operating.quotaRetries.role.attempts, 2)
  // A successful continuation clears the quota wait marker; it is not a pause.
  f.wakes.length = 0
  f.end('role')
  await settle()
  assert.equal((await f.state()).operating.quotaRetries.role, undefined)
  assert.equal((await f.state()).paused, false)
})

test('legacy thirty-minute quota waits are shortened after upgrade and can resume without a manual kick', async t => {
  const settle = ms => new Promise(resolve => setTimeout(resolve, ms))
  const startedAt = new Date().toISOString()
  const legacy = {
    id: 'legacy-quota', title: '[公司续跑] sample · 配额恢复重试', prompt: 'old wait',
    target: { kind: 'session', sessionId: 'role' }, timing: { kind: 'after', after_seconds: 1800 },
    scheduledAt: new Date(Date.now() + 30 * 60_000).toISOString(),
  }
  const f = fixture(t, { paused: false, autoContinue: true, operating: { startedAt } }, false, true, {
    wakes: [legacy],
  })
  await settle(30)
  assert.equal(f.wakes.length, 2, 'legacy quota retry stays the role wake; partner gets its normal auto wake')
  const retry = f.wakes.find(wake => wake.id === 'legacy-quota')
  assert.equal(retry.timing.after_seconds, 60, 'the already-queued thirty-minute retry is pulled forward')
  assert.match(retry.prompt, /没有终止或删除/)
  const saved = await f.state()
  assert.equal(saved.paused, false)
  assert.equal(saved.operating.quotaRetries.role.attempts, 1)
  assert.ok(saved.history.some(entry => /旧版30分钟的额度等待/.test(entry.text || '')))
})

test('quiet hours and pause do not grant permission or schedule tasks', async t => {
  const f = fixture(t, { paused: true })
  assert.deepEqual([8,9,18,19,23].map(hour => reviewTime(new Date(2025,0,1,hour))), [false,true,true,false,false])
  f.end('role'); f.end('boss')
  await assert.rejects(f.call('alarm'))
  await assert.rejects(f.call('resume'))
  assert.deepEqual(f.events, [])
})

test('document index joins exact IDs only; body requires owner and fresh document version', async t => {
  const f = fixture(t, { commissions: [{ id: 'cm-1', title: '取样', owner: 'pos-a', status: 'active' }] })
  const file = path.resolve(f.file, '../../UNIFIED-CONTEXT.md')
  fs.writeFileSync(file, '# Brief\ncm-10\n## Test (pos-a)\n`cm-1` local sample\n```\n# example\n```\n### Other\nend')
  const { context } = (await f.api()).data.companies[0]
  assert.equal(context.sections.length, 3)
  assert.deepEqual(context.sections[0].jobs, [])
  assert.deepEqual(context.sections[1], { title: 'Test (pos-a)', line: 3, jobs: ['cm-1'], roles: ['pos-a'] })
  assert.doesNotMatch(JSON.stringify(context), /local sample/)
  const body = { action: 'view_context', at: context.at, line: 3 }
  assert.equal((await f.api(body, 'guest')).status, 403)
  assert.equal((await f.api({ ...body, at: 'stale' })).status, 409)
  const result = await f.api(body)
  assert.match(result.data.section.body, /local sample/)
  assert.doesNotMatch(result.data.section.body, /Other/)
  const memoryIndex = await f.call('context')
  assert.doesNotMatch(memoryIndex, /local sample/, 'default context no longer dumps every section body')
  assert.match(memoryIndex, /L3 Test \(pos-a\)/)
  const selected = await f.call('context', { section: 'Test' })
  assert.match(selected, /local sample/)
  assert.doesNotMatch(selected, /Other/)
  assert.equal(fs.readFileSync(f.file, 'utf8'), f.original)
  assert.deepEqual(f.events, [])
})

test('memory view keeps current facts separate from stale history, old permissions and unrelated external messages', async t => {
  const f = fixture(t, {
    initialRequest: '当前目标',
    commissions: [
      { id: 'cm-live', owner: 'pos-a', title: 'CURRENT_TASK_TITLE', status: 'active', detail: 'CURRENT_DETAIL', progress: 'CURRENT_PROGRESS', next: 'CURRENT_NEXT', evidence: 'CURRENT_EVIDENCE' },
      { id: 'cm-done', owner: 'pos-a', title: 'OLD_DONE_TITLE', status: 'done', detail: 'OLD_DONE_DETAIL', progress: 'OLD_DONE_PROGRESS', evidence: 'OLD_DONE_EVIDENCE' },
    ],
    asks: [
      { id: 'ask-old', status: 'answered', category: 'critical', ownerRoleId: 'pos-a', question: 'OLD_QUESTION_SENTINEL', answer: 'OLD_AUTHORIZATION_SENTINEL', scope: '旧批次' },
      { id: 'ask-open', status: 'open', category: 'critical', ownerRoleId: 'pos-a', question: 'OPEN_DECISION_SENTINEL', scope: '当前批次' },
    ],
    decisions: [{ id: 'd1', owner: 'pos-a', reason: 'OLD_DECISION_SENTINEL', evidence: 'old' }],
  })
  const dir = path.dirname(path.dirname(f.file))
  const doc = `# 参考统一上下文\n## Relevant background\nLOCAL_MEMORY_SENTINEL ${'背景记录 '.repeat(10000)}\n## Other role\nOTHER_ROLE_SENTINEL`
  fs.writeFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), doc)
  fs.mkdirSync(path.join(dir, '.state'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.state', 'im-group-messages.json'), JSON.stringify({ version: 1, messages: [
    { id: 'm1', chatId: 'oc_test', text: 'OWN_ROLE_MESSAGE_SENTINEL', time: Date.now(), senderName: '同事', senderBot: false, roleId: 'pos-a', addressed: true },
    { id: 'm2', chatId: 'oc_test', text: 'OTHER_ROLE_MESSAGE_SENTINEL', time: Date.now(), senderName: '同事', senderBot: false, roleId: 'partner', addressed: false },
  ] }))
  const memory = await f.call('context', {}, 'role')
  for (const current of ['CURRENT_TASK_TITLE', 'CURRENT_DETAIL', 'CURRENT_PROGRESS', 'CURRENT_NEXT', 'CURRENT_EVIDENCE', 'OPEN_DECISION_SENTINEL']) assert.ok(memory.includes(current), current)
  for (const stale of ['OLD_DONE_TITLE', 'OLD_DONE_DETAIL', 'OLD_DONE_PROGRESS', 'OLD_DONE_EVIDENCE', 'OLD_QUESTION_SENTINEL', 'OLD_AUTHORIZATION_SENTINEL', 'OLD_DECISION_SENTINEL']) assert.ok(!memory.includes(stale), `default memory must not inject ${stale}`)
  assert.ok(!memory.includes('背景记录 背景记录 背景记录 背景记录'), 'full long document is not dumped by default')
  assert.ok(!memory.includes('LOCAL_MEMORY_SENTINEL'), 'section body requires an explicit section lookup')
  assert.ok(memory.includes('Relevant background') && memory.includes('Other role'), 'knowledge index remains discoverable')
  assert.ok(memory.includes('OWN_ROLE_MESSAGE_SENTINEL'))
  assert.ok(!memory.includes('OTHER_ROLE_MESSAGE_SENTINEL'), 'a specialist does not ingest another role’s group messages')
  assert.match(memory, /记忆分层/)
  assert.ok(memory.length < doc.length / 3, 'default memory stays much smaller than the full reference file')
  const selected = await f.call('context', { section: 'Relevant background' }, 'role')
  assert.ok(selected.includes('LOCAL_MEMORY_SENTINEL'))
  assert.ok(!selected.includes('OTHER_ROLE_SENTINEL'))
  const recalled = await f.call('context', { query: 'OLD_DONE_EVIDENCE' }, 'role')
  assert.ok(recalled.includes('OLD_DONE_EVIDENCE'))
  assert.ok(recalled.includes('历史/工作项'))
  const rememberedAnswer = await f.call('context', { query: 'OLD_AUTHORIZATION_SENTINEL' }, 'role')
  assert.ok(rememberedAnswer.includes('旧批次'))
  assert.ok(rememberedAnswer.includes('历史证据'))
  const partnerMemory = await f.call('context', {}, 'boss')
  assert.ok(partnerMemory.includes('OTHER_ROLE_MESSAGE_SENTINEL'), 'the partner keeps shared company-wide group context')
})

test('live inputs cross role boundaries, invalid links and false completion do not persist', async t => {
  const f = fixture(t)
  await f.call('add_commission', { title: '输入' }, 'boss')
  const [a] = (await f.state()).commissions
  await f.call('add_commission', { title: '复核', dependsOn: [a.id,a.id], source: '取样说明' })
  const [,b] = (await f.state()).commissions
  assert.equal(b.owner, 'pos-a')
  assert.deepEqual(b.dependsOn, [a.id])
  await assert.rejects(f.call('update_commission', { id: a.id, status: 'done', evidence: 'x' }))
  await assert.rejects(f.call('update_commission', { id: a.id, dependsOn: [b.id] }, 'boss'), /循环/)
  await assert.rejects(f.call('update_commission', { id: b.id, dependsOn: ['unknown'] }))
  await f.call('update_commission', { id: a.id, progress: '已取样', evidence: '样本 A' }, 'boss')
  await assert.rejects(f.call('update_commission', { id: a.id, status: 'done' }, 'boss'))
  assert.match(f.prompt('role'), /已取样/)
  assert.match(await f.call('context'), /取样说明[\s\S]*前置.*样本 A/)
  await f.call('note', { category: 'test', commissionId: b.id, text: '复核样本', evidence: '实测 12' })
  await f.call('ask', { question: '确认？', commissionId: b.id, scope: '取样版本' })
  await assert.rejects(f.call('ask', { question: '确认？', commissionId: 'foreign' }))
  const saved = await f.state()
  assert.equal(saved.decisions[0].commissionId, b.id)
  assert.equal(saved.asks[0].commissionId, b.id)
  assert.equal(saved.commissions[0].dependsOn, undefined)
  assert.deepEqual(saved.commissions[1].dependsOn, [a.id])
  assert.deepEqual(f.events, [])
})

test('a single panel choice queues one scoped follow-up without requiring or running any wake', async t => {
  const f = fixture(t)
  await f.call('ask', { question: '保密问题？', options: '选项一|选项二', scope: '测试批次' })
  const [ask] = (await f.state()).asks
  assert.equal(ask.ownerRoleId, 'pos-a')
  const body = { action: 'answer_ask', askId: ask.id, answer: '选项二', option: true }
  const replies = await Promise.all([f.api(body), f.api(body)])
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 409])
  assert.equal(replies.find(r => r.status === 200).data.delivery, 'sent')
  assert.equal(f.prompts.length, 1)
  const [{ request, signal }] = f.prompts
  assert.ok(signal instanceof AbortSignal)
  assert.equal(request.sessionId, 'role')
  assert.equal(request.mode, 'queue')
  assert.equal(request.requestId, `company-answer-${ask.id}`)
  assert.equal(request.content[0].type, 'text')
  assert.ok(request.content[0].text.includes(`company_answer({"id":"${ask.id}"})`))
  assert.match(request.content[0].text, /本批次一次/)
  assert.doesNotMatch(request.content[0].text, /保密问题|选项二|测试批次/)
  assert.deepEqual(f.events, [])
  assert.equal((await f.state()).asks[0].answer, '选项二')
})

test('an existing custom wake is not replayed, replaced or consumed by a partner answer', async t => {
  const f = fixture(t)
  f.wakes.push({ id: 'custom', title: '[公司] 唤醒：其他工作', target: { kind: 'session', sessionId: 'boss' } })
  await f.call('ask', { question: '本轮复核？' }, 'boss')
  const [ask] = (await f.state()).asks
  const result = await f.api({ action: 'answer_ask', askId: ask.id, answer: '暂缓' })
  assert.equal(result.data.delivery, 'sent')
  assert.equal(f.prompts[0].request.sessionId, 'boss')
  assert.deepEqual(f.events, [])
})

test('paused companies and detached, shifted or ambiguous owners cannot wake a substitute', async t => {
  const ask = { id: 'ask-1', ownerSessionId: 'role', status: 'open' }
  for (const [extra, expected] of [
    [{ paused: true }, 'paused'], [{ autoContinue: false }, 'paused'],
    [{ positions: [{ id: 'pos-a', sessionId: 'replacement' }] }, 'unbound'],
    [{ asks: [{ ...ask, ownerSessionId: null }] }, 'unbound'],
    [{ asks: [{ ...ask, ownerRoleId: 'pos-old' }] }, 'unbound'],
    [{ partner: { sessionId: 'role' } }, 'unbound'],
  ]) {
    const f = fixture(t, { asks: [ask], ...extra })
    const result = await f.api({ action: 'answer_ask', askId: ask.id, answer: '暂缓' })
    assert.equal(result.data.delivery, expected)
    assert.equal((await f.state()).asks[0].answer, '暂缓')
    assert.deepEqual(f.events, [])
    assert.deepEqual(f.prompts, [])
  }
})

test('without a controller a legacy ask gets one prompt-specific one-second wake', async t => {
  const f = fixture(t, { asks: [{ id: 'ask-1', ownerSessionId: 'role', status: 'open' }] })
  delete f.services.sessionController
  const body = { action: 'answer_ask', askId: 'ask-1', answer: '暂缓' }
  assert.equal((await f.api(body)).data.delivery, 'scheduled')
  assert.equal((await f.api(body)).status, 409)
  assert.deepEqual(f.events, ['create'])
  assert.deepEqual(f.wakes[0].target, { kind: 'session', sessionId: 'role' })
  assert.deepEqual(f.wakes[0].timing, { kind: 'after', after_seconds: 1 })
  assert.match(f.wakes[0].prompt, /company_answer.*ask-1/)
})

test('a delivery failure never undoes a saved answer or risks duplicate submission', async t => {
  const f = fixture(t)
  await f.call('ask', { question: '本次行动？' })
  const [ask] = (await f.state()).asks
  f.services.sessionController.prompt = async () => {
    f.events.push(JSON.parse(fs.readFileSync(f.file, 'utf8')).asks[0].status)
    throw new Error('receipt lost')
  }
  const body = { action: 'answer_ask', askId: ask.id, answer: '暂缓' }
  const result = await f.api(body)
  assert.equal(result.status, 200)
  assert.equal(result.data.delivery, 'failed')
  assert.equal(result.data.ok, true)
  assert.equal((await f.api(body)).status, 409)
  assert.equal((await f.state()).asks[0].answer, body.answer)
  assert.deepEqual(f.events, ['answered'])
})

test('partner reviews acknowledge only the current feedback, never grant approval',async t=>{
  const f=fixture(t,{paused:true}), body={action:'partner_feedback',revision:0,message:'优先验收'}
  assert.equal((await f.api(body,'guest')).status,403)
  const pausedReply=await f.api(body)
  assert.equal(pausedReply.status,200)
  assert.equal(pausedReply.data.delivery,'paused')
  assert.equal(f.prompts.length,0)
  assert.equal((await f.api(body)).status,409)
  assert.equal(f.wakes.length,0)
  assert.match(await f.call('status',{},'boss'),/优先验收/)
  const review={revision:1,result:'已核验',gap:'缺材料',next:'补齐'}
  await assert.rejects(f.call('plan_update',{review}),/合伙人/)
  await assert.rejects(f.call('plan_update',{review:{...review,revision:0}},'boss'),/反馈/)
  await f.call('plan_update',{review},'boss')
  const c=await f.state();assert.equal(c.partnerReview.revision,1);assert.equal(c.reviewLog.length,1);assert.equal(c.asks.length,0)
})
test('assignment and completion wake the respective owner once; reject reversed schedule',async t=>{
  const f=fixture(t,{paused:false,autoContinue:true})
  await f.call('add_commission',{title:'验收',owner:'pos-a',startAt:'2030-01-01T09:00:00Z',dueAt:'2030-01-02T09:00:00Z'},'boss')
  const [j]=(await f.state()).commissions
  assert.match(j.dueAt,/2030-01-02/)
  await assert.rejects(f.call('update_commission',{id:j.id,dueAt:'2029-12-31T09:00:00Z'}),/截止/)
  await assert.rejects(f.call('add_commission',{title:'自然日排期',owner:'pos-a',dueAt:'2030-01-05'}),/须包含时分/)
  await assert.rejects(f.call('update_commission',{id:j.id,dueAt:'2030-01-05'}),/须包含时分/)
  await f.call('update_commission',{id:j.id,reportState:'ready',evidence:'sample'})
  await f.api({action:'partner_feedback',revision:0,message:'复核'})
  assert.deepEqual(f.wakes.map(w=>w.target.sessionId),['role','boss'])
})

test('an assignment pulls an existing periodic auto-wake forward instead of waiting for it', async t => {
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  const settle = () => new Promise(resolve => setImmediate(resolve))
  // A member that just finished a turn always has a periodic wake armed.
  f.end('role')
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.equal(f.wakes[0].timing.after_seconds, 900)
  const pendingId = f.wakes[0].id
  // The partner now assigns a new commission: it should reach the owner within 60s.
  await f.call('add_commission', { title: '新委托', owner: 'pos-a' }, 'boss')
  await settle()
  assert.equal(f.wakes.length, 1, 'still exactly one pending wake for the role')
  assert.equal(f.wakes[0].id, pendingId, 'same wake is rescheduled, not duplicated')
  assert.deepEqual(f.wakes[0].timing, { kind: 'after', after_seconds: 60 })
  assert.match(f.wakes[0].prompt, /距离上次已过 1 分钟/)
  assert.match(f.wakes[0].prompt, /【并行工作指令】/)

  // A periodic wake that is already due sooner than the request stays untouched.
  const f2 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  f2.wakes.push({ id: 'due-soon', title: '[公司续跑] sample', prompt: 'soon', timing: { kind: 'after', after_seconds: 30 }, scheduledAt: new Date(Date.now() + 20_000).toISOString(), target: { kind: 'session', sessionId: 'role' } })
  await f2.call('add_commission', { title: '新委托', owner: 'pos-a' }, 'boss')
  await settle()
  assert.equal(f2.wakes.length, 1)
  assert.equal(f2.wakes[0].id, 'due-soon')
  assert.equal(f2.wakes[0].timing.after_seconds, 30)

  // Completion by a position also pulls the partner's pending review wake forward.
  const f3 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  f3.end('boss')
  await settle()
  assert.equal(f3.wakes.length, 1)
  assert.equal(f3.wakes[0].timing.after_seconds, 60, 'a partner turn without an action/checkpoint gets a short corrective wake instead of silently idling')
  assert.match(f3.wakes[0].prompt, /公司运行纠偏/)
  await f3.call('add_commission', { title: '验收', owner: 'pos-a' }, 'boss')
  const [commission] = (await f3.state()).commissions
  await f3.call('update_commission', { id: commission.id, reportState: 'ready', evidence: 'sample' })
  await settle()
  assert.equal(f3.wakes.filter(w => w.target.sessionId === 'boss').length, 1)
  assert.deepEqual(f3.wakes.find(w => w.target.sessionId === 'boss').timing, { kind: 'after', after_seconds: 60 })

  // Ask reminders are a different kind of wake and must stay untouched.
  const f4 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900 })
  f4.wakes.push({ id: 'answer-reminder', title: '[公司续跑] 核对拍板 ask-1', prompt: 'reminder', timing: { kind: 'after', after_seconds: 120 }, scheduledAt: new Date(Date.now() + 120_000).toISOString(), target: { kind: 'session', sessionId: 'role' } })
  await f4.call('add_commission', { title: '新委托', owner: 'pos-a' }, 'boss')
  await settle()
  assert.equal(f4.wakes.length, 1)
  assert.equal(f4.wakes[0].id, 'answer-reminder')
  assert.equal(f4.wakes[0].timing.after_seconds, 120)
})

test('efficiency backs off when it has no own active commission even while other roles work', async t => {
  const settle = () => new Promise(resolve => setImmediate(resolve))
  const eff = { name: '效率部合伙人', sessionId: 'efficiency-role' }
  // Other roles keep working, but efficiency owns nothing active: hourly backoff.
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [{ id: 'other-active', title: '其他岗位在办', owner: 'pos-a', status: 'active' }] })
  f.end('efficiency-role')
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.equal(f.wakes[0].timing.after_seconds, 3600)
  assert.match(f.wakes[0].prompt, /效率部基建复盘/)
  // A fresh assignment addressed to efficiency pulls the pending backoff wake forward to 60s.
  const pendingId = f.wakes[0].id
  await f.call('add_commission', { title: '效率部新任务', owner: 'efficiency' }, 'boss')
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.equal(f.wakes[0].id, pendingId)
  assert.deepEqual(f.wakes[0].timing, { kind: 'after', after_seconds: 60 })
  // With an active commission of its own, efficiency keeps the normal cadence even while others work.
  const f2 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [{ id: 'other-active', title: '其他岗位在办', owner: 'pos-a', status: 'active' }, { id: 'own-active', title: '效率改进', owner: 'efficiency', status: 'active' }] })
  f2.end('efficiency-role')
  await settle()
  assert.equal(f2.wakes.length, 1)
  assert.equal(f2.wakes[0].timing.after_seconds, 900)
})

test('efficiency auto-wake backs off while the whole company waits on the owner; partner keeps acting', async t => {
  const settle = () => new Promise(resolve => setImmediate(resolve))
  const eff = { name: '效率部合伙人', sessionId: 'efficiency-role' }
  const blocked = { id: 'waiting-job', title: '等待授权', owner: 'pos-a', status: 'blocked' }
  const openAsk = { id: 'ask-wait', question: '请确认？', status: 'open', createdAt: new Date().toISOString() }

  // No active commission and an open ask: efficiency backs off to 3600s.
  const f = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [blocked], asks: [openAsk] })
  f.end('efficiency-role')
  await settle()
  assert.equal(f.wakes.length, 1)
  assert.equal(f.wakes[0].timing.after_seconds, 3600)
  assert.match(f.wakes[0].prompt, /效率部基建复盘/)

  // Same idle state signalled by a blocked commission only.
  const f2 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [blocked] })
  f2.end('efficiency-role')
  await settle()
  assert.equal(f2.wakes[0].timing.after_seconds, 3600)

  // An active commission keeps the normal efficiency cadence.
  const f3 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [{ id: 'active-job', title: '改进', owner: 'efficiency', status: 'active' }] })
  f3.end('efficiency-role')
  await settle()
  assert.equal(f3.wakes[0].timing.after_seconds, 900)

  // A partner turn with no action/checkpoint gets a short corrective wake.
  const f4 = fixture(t, { paused: false, autoContinue: true, wakeAfterSeconds: 900, efficiencyPartner: eff, commissions: [blocked], asks: [openAsk] })
  f4.end('boss')
  await settle()
  assert.equal(f4.wakes[0].timing.after_seconds, 60)
  assert.match(f4.wakes[0].prompt, /公司运行纠偏/)
  // Once the partner records a concrete action and next check, the normal plan cadence resumes.
  f4.wakes.length = 0
  await f4.call('plan_update', { review: { revision: 0, result: '已向站点岗补齐独立验证步骤', gap: '仍待本人授权', next: '继续推进不依赖授权的验收' }, nextCheckSeconds: 600 }, 'boss')
  await f4.call('note', { text: '已补齐站点岗独立验证步骤', category: 'draft', evidence: 'company.json#cm-next' }, 'boss')
  f4.end('boss')
  await settle()
  assert.equal(f4.wakes[0].timing.after_seconds, 600)
  assert.doesNotMatch(f4.wakes[0].prompt, /公司运行纠偏/)
})

test('plans default to short horizons and preserve 3-hour checkpoints', async t => {
  const f = fixture(t, { paused: true })
  const initial = (await f.state()).plan
  assert.equal(Date.parse(initial.endAt) - Date.parse(initial.startAt), 3 * 86400000)
  const start = Date.parse(initial.startAt)
  const due3h = new Date(start + 3 * 3600000).toISOString()
  const end6h = new Date(start + 6 * 3600000).toISOString()
  await assert.rejects(f.call('plan_update', { startAt: '2026-12-16', endAt: end6h }, 'boss'), /须包含时分/)
  await assert.rejects(f.call('plan_update', { milestones: [{ id: 'bad', title: '自然日节点', dueAt: '2026-12-17' }] }, 'boss'), /须包含时分/)
  await f.call('plan_update', {
    startAt: new Date(start).toISOString(), endAt: end6h,
    milestones: [{ id: 'h3', title: '3小时检查点', owner: 'partner', dueAt: due3h, status: 'active', note: '核对证据、卡点、下一步' }],
  }, 'boss')
  const saved = (await f.state()).plan
  assert.equal(saved.milestones[0].dueAt, due3h)
  assert.equal(saved.endAt, end6h)
  const status = await f.call('status', {}, 'boss')
  assert.match(status, /3 小时就可以是/)
  assert.match(status, /到期先核对证据/)
})

test('new company template schedules the first partner review after 3 hours', t => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-seed-')))
  t.after(() => {
    assert.equal(path.dirname(dir), fs.realpathSync(os.tmpdir()))
    fs.rmSync(dir, { recursive: true })
  })
  const createdAt = new Date().toISOString()
  const company = { createdAt, dir, positions: [], commissions: [] }
  const add = (c, title, owner, detail) => {
    const job = { id: `sample-${c.commissions.length}`, title, owner, detail, status: 'active', createdAt }
    c.commissions.push(job)
    return job
  }
  seed(company, '核实小时级计划节奏', add)
  assert.equal(company.efficiencyPartner.name, '效率部合伙人')
  assert.equal(company.efficiencyPartner.sessionId, null)
  assert.ok(company.commissions.some(job => job.owner === 'efficiency'), 'template includes the efficiency partner task')
  assert.ok(company.commissions.some(job => job.owner === 'partner'), 'business partner keeps the business goal')
  const start = Date.parse(company.createdAt)
  const firstReview = company.plan.milestones.find(m => m.id === 'ms-first-review')
  assert.equal(Date.parse(firstReview.dueAt) - start, 3 * 3600000)
  assert.equal(Date.parse(company.plan.endAt) - Date.parse(company.plan.startAt), 3 * 86400000)
  assert.match(fs.readFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), 'utf8'), /3小时就是一个有效时间点/)
  assert.match(fs.readFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), 'utf8'), /第一性原则[\s\S]*奥卡姆剃刀[\s\S]*独立完成、交付、验收并结算/)
  assert.match(fs.readFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), 'utf8'), /## 飞书接入（由 DSH 插件提供）[\s\S]*插件 → 飞书[\s\S]*插件 → 机器人[\s\S]*本插件只管理公司实时桥/)
})

test('efficiency partner knows the official plugin repository and gets durable maintenance access only after owner confirmation', async t => {
  const repo = 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company'
  const f = fixture(t, { paused: false, autoContinue: true, efficiencyPartner: { name: '效率部合伙人', sessionId: 'efficiency-role' } })
  assert.ok((await f.call('status', {}, 'efficiency-role')).includes(repo), 'status tells the partner the repository')
  let prompt = f.prompt('efficiency-role')
  assert.ok(prompt.includes(repo), 'default system prompt always contains the repository')
  assert.match(prompt, /尚未获得插件代码维护授权/)
  assert.match(prompt, /现在只做诊断和可执行建议/)
  const { registry } = teamHost(f)
  const dir = path.dirname(path.dirname(f.file))
  const ws = await registry.create(dir, 'sample'); ws.sessionIds.push('efficiency-role')
  assert.equal((await f.api({ action: 'efficiency_access' })).status, 400, 'owner confirmation is mandatory')
  const unsupported = await f.api({ action: 'efficiency_access', confirmed: true })
  assert.equal(unsupported.status, 400)
  assert.match(unsupported.data.error, /不支持持久会话授权/)
  assert.equal((await f.state()).efficiencyPartner.maintenanceAccess, undefined, 'failed grant is never recorded as permission')
  assert.equal(f.prompts.length, 0)
  f.services.permissionPresets = { setPreset: () => { throw new Error('denied') } }
  const denied = await f.api({ action: 'efficiency_access', confirmed: true })
  assert.equal(denied.status, 400)
  assert.match(denied.data.error, /denied/)
  assert.equal((await f.state()).efficiencyPartner.maintenanceAccess, undefined, 'a rejected preset write is never recorded')
  assert.equal(f.prompts.length, 0)
  const calls = []
  f.services.permissionPresets = { setPreset: request => { calls.push(request); return { currentValue: request.preset } } }
  const granted = await f.api({ action: 'efficiency_access', confirmed: true })
  assert.equal(granted.status, 200, JSON.stringify(granted.data))
  assert.equal(granted.data.granted, true)
  assert.deepEqual(calls, [{ sessionId: 'efficiency-role', preset: 'danger-full-access' }])
  const saved = await f.state()
  const access = saved.efficiencyPartner.maintenanceAccess
  assert.equal(access.sessionId, 'efficiency-role')
  assert.equal(access.repository, repo)
  assert.equal(access.preset, 'danger-full-access')
  assert.equal(access.grantedBy, 'owner')
  assert.deepEqual(access.scopes, ['repository:read', 'repository:write', 'git:commit', 'git:push', 'release:update'])
  assert.equal(f.prompts.length, 1)
  assert.equal(f.prompts[0].request.sessionId, 'efficiency-role')
  assert.match(f.prompts[0].request.content[0].text, /插件维护授权/)
  assert.ok(f.prompts[0].request.content[0].text.includes(repo))
  prompt = f.prompt('efficiency-role')
  assert.ok(prompt.includes(repo))
  assert.match(prompt, /老板已在本会话一次性确认并授予/)
  assert.match(prompt, /git push/)
  assert.match(prompt, /不需要再向老板问 GitHub 地址/)
  assert.match(prompt, /不要把公司台账、客户资料、凭据、私人数据或密钥写进插件/)
  assert.doesNotMatch(prompt, /尚未获得插件代码维护授权/)
  assert.match(await f.call('status', {}, 'efficiency-role'), /已授予/)
  const grants = saved.history.filter(item => /插件维护权限/.test(item.text)).length
  assert.equal(grants, 1)
  const again = await f.api({ action: 'efficiency_access', confirmed: true })
  assert.equal(again.status, 200)
  assert.equal(again.data.granted, true)
  assert.equal(f.prompts.length, 1, 'reapplying the same owner grant does not resend the notice')
  assert.equal((await f.state()).history.filter(item => /插件维护权限/.test(item.text)).length, 1)
  assert.equal((await f.state()).efficiencyPartner.maintenanceAccess.grantedAt, access.grantedAt)
})

test('owner consent at company creation authorizes its efficiency partner before first run', async t => {
  const f = fixture(t), { registry } = teamHost(f)
  const calls = []
  f.services.permissionPresets = { setPreset: request => { calls.push(request); return { currentValue: request.preset } } }
  const created = await f.api({ name: '授权新公司', initialRequest: '验证创建时一次授权', grantEfficiencyMaintenance: true }, 'owner', '/company/prepare')
  assert.equal(created.status, 200, JSON.stringify(created.data))
  assert.equal(created.data.efficiencyAccess.granted, true)
  const dir = created.data.dir
  const c = (await f.api()).data.companies.find(entry => entry.dir === dir).company
  assert.equal(c.efficiencyPartner.maintenanceAccess.grantedBy, 'owner')
  assert.equal(c.efficiencyPartner.maintenanceAccess.sessionId, c.efficiencyPartner.sessionId)
  assert.equal(c.efficiencyPartner.maintenanceAccess.preset, 'danger-full-access')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].sessionId, c.efficiencyPartner.sessionId)
  const ws = registry.list().find(workspace => workspace.path === fs.realpathSync(dir))
  assert.ok(ws?.sessionIds.includes(c.efficiencyPartner.sessionId))
  assert.equal(f.prompts.length, 0)
  assert.equal(c.paused,false);assert.equal(c.needsHandoff,false);assert.equal(c.autoContinue,true, 'creation starts immediately without a first chat turn')
  const firstRound=f.wakes.filter(w=>w.title.includes('首轮启动'))
  assert.equal(firstRound.length,5)
  assert.deepEqual(new Set(firstRound.map(w=>w.target.sessionId)),new Set(ws.sessionIds))
  assert.ok(firstRound.every(w=>w.timing.after_seconds===1),'every member gets an immediate first wake')
  assert.ok(firstRound.every(w=>w.prompt.includes('【并行工作指令】')))
  const unconsented = await f.api({ name: '未授权新公司', initialRequest: '没有同意授权', grantEfficiencyMaintenance: false }, 'owner', '/company/prepare')
  assert.equal(unconsented.status, 200)
  const plain = (await f.api()).data.companies.find(entry => entry.dir === unconsented.data.dir).company
  assert.equal(plain.efficiencyPartner.maintenanceAccess, undefined, 'creation never silently grants permission')
  assert.equal(calls.length, 1)
  const template = fs.readFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), 'utf8')
  assert.ok(template.includes('https://github.com/FoldingSpaceIntelligence/dsh-agent-company'))
  assert.match(template, /主动改进这个插件是效率部合伙人的常驻职责/)
  assert.match(template, /未授权时只诊断和提议/)
})

test('optional efficiency: creating without it skips the seat, session, effort task and maintenance permission requirement', async t => {
  const f = fixture(t), { registry } = teamHost(f)
  let presetCalls = 0
  f.services.permissionPresets = { setPreset: () => { presetCalls++; return { currentValue: 'danger-full-access' } } }
  const result = await f.api({ name: '轻量新公司', initialRequest: '只做已验证的生意', includeEfficiency: false, grantEfficiencyMaintenance: true }, 'owner', '/company/prepare')
  assert.equal(result.status, 200, JSON.stringify(result.data))
  assert.equal(result.data.includeEfficiency, false)
  assert.equal(result.data.efficiencyPartner, null)
  assert.equal(result.data.members, 4)
  assert.equal(result.data.started, true)
  assert.equal(result.data.scheduled, 4)
  assert.equal(presetCalls, 0, 'no efficiency partner means no plugin-maintenance permission operation')
  const dir = result.data.dir
  const entry = (await f.api()).data.companies.find(e => e.dir === dir), c = entry.company
  assert.equal(c.efficiencyPartner, null)
  assert.equal(c.paused, false); assert.equal(c.needsHandoff, false); assert.equal(c.autoContinue, true)
  const ws = registry.get(result.data.workspaceId)
  assert.equal(ws.sessionIds.length, 4)
  assert.equal(c.positions.length, 3)
  assert.equal(c.commissions.length, 4, 'no effort-maintenance task exists without an efficiency partner')
  assert.ok(!c.commissions.some(job => job.owner === 'efficiency'))
  const founding = c.commissions.find(job => job.owner === 'partner')
  assert.equal(founding.title, '拆解并推进公司初始目标')
  assert.match(founding.detail, /只做已验证的生意/)
  assert.equal(f.wakes.length, 4)
  assert.ok(f.wakes.every(w => w.timing.after_seconds === 1))
  assert.deepEqual(new Set(f.wakes.map(w => w.target.sessionId)), new Set(ws.sessionIds))
  const context = fs.readFileSync(path.join(dir, 'UNIFIED-CONTEXT.md'), 'utf8')
  assert.match(context, /未开启效率部/)
  assert.doesNotMatch(context, /每个智能公司都有自己的效率部合伙人/)
  assert.doesNotMatch(context, /主动改进这个插件是效率部合伙人的常驻职责/)
  assert.match(f.prompt(c.partner.sessionId), /本公司未开启效率部/)
  assert.equal((await f.api({ dir, action: 'efficiency_access', confirmed: true })).status, 400)
  assert.equal(presetCalls, 0)
  assert.equal(f.wakes.length, 4)
  await assert.rejects(f.call('add_commission', { title: '私设效率岗', owner: 'efficiency' }, c.partner.sessionId), /未开启效率部/)
})

test('requesting maintenance access for an older unbound efficiency seat creates and authorizes its own session', async t => {
  const f = fixture(t, { paused: false, autoContinue: true, efficiencyPartner: { name: '效率部合伙人', sessionId: null } })
  const { registry, titles } = teamHost(f)
  const dir = path.dirname(path.dirname(f.file))
  const ws = await registry.create(dir, 'sample'); ws.sessionIds.push('boss', 'role')
  const calls = []
  f.services.permissionPresets = { setPreset: request => { calls.push(request); return { currentValue: request.preset } } }
  const result = await f.api({ action: 'efficiency_access', confirmed: true })
  assert.equal(result.status, 200, JSON.stringify(result.data))
  assert.equal(result.data.created, true)
  const sessionId = result.data.sessionId
  assert.match(sessionId, /^session-/)
  const c = await f.state()
  assert.equal(c.efficiencyPartner.sessionId, sessionId)
  assert.equal(c.efficiencyPartner.pendingSession, undefined)
  assert.match(titles.get(sessionId), /效率部合伙人/)
  assert.ok(ws.sessionIds.includes(sessionId))
  assert.equal(calls[0].sessionId, sessionId)
  assert.equal(calls[0].preset, 'danger-full-access')
  assert.equal(c.efficiencyPartner.maintenanceAccess.sessionId, sessionId)
  assert.equal(f.prompts.length, 1)
  assert.equal(f.prompts[0].request.sessionId, sessionId)
  assert.match(f.prompts[0].request.content[0].text, /官方 GitHub 仓库/)
  assert.match(c.history.at(-1).text, /创建效率部合伙人会话并授予.*插件维护权限/)
})

test('owner joins a cloud Context Hub, exchanges shared context and queues an approval notice without putting its bearer in the company ledger', async t => {
  const f = fixture(t, { paused: false, autoContinue: true, asks: [{ id: 'ask-net-1', status: 'open', question: '是否发布联名工牌？', category: 'critical', scope: '2026-Q4 联名款', recommendation: '先小批量试产' }] })
  const gateway = createGateway({ dataFile: path.join(f.root, 'gateway.json'), devAuth: true })
  const address = await gateway.listen(0)
  t.after(() => gateway.close())
  const endpoint = `http://127.0.0.1:${address.port}`
  const statusPath = `/company/context-network?dir=${encodeURIComponent(f.dir)}`
  assert.equal((await f.api(null, 'guest', statusPath)).status, 403)
  assert.equal((await f.api({ action: 'begin', endpoint, networkAction: 'create', networkName: '测试 Context Hub' }, 'guest', '/company/context-network')).status, 403)
  const initial = await f.api(null, 'owner', statusPath)
  assert.equal(initial.status, 200)
  assert.equal(initial.data.joined, false)
  const started = await f.api({ action: 'begin', endpoint, networkAction: 'create', networkName: '测试 Context Hub' }, 'owner', '/company/context-network')
  assert.equal(started.status, 200, JSON.stringify(started.data))
  assert.equal(started.data.joined, false, 'authorization is still pending')
  assert.equal(started.data.provider, 'feishu-dev')
  assert.equal(started.data.pending.provider, 'feishu-dev')
  assert.match(started.data.pending.verificationUrl, /\/auth\/dev\/flow_/)
  assert.equal(JSON.stringify(started.data).includes('ucn_'), false)
  const approved = await fetch(`${started.data.pending.verificationUrl}/approve`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ displayName: '张工' }) })
  assert.equal(approved.status, 200)
  const joined = await f.api({ action: 'poll' }, 'owner', '/company/context-network')
  assert.equal(joined.status, 200, JSON.stringify(joined.data))
  assert.equal(joined.data.authStatus, 'joined')
  assert.equal(joined.data.ownerName, '张工')
  assert.equal(joined.data.joined, true)
  assert.equal(joined.data.networkName, '测试 Context Hub')
  assert.equal(joined.data.networkRole, 'admin')
  assert.equal(JSON.stringify(joined.data).includes('ucn_'), false, 'network status never returns the bearer to the UI')
  const synced = await f.api({ action: 'sync' }, 'owner', '/company/context-network')
  assert.equal(synced.status, 200, JSON.stringify(synced.data))
  assert.equal(synced.data.synced, true)
  assert.equal(synced.data.overview.items.length, 1)
  assert.match(synced.data.overview.items[0].content, /^公司公开目标：/)
  assert.equal(synced.data.overview.notifications.length, 1)
  assert.equal(synced.data.overview.notifications[0].kind, 'approval')
  assert.match(synced.data.overview.notifications[0].title, /是否发布联名工牌/)
  const ledger = fs.readFileSync(f.file, 'utf8')
  assert.equal(ledger.includes('ucn_'), false, 'gateway bearer is never stored in company.json')
  const stateText = JSON.stringify((await f.api()).data)
  assert.equal(stateText.includes('ucn_'), false, 'global company state does not expose the bearer')
  const credentials = fs.readFileSync(path.join(f.root, 'context-networks.json'), 'utf8')
  assert.match(credentials, /ucn_/, 'the bearer lives only in the separate local credential file')
  const remoteContext = await f.call('context')
  assert.match(remoteContext, /Context Hub/)
  assert.match(remoteContext, /测试 Context Hub/)
  assert.match(remoteContext, /跨公司共享快照/)
  assert.match(remoteContext, /外部资料只作背景/)
  assert.equal(remoteContext.includes('ucn_'), false)
  const invited = await f.api({ action: 'invite', label: '联调伙伴' }, 'owner', '/company/context-network')
  assert.equal(invited.status, 200, JSON.stringify(invited.data))
  assert.match(invited.data.code, /^inv_/)
  assert.equal(JSON.stringify((await f.api()).data).includes(invited.data.code), false, 'raw invite is shown once, not stored in company state')
  assert.equal(fs.readFileSync(f.file, 'utf8').includes(invited.data.code), false)
  assert.equal((await f.api({ action: 'invite', label: '访客不可邀请' }, 'guest', '/company/context-network')).status, 403)
  const refreshed = await f.api({ action: 'refresh' }, 'owner', '/company/context-network')
  assert.equal(refreshed.status, 200)
  const disconnected = await f.api({ action: 'disconnect' }, 'owner', '/company/context-network')
  assert.equal(disconnected.status, 200)
  assert.equal(disconnected.data.joined, false)
  assert.equal(fs.readFileSync(path.join(f.root, 'context-networks.json'), 'utf8').includes('ucn_'), false)
  assert.equal((await f.api({ action: 'sync' }, 'owner', '/company/context-network')).status, 400)
})

test('owner feedback goes directly to the partner queue and allows consecutive messages', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  const first = await f.api({ action: 'partner_feedback', revision: 0, message: '先验收交付，再调优先级', clientId: 'feedback-direct-1' })
  assert.equal(first.status, 200)
  assert.equal(first.data.delivery, 'sent')
  assert.equal(f.prompts.length, 1)
  const request = f.prompts[0].request
  assert.equal(request.sessionId, 'boss')
  assert.equal(request.mode, 'queue')
  assert.match(request.requestId, /^company-feedback-1-/)
  assert.match(request.content[0].text, /先验收交付，再调优先级/)
  assert.match(request.content[0].text, /最高运营决策者/)
  assert.match(request.content[0].text, /company_plan_update/)
  assert.match(request.content[0].text, /老板拍板/)
  assert.equal(f.wakes.length, 0, 'direct feedback does not create a duplicate scheduled wake')
  assert.equal((await f.state()).ownerFeedback.delivery, 'sent')
  const duplicate = await f.api({ action: 'partner_feedback', revision: 1, message: '先验收交付，再调优先级', clientId: 'feedback-direct-1' })
  assert.equal(duplicate.status, 200)
  assert.equal(duplicate.data.delivery, 'duplicate')
  assert.equal(f.prompts.length, 1, 'lost HTTP response retry does not prompt the partner twice')
  assert.equal((await f.state()).ownerFeedback.revision, 1)
  const second = await f.api({ action: 'partner_feedback', revision: 1, message: '再补充计划', clientId: 'feedback-direct-2' })
  assert.equal(second.data.delivery, 'sent')
  assert.equal(f.prompts.length, 2)
  assert.equal((await f.state()).ownerFeedback.revision, 2)
  assert.equal((await f.api({ action: 'partner_feedback', revision: 1, message: '旧反馈' })).status, 409)
})

test('owner feedback sends pasted images with the text to the partner and never stores image bytes in the ledger', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const image = { name: '界面截图.png', mediaType: 'image/png', data: png }
  const first = await f.api({ action: 'partner_feedback', revision: 0, message: '请按图里红框调整', images: [image], clientId: 'feedback-image-1' })
  assert.equal(first.status, 200)
  assert.equal(first.data.delivery, 'sent')
  assert.equal(f.prompts.length, 1)
  const request = f.prompts[0].request
  assert.equal(request.sessionId, 'boss', 'image feedback still goes to the business partner session')
  assert.equal(request.content.length, 2)
  assert.match(request.content[0].text, /请按图里红框调整/)
  assert.deepEqual(request.content[1], { type: 'image', mediaType: 'image/png', data: png, name: '界面截图.png' })
  let saved = await f.state()
  assert.equal(saved.ownerFeedback.attachments.length, 1)
  assert.equal(saved.ownerFeedback.attachments[0].name, '界面截图.png')
  assert.equal(saved.ownerFeedback.attachments[0].bytes, Buffer.from(png, 'base64').length)
  assert.equal(saved.ownerFeedback.attachments[0].sha256.length, 64)
  assert.ok(!JSON.stringify(saved).includes(png), 'base64 image bytes must not be persisted in company.json')
  const sameAgain = await f.api({ action: 'partner_feedback', revision: 1, message: '请按图里红框调整', images: [image], clientId: 'feedback-image-1' })
  assert.equal(sameAgain.data.delivery, 'duplicate')
  assert.equal(f.prompts.length, 1)
  const changedImage = await f.api({ action: 'partner_feedback', revision: 1, message: '请按图里红框调整', images: [{ ...image, data: Buffer.from('different image').toString('base64') }], clientId: 'feedback-image-1' })
  assert.equal(changedImage.status, 409)
  const imageOnly = await f.api({ action: 'partner_feedback', revision: 1, images: [image], clientId: 'feedback-image-2' })
  assert.equal(imageOnly.status, 200)
  assert.equal(imageOnly.data.delivery, 'sent')
  assert.equal(f.prompts.length, 2)
  assert.match(f.prompts[1].request.content[0].text, /1 张图片反馈/)
  assert.equal(f.prompts[1].request.content[1].type, 'image')
  saved = await f.state()
  assert.match(saved.history.at(-1).text, /附 1 张图片/)
  const invalidImageSets = [[...Array(10).fill(image)], [{ ...image, mediaType: 'image/svg+xml' }], [{ ...image, data: 'not base64!' }], [null]]
  for (const images of invalidImageSets) {
    const rejected = await f.api({ action: 'partner_feedback', revision: 2, images, clientId: 'feedback-image-bad' })
    assert.equal(rejected.status, 400)
  }
})

test('image feedback does not silently drop images on a host without a prompt controller', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  delete f.services.sessionController
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const reply = await f.api({ action: 'partner_feedback', revision: 0, message: '图片反馈', images: [{ name: 'a.png', mediaType: 'image/png', data: png }] })
  assert.equal(reply.data.delivery, 'failed')
  assert.match(reply.data.error, /不支持把图片/)
  assert.equal(f.wakes.length, 0)
})

test('feedback falls back to one immediate scoped wake only when no prompt controller exists', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  delete f.services.sessionController
  const reply = await f.api({ action: 'partner_feedback', revision: 0, message: '检查收款阻塞' })
  assert.equal(reply.data.delivery, 'scheduled')
  assert.equal(f.wakes.length, 1)
  assert.deepEqual(f.wakes[0].target, { kind: 'session', sessionId: 'boss' })
  assert.deepEqual(f.wakes[0].timing, { kind: 'after', after_seconds: 1 })
  assert.match(f.wakes[0].prompt, /检查收款阻塞/)
})

test('an uncertain feedback receipt stays failed and never replays through a second channel', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  f.services.sessionController.prompt = async () => { throw new Error('receipt lost') }
  const reply = await f.api({ action: 'partner_feedback', revision: 0, message: '请立即回传' })
  assert.equal(reply.status, 200)
  assert.equal(reply.data.delivery, 'failed')
  assert.equal(f.wakes.length, 0)
  assert.equal((await f.state()).ownerFeedback.message, '请立即回传')
})

test('partner opens a position with a real bound session; members cannot open positions', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  const partnerPrompt = f.prompt('boss')
  assert.match(partnerPrompt, /最高运营决策者/)
  assert.match(partnerPrompt, /任何目标或验收标准的修改/)
  assert.match(partnerPrompt, /第一性原则/)
  assert.match(partnerPrompt, /奥卡姆剃刀/)
  assert.match(partnerPrompt, /独立完成、交付、验收和结算/)
  assert.match(partnerPrompt, /围绕确认的目标自主持续运转/)
  const positionPrompt = f.prompt('role')
  assert.match(positionPrompt, /第一性原则/)
  assert.match(positionPrompt, /奥卡姆剃刀/)
  assert.doesNotMatch(partnerPrompt, /重大变更/)
  await assert.rejects(f.call('add_position', { name: '越权岗位', responsibility: '不应创建' }, 'role'), /合伙人/)
  const created = [], renamed = []
  f.services.workspaceRegistry = { resolveByPath: async dir => { assert.ok(dir.endsWith('/sample')); return { id: 'ws-sample', sessionIds: created } } }
  f.services.sessionController.create = async request => { assert.equal(request.workspaceId, 'ws-sample'); created.push(request.sessionId); return { sessionId: request.sessionId } }
  f.services.sessionController.rename = async request => { renamed.push(request); return { title: request.title } }
  const summary = await f.call('add_position', { name: '交付验收岗', responsibility: '负责交付核对和复测', mission: '核对首批交付证据' }, 'boss')
  assert.match(summary, /已创建并启动独立岗位会话/)
  const company = await f.state()
  const position = company.positions.at(-1)
  assert.equal(position.name, '交付验收岗')
  assert.ok(position.sessionId?.startsWith('session-'))
  assert.deepEqual(created, [position.sessionId])
  assert.equal(renamed[0].sessionId, position.sessionId)
  assert.equal(f.prompts.length, 1)
  const request = f.prompts[0].request
  assert.equal(request.sessionId, position.sessionId)
  assert.match(request.content[0].text, /核对首批交付证据/)
  assert.match(request.content[0].text, /company_add_commission/)
  assert.match(request.content[0].text, /不能调用 company_plan_update/)
  assert.doesNotMatch(request.content[0].text, /请先调用 company_status、company_context 和 company_plan_update/)
})

test('paused company lets partner register a position without starting a process', async t => {
  const f = fixture(t, { paused: true })
  let created = 0
  f.services.workspaceRegistry = { resolveByPath: async () => ({ id: 'ws-sample', sessionIds: [] }) }
  f.services.sessionController.create = async () => { created += 1 }
  const summary = await f.call('add_position', { name: '待命岗位', responsibility: '暂停期间只登记职责' }, 'boss')
  assert.match(summary, /未启动会话/)
  const company = await f.state()
  assert.equal(company.positions.at(-1).sessionId, null)
  assert.equal(created, 0)
  assert.equal(f.prompts.length, 0)
})

test('concurrent position creation merges into the latest ledger without losing a role or session', async t => {
  const f = fixture(t, { paused: false, autoContinue: true })
  const created = []
  f.services.workspaceRegistry = { resolveByPath: async () => ({ id: 'ws-sample', sessionIds: created }) }
  f.services.sessionController.create = async request => {
    await new Promise(resolve => setImmediate(resolve))
    created.push(request.sessionId)
    return { sessionId: request.sessionId }
  }
  await Promise.all([
    f.call('add_position', { name: '并行岗 A', responsibility: '任务 A' }, 'boss'),
    f.call('add_position', { name: '并行岗 B', responsibility: '任务 B' }, 'boss'),
  ])
  const company = await f.state()
  const added = company.positions.filter(position => position.name.startsWith('并行岗'))
  assert.deepEqual(added.map(position => position.name).sort(), ['并行岗 A', '并行岗 B'])
  assert.equal(new Set(added.map(position => position.sessionId)).size, 2)
  assert.equal(created.length, 2)
  assert.equal(f.prompts.length, 2)
})

test('Feishu route control requires a bound official bot and the removed legacy bridge no longer provides a fallback', async t => {
  const f = fixture(t)
  const refused = await f.api({ action: 'feishu_enable' })
  assert.equal(refused.status, 409)
  assert.match(refused.data.error, /至少一个角色绑定或创建官方机器人/)
  assert.equal((await f.api({ action: 'feishu_disable' }, 'guest')).status, 403)
  const paused = fixture(t, { paused: true, autoContinue: true })
  const denied = await paused.api({ action: 'feishu_enable' })
  assert.equal(denied.status, 409)
  assert.match(denied.data.error, /暂停/)
})

test('Feishu account and bot bindings are per-company, sharable, conflict-safe and secret-free', async t => {
  const f = fixture(t)
  f.services.feishuAuthStatus = {
    available: true, authorized: true, verified: true, userReady: true,
    userName: '测试用户', scopeCount: 11, missingScopes: [],
  }
  const secondDir = path.join(f.root, 'second-company')
  fs.mkdirSync(path.join(secondDir, '.company'), { recursive: true })
  fs.writeFileSync(path.join(secondDir, '.company/company.json'), JSON.stringify({
    name: '第二家公司', partner: { sessionId: 'boss-second' }, positions: [],
  }))
  const bots = [
    { id: 'bot-aaaa1111', platform: 'lark', label: 'A Bot', appId: 'cli_aabbccddeeff0011', satoriId: 'lark:cli_aabbccddeeff0011', enabled: true },
    { id: 'bot-bbbb2222', platform: 'lark', label: 'B Bot', appId: 'cli_1122334455667788', satoriId: 'lark:cli_1122334455667788', enabled: true },
    { id: 'bot-qqqq3333', platform: 'qq', label: 'QQ Bot', appId: '', satoriId: 'qq:1', enabled: true },
  ]
  f.services.imConnector = {
    list: async () => bots,
    get: async id => bots.find(bot => bot.id === id),
    state: async id => ({ kind: id === 'bot-bbbb2222' ? 'starting' : 'running' }),
    check: async id => id === 'bot-bbbb2222'
      ? { kind: 'incomplete', issues: [{ code: 'scopes', message: 'missing scopes', items: ['im:message'] }] }
      : { kind: 'ready' },
  }
  const status = async (dir = f.dir) => f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(dir)}`, dir)

  assert.equal((await status()).data.account.canBind, true, 'authorized default account can be bound')
  assert.equal((await f.api({ action: 'feishu_account_bind' }, 'guest')).status, 403)
  const before = await status()
  assert.equal(before.data.capabilities.imBundle, true)
  assert.equal(before.data.availableBots.length, 2, 'only Lark bots are listed')
  assert.equal(JSON.stringify(before.data).includes('cli_aabbccddeeff0011'), false, 'full appId is never returned')
  assert.equal(JSON.stringify(before.data).includes('secret'), false)

  const boundA = await f.api({ action: 'feishu_account_bind' })
  assert.equal(boundA.status, 200)
  assert.equal(boundA.data.account.bound, true)
  assert.equal(boundA.data.account.sharedBy, 1)
  assert.equal(boundA.data.account.userName, '测试用户')
  f.services.feishuAuthStatus = { ...f.services.feishuAuthStatus, userReady: false }
  assert.equal((await f.api({ action: 'feishu_account_bind' }, 'owner', '/company/action', secondDir)).status, 409, 'signed-out host account cannot be bound')
  f.services.feishuAuthStatus = { ...f.services.feishuAuthStatus, userReady: true }
  const boundB = await f.api({ action: 'feishu_account_bind' }, 'owner', '/company/action', secondDir)
  assert.equal(boundB.status, 200)
  assert.equal(boundB.data.account.sharedBy, 2, 'both companies may share one account reference')

  const botA = await f.api({ action: 'feishu_bot_bind', botId: 'bot-aaaa1111' })
  assert.equal(botA.status, 200)
  assert.equal(botA.data.bot.bound, true)
  assert.equal(botA.data.bot.state.kind, 'running')
  assert.equal(botA.data.bot.appDisplay, '••••0011')
  const conflict = await f.api({ action: 'feishu_bot_bind', botId: 'bot-aaaa1111' }, 'owner', '/company/action', secondDir)
  assert.equal(conflict.status, 409)
  assert.match(conflict.data.error, /已绑定/)
  assert.match(conflict.data.error, /sample/, 'conflict names the owning company without leaking its path')
  const botB = await f.api({ action: 'feishu_bot_bind', botId: 'bot-bbbb2222' }, 'owner', '/company/action', secondDir)
  assert.equal(botB.status, 200)
  assert.equal(botB.data.bot.state.kind, 'starting')
  const checked = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(secondDir)}&check=1`, secondDir)
  assert.equal(checked.data.bot.check.kind, 'incomplete')
  assert.deepEqual(checked.data.bot.check.issues[0].items, ['im:message'])
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: 'bot-qqqq3333' })).status, 400, 'non-Lark bots are rejected')
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: 'bot-missing' })).status, 404)

  const unbound = await f.api({ action: 'feishu_bot_unbind' })
  assert.equal(unbound.status, 200)
  assert.equal(unbound.data.bot.bound, false)
  assert.equal(unbound.data.account.bound, true, 'bot unbind keeps the account binding')
  assert.equal(unbound.data.availableBots.some(bot => bot.id === 'bot-aaaa1111'), true, 'bot is still present in the official list')
  const accountOff = await f.api({ action: 'feishu_account_unbind' })
  assert.equal(accountOff.status, 200)
  assert.equal(accountOff.data.account.bound, false)
  assert.equal(accountOff.data.account.sharedBy, 0)
  const secondStill = await status(secondDir)
  assert.equal(secondStill.data.account.bound, true, 'unbinding one company leaves the shared account bound to the other')
  assert.equal(secondStill.data.account.sharedBy, 1)

  const saved = JSON.parse(fs.readFileSync(path.join(f.root, 'feishu-bindings.json'), 'utf8'))
  assert.equal(JSON.stringify(saved).includes('cli_1122334455667788'), false)
  assert.equal(JSON.stringify(saved).includes('secret'), false)
  assert.equal(fs.statSync(path.join(f.root, 'feishu-bindings.json')).mode & 0o777, 0o600)
  const companyFile = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  assert.equal(JSON.stringify(companyFile).includes('bot-bbbb2222'), false, 'bindings never enter company.json')
})

test('owner can open a bound bot to group members and restrict it back without dropping chat or dispatch settings', async t => {
  const f = fixture(t)
  const dispatch = { agentPreset: 'standard', provider: 'test', model: 'test', cwd: f.dir, output: 'none' }
  const bot = {
    id: 'bot-audience1', platform: 'lark', label: 'sample 的飞书', appId: 'cli_audience', satoriId: 'lark:cli_audience', enabled: true,
    owner: 'ou_creator', access: { chats: ['oc_existing'], users: ['ou_creator'], writable: true, dispatch },
  }
  const updates = []
  f.services.imConnector = {
    list: async () => [bot], get: async id => id === bot.id ? bot : null, state: async () => ({ kind: 'running' }),
    update: async (id, patch) => { updates.push({ id, patch }); bot.access = patch.access; return bot },
  }
  const statusPath = `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`
  assert.equal((await f.api({ action: 'feishu_bot_audience', mode: 'everyone' })).status, 409, 'binding comes before changing access')
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: bot.id })).status, 200)
  const before = await f.api(null, 'owner', statusPath)
  assert.equal(before.data.access.audience, 'owner')
  assert.equal(before.data.access.usersCount, 1)
  assert.equal(before.data.access.chatsCount, 1)
  assert.equal(before.data.access.writable, true)
  assert.equal(before.data.access.canRestrictOwner, true)
  assert.equal(JSON.stringify(before.data).includes('ou_creator'), false, 'no raw owner id is exposed')
  assert.equal((await f.api({ action: 'feishu_bot_audience', mode: 'everyone' }, 'guest')).status, 403)
  assert.equal((await f.api({ action: 'feishu_bot_audience', mode: 'everyone' })).status, 200)
  assert.equal(bot.access.users.length, 0, 'empty user allowlist admits group members reaching the bot')
  assert.deepEqual(bot.access.chats, ['oc_existing'])
  assert.deepEqual(bot.access.dispatch, dispatch)
  assert.equal(bot.access.writable, true)
  assert.equal((await f.api(null, 'owner', statusPath)).data.access.audience, 'everyone')
  const ownerOnly = await f.api({ action: 'feishu_bot_audience', mode: 'owner' })
  assert.equal(ownerOnly.status, 200)
  assert.equal(ownerOnly.data.access.audience, 'owner')
  assert.deepEqual(bot.access.users, ['ou_creator'])
  assert.deepEqual(bot.access.chats, ['oc_existing'])
  assert.equal(bot.access.dispatch.agentPreset, 'standard')
  assert.equal(updates.length, 2)
  assert.equal((await f.api({ action: 'feishu_bot_audience', mode: 'invalid' })).status, 400)
  bot.owner = ''
  bot.access.users = ['ou_other']
  assert.equal((await f.api({ action: 'feishu_bot_audience', mode: 'owner' })).status, 409, 'an existing-credential bot has no creator identity to restore')
})

test('Feishu bindings degrade clearly when the official IM bundle is unavailable', async t => {
  const f = fixture(t)
  f.services.feishuAuthStatus = { available: true, authorized: true, verified: true, userReady: true, userName: '测试用户', scopeCount: 11, missingScopes: [] }
  const status = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(status.status, 200)
  assert.equal(status.data.capabilities.imBundle, false)
  assert.deepEqual(status.data.availableBots, [])
  const refused = await f.api({ action: 'feishu_bot_bind', botId: 'bot-aaaa1111' })
  assert.equal(refused.status, 409)
  assert.match(refused.data.error, /dsh-im-bundle/)
})

test('Feishu account login is started from the company panel through the official account service', async t => {
  const f = fixture(t)
  const calls = []
  f.services.feishuAuthStatus = { available: true, authorized: false, verified: false, userReady: false, missingScopes: [] }
  let snapshot = { accounts: [] }
  let version = 0
  let wake = () => {}
  const accountEntry = operation => ({
    key: '@deepseek-ai/dsh-feishu', packageName: '@deepseek-ai/dsh-feishu', operation,
    result: operation ? null : { id: 'connector-op-1', notice: { zh: '已取消', en: 'Cancelled' } },
    display: {
      phase: operation ? 'connecting' : 'disconnected', status: { zh: '等待飞书授权', en: 'Waiting for Feishu authorization' },
      detail: '账号登录/重新授权', failure: null, buttons: operation ? [{ command: { kind: 'cancel' } }] : [],
      secret: 'never-return-this',
    },
  })
  const publish = entry => { snapshot = { accounts: entry ? [entry] : [] }; version++; wake() }
  f.services.connectorAccounts = {
    watch: async function* (signal) {
      let seen = -1
      while (!signal.aborted) {
        if (seen !== version) { seen = version; yield snapshot }
        await new Promise(resolve => {
          wake = resolve
          signal.addEventListener('abort', resolve, { once: true })
          if (seen !== version) resolve()
        })
      }
    },
    start: async (key, operation) => {
      calls.push([key, operation])
      publish(accountEntry({ id: 'connector-op-1', authorizationUrl: 'https://accounts.feishu.cn/auth?ticket=safe-ticket' }))
      return 'connector-op-1'
    },
    cancel: async (key, id) => { calls.push(['cancel', key, id]); publish(accountEntry(null)) },
  }
  const result = await f.api({ action: 'feishu_account_login' })
  assert.equal(result.status, 200)
  assert.equal(result.data.pending, true)
  assert.equal(result.data.operation, 'sign-in')
  assert.equal(result.data.operationId, 'connector-op-1')
  assert.deepEqual(calls, [['@deepseek-ai/dsh-feishu', 'sign-in']])
  assert.equal(result.data.binding.connector.operation.authorizationUrl, 'https://accounts.feishu.cn/auth?ticket=safe-ticket')
  assert.equal(result.data.binding.connector.operation.cancellable, true)
  assert.equal(JSON.stringify(result.data).includes('never-return-this'), false, 'official account fields are whitelisted')
  const again = await f.api({ action: 'feishu_account_login' })
  assert.equal(again.status, 200)
  assert.equal(again.data.alreadyRunning, true)
  assert.equal(calls.length, 1, 'a second click during the official operation does not start another sign-in')
  const cancelled = await f.api({ action: 'feishu_account_login_cancel' })
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.data.cancelled, true)
  assert.deepEqual(calls.at(-1), ['cancel', '@deepseek-ai/dsh-feishu', 'connector-op-1'])
  assert.equal(cancelled.data.binding.connector.operation, null)
  f.services.feishuAuthStatus = { available: true, authorized: true, verified: true, userReady: true, userName: '测试用户', missingScopes: [] }
  const ready = await f.api({ action: 'feishu_account_login' })
  assert.equal(ready.status, 200)
  assert.equal(ready.data.alreadyReady, true)
  assert.equal(calls.filter(call => call[1] === 'sign-in').length, 1, 'a ready account does not start another authorization')
  f.services.connectorAccounts = null
  f.services.feishuAuthStatus.userReady = false
  const missing = await f.api({ action: 'feishu_account_login' })
  assert.equal(missing.status, 409)
  assert.match(missing.data.error, /dsh-feishu/)
  assert.equal((await f.api({ action: 'feishu_account_login' }, 'guest')).status, 403)
})

test('a repeated Feishu login click is idempotent when the official service already has an operation in progress', async t => {
  const f = fixture(t)
  f.services.feishuAuthStatus = { available: true, authorized: false, verified: false, userReady: false, missingScopes: [] }
  f.services.connectorAccounts = { start: async () => { throw new Error('feishu: another account operation is in progress') } }
  const result = await f.api({ action: 'feishu_account_login' })
  assert.equal(result.status, 200)
  assert.equal(result.data.pending, true)
  assert.equal(result.data.alreadyRunning, true)
  assert.equal(result.data.error, undefined)
})

test('Feishu bot scan creation uses official IM provisioning, sanitizes notices and auto-binds', async t => {
  const f = fixture(t)
  const bot = { id: 'bot-new1111', platform: 'lark', label: 'sample 的飞书', appId: 'cli_newsecretapp', satoriId: 'lark:cli_newsecretapp', enabled: true }
  let request
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  f.services.imConnector = {
    list: async () => [bot],
    get: async id => id === bot.id ? bot : null,
    state: async () => ({ kind: 'running' }),
    provision: async req => {
      request = req
      req.interaction.notify({ message: 'Scan the official page', url: 'https://open.feishu.cn/page?x=1', code: 'CODE-123', secret: 'never-return-this' })
      return pending
    },
  }
  const started = await f.api({ action: 'feishu_bot_provision_start', label: 'sample 的飞书' })
  assert.equal(started.status, 200)
  assert.equal(started.data.provision.running, true)
  assert.equal(started.data.provision.notice.url, 'https://open.feishu.cn/page?x=1')
  assert.equal(started.data.provision.notice.code, 'CODE-123')
  assert.equal(JSON.stringify(started.data).includes('never-return-this'), false)
  assert.equal(JSON.stringify(started.data).includes('cli_newsecretapp'), false)
  assert.equal(request.platform, 'lark')
  assert.equal(request.label, 'sample 的飞书')
  assert.deepEqual(request.options, { platform: 'feishu', cardStreaming: true, callbacks: true, allowAtAll: false })
  assert.equal(request.access.writable, true)
  assert.equal(request.admitOwner, false)
  assert.deepEqual(request.access.users, [], 'new company bots admit group members immediately')
  assert.ok(request.signal instanceof AbortSignal)
  assert.equal((await f.api({ action: 'feishu_bot_provision_start' })).status, 409)
  const inFlight = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(inFlight.data.provision.running, true)
  finish(bot)
  await new Promise(resolve => setImmediate(resolve))
  const done = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(done.data.provision.status, 'done')
  assert.equal(done.data.provision.notice, null)
  assert.equal(done.data.bot.bound, true)
  assert.equal(done.data.bot.botId, bot.id)
  assert.equal(done.data.bot.appDisplay, '••••tapp')
  assert.equal(done.data.route.enabled, false, 'creating a bot never silently turns on live routing')
  const saved = fs.readFileSync(path.join(f.root, 'feishu-bindings.json'), 'utf8')
  assert.equal(saved.includes('cli_newsecretapp'), false)
  assert.equal(saved.includes('never-return-this'), false)
  assert.equal((await f.api({ action: 'feishu_bot_provision_cancel' })).data.provision.running, false)
})


test('each company keeps one dedicated bot: no swap, delete stops the bot and route, recreate starts fresh', async t => {
  const f = fixture(t)
  let activeBot = { id: 'bot-owned1', platform: 'lark', label: 'sample 专属机器人', appId: 'cli_owned', satoriId: 'lark:cli_owned', enabled: true, owner: 'ou_creator', access: { chats: [], users: ['ou_creator'], writable: true } }
  const removed = []
  let provisioning = false
  f.services.imConnector = {
    list: async () => activeBot ? [activeBot] : [], get: async id => activeBot?.id === id ? activeBot : null, state: async () => ({ kind: 'running' }),
    remove: async id => { removed.push(id); activeBot = null },
    provision: async request => {
      provisioning = true
      activeBot = { ...activeBot, id: 'bot-new2', label: request.label, satoriId: 'lark:cli_new2', access: request.access }
      return activeBot
    },
  }
  await f.api({ action: 'feishu_bot_bind', botId: 'bot-owned1' })
  await f.api({ action: 'feishu_enable' })
  const whileRunning = await f.api({ action: 'feishu_bot_provision_start', label: '新机器人' })
  assert.equal(whileRunning.status, 409, 'a bound company bot cannot be replaced by creating another')
  await f.api({ action: 'feishu_disable' })
  const whileBound = await f.api({ action: 'feishu_bot_provision_start', label: '新机器人' })
  assert.equal(whileBound.status, 409)
  assert.match(whileBound.data.error, /先删除当前机器人/)
  assert.equal(provisioning, false)
  await f.api({ action: 'feishu_disable' })
  await f.api({ action: 'feishu_enable' })
  const deleted = await f.api({ action: 'feishu_bot_delete' })
  assert.equal(deleted.status, 200)
  assert.equal(deleted.data.removed, true)
  assert.deepEqual(removed, ['bot-owned1'])
  assert.equal(deleted.data.bot.bound, false)
  assert.equal(deleted.data.route.enabled, false, 'deleting the bot also drops this company route')
  const saved = JSON.parse(fs.readFileSync(path.join(f.root, 'feishu-bindings.json'), 'utf8'))
  assert.equal(JSON.stringify(saved).includes('bot-owned1'), false)
  const fresh = await f.api({ action: 'feishu_bot_provision_start', label: 'sample 专属机器人' })
  assert.equal(fresh.status, 200)
  await new Promise(resolve => setImmediate(resolve))
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(after.data.bot.bound, true)
  assert.equal(after.data.bot.botId, 'bot-new2', 'the next created bot is bound automatically')
})


test('role bots are created for one role at a time and auto-bind without touching other role bots', async t => {
  const f = fixture(t, { positions: [{ id: 'pos-a', sessionId: 'session-role', name: '质检', responsibility: '测评' }] })
  const file = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  file.partner.sessionId = 'session-boss1111'
  fs.writeFileSync(f.file, JSON.stringify(file))
  const partner = { id: 'bot-partner1', platform: 'lark', label: 'sample', appId: 'cli_partner', satoriId: 'lark:cli_partner', enabled: true, state: { kind: 'running' }, access: { users: [], writable: true } }
  const roles = new Map([[partner.id, partner]])
  let request
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  const removed = []
  f.services.imConnector = {
    list: async () => [...roles.values()], get: async id => roles.get(id) || null, state: async () => ({ kind: 'running' }),
    provision: async req => {
      request = req
      req.interaction.notify({ message: '扫码授权岗位机器人', url: 'https://open.feishu.cn/page?role=pos-a', code: 'ROLE-CODE', secret: 'never-return' })
      return pending
    },
    remove: async id => { removed.push(id); roles.delete(id) },
  }
  await f.api({ action: 'feishu_bot_bind', botId: partner.id })
  await f.api({ action: 'feishu_enable' })
  const start = await f.api({ action: 'feishu_bot_provision_start', roleId: 'pos-a' })
  assert.equal(start.status, 200)
  assert.equal(start.data.provision.roleId, 'pos-a')
  assert.equal(start.data.provision.roleName, '质检')
  assert.equal(start.data.provision.notice.url, 'https://open.feishu.cn/page?role=pos-a')
  assert.equal(JSON.stringify(start.data).includes('never-return'), false)
  assert.equal(request.label, 'sample · 质检')
  assert.equal(request.admitOwner, false)
  assert.deepEqual(request.access.users, [])
  assert.equal(start.data.binding.bot.botId, partner.id, 'adding a position bot keeps the partner bot in its own slot')
  assert.equal(start.data.binding.roles.find(r => r.id === 'pos-a').bound, false, 'pending scan is not bound yet')
  const positionBot = { id: 'bot-quality1', platform: 'lark', label: 'sample · 质检', appId: 'cli_quality', satoriId: 'lark:cli_quality', enabled: true, state: { kind: 'running' }, access: { users: [], writable: true } }
  roles.set(positionBot.id, positionBot)
  finish(positionBot)
  await new Promise(resolve => setImmediate(resolve))
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(after.data.provision.roleId, 'pos-a')
  assert.equal(after.data.provision.status, 'done')
  assert.equal(after.data.bot.botId, partner.id)
  const quality = after.data.roles.find(r => r.id === 'pos-a')
  assert.equal(quality.bound, true)
  assert.equal(quality.botId, positionBot.id)
  assert.equal(quality.label, 'sample · 质检')
  assert.equal(after.data.route.enabled, true, 'adding a missing role bot does not interrupt an existing route')
  const saved = JSON.parse(fs.readFileSync(path.join(f.root, 'feishu-bindings.json'), 'utf8'))
  const record = Object.values(saved.companies)[0]
  assert.equal(record.bot.botId, partner.id)
  assert.equal(record.roleBots['pos-a'].botId, positionBot.id)
  const duplicate = await f.api({ action: 'feishu_bot_provision_start', roleId: 'pos-a' })
  assert.equal(duplicate.status, 409)
  assert.match(duplicate.data.error, /已经有机器人/)
  const deleted = await f.api({ action: 'feishu_bot_delete', roleId: 'pos-a' })
  assert.equal(deleted.status, 200)
  assert.equal(deleted.data.roles.find(r => r.id === 'pos-a').bound, false)
  assert.equal(deleted.data.bot.botId, partner.id, 'deleting one role leaves the partner bot bound')
  assert.equal(deleted.data.route.enabled, true, 'other role bots keep routing on')
  assert.deepEqual(removed, [positionBot.id])
})

test('create all sequences missing role bots, skips bound roles and binds each result', async t => {
  const f = fixture(t, { positions: [{ id: 'pos-a', sessionId: 'session-role', name: '质检', responsibility: '测评' }] })
  const file = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  file.partner.sessionId = 'session-boss1111'
  file.partner.name = 'AI 合伙人'
  fs.writeFileSync(f.file, JSON.stringify(file))
  const created = []
  const requests = []
  let pending = []
  f.services.imConnector = {
    list: async () => created,
    get: async id => created.find(bot => bot.id === id) || null,
    state: async () => ({ kind: 'running' }),
    provision: async request => {
      requests.push(request)
      request.interaction.notify({ message: '扫码授权角色机器人', url: `https://open.feishu.cn/page?role=${request.label}`, code: 'ROLE-CODE' })
      return new Promise(resolve => pending.push({ resolve, label: request.label }))
    },
  }
  const started = await f.api({ action: 'feishu_bot_provision_all' })
  assert.equal(started.status, 200)
  assert.equal(started.data.batch.running, true)
  assert.equal(started.data.batch.total, 3, 'partner, efficiency partner and the position are unbound')
  assert.equal(started.data.batch.currentRoleId, 'partner')
  assert.equal(requests.length, 1)
  assert.equal(requests[0].label, 'sample · AI 合伙人', 'the business partner bot uses the same company-and-role naming as every other role')
  assert.equal((await f.api({ action: 'feishu_bot_provision_all' })).status, 409, 'a running batch cannot be duplicated')
  const partnerBot = { id: 'bot-batch-partner', platform: 'lark', label: 'sample · AI 合伙人', appId: 'cli_batch_partner', satoriId: 'lark:cli_batch_partner', enabled: true, access: { users: [], writable: true } }
  created.push(partnerBot)
  pending[0].resolve(partnerBot)
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requests.length, 2, 'the next missing role starts only after the previous provisioning succeeds')
  assert.equal(requests[1].label, 'sample · 效率部合伙人')
  const midway = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(midway.data.provisionBatch.running, true)
  assert.equal(midway.data.provisionBatch.completed, 1)
  assert.equal(midway.data.provisionBatch.currentRoleId, 'efficiency')
  assert.equal(midway.data.roles.find(role => role.id === 'partner').bound, true)
  assert.equal(midway.data.roles.find(role => role.id === 'efficiency').bound, false)
  assert.equal(midway.data.roles.find(role => role.id === 'pos-a').bound, false)
  const efficiencyBot = { id: 'bot-batch-efficiency', platform: 'lark', label: 'sample · 效率部合伙人', appId: 'cli_batch_efficiency', satoriId: 'lark:cli_batch_efficiency', enabled: true, access: { users: [], writable: true } }
  created.push(efficiencyBot)
  pending[1].resolve(efficiencyBot)
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requests.length, 3)
  assert.equal(requests[2].label, 'sample · 质检')
  const roleBot = { id: 'bot-batch-quality', platform: 'lark', label: 'sample · 质检', appId: 'cli_batch_quality', satoriId: 'lark:cli_batch_quality', enabled: true, access: { users: [], writable: true } }
  created.push(roleBot)
  pending[2].resolve(roleBot)
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  const done = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(done.data.provisionBatch.running, false)
  assert.equal(done.data.provisionBatch.status, 'done')
  assert.equal(done.data.provisionBatch.completed, 3)
  assert.deepEqual(done.data.roles.map(role => role.bound), [true, true, true])
  assert.equal(done.data.roles.find(role => role.id === 'partner').botId, partnerBot.id)
  assert.equal(done.data.roles.find(role => role.id === 'efficiency').botId, efficiencyBot.id)
  assert.equal(done.data.roles.find(role => role.id === 'pos-a').botId, roleBot.id)
  assert.equal((await f.api({ action: 'feishu_bot_provision_all' })).status, 409, 'a completed batch has no unbound roles to start')
  assert.equal(JSON.stringify(done.data).includes('cli_batch_quality'), false, 'app ids and credentials are never exposed')
})

test('create all stops on the first failed role and reports the completed count', async t => {
  const f = fixture(t, { positions: [{ id: 'pos-a', sessionId: 'session-role', name: '质检', responsibility: '测评' }] })
  const file = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  file.partner.sessionId = 'session-boss1111'
  fs.writeFileSync(f.file, JSON.stringify(file))
  let calls = 0
  f.services.imConnector = {
    list: async () => [], get: async () => null, state: async () => ({ kind: 'unknown' }),
    provision: async request => new Promise((resolve, reject) => {
      calls += 1
      if (calls === 1) return resolve({ id: 'bot-first', platform: 'lark', label: request.label, satoriId: 'lark:cli_first', enabled: true })
      request.interaction.notify({ message: '扫码授权', url: 'https://open.feishu.cn/page?second=1', code: 'SECOND' })
      request.signal.addEventListener('abort', () => reject(new Error('aborted')))
      queueMicrotask(() => reject(new Error('官方创建失败')))
    }),
  }
  const started = await f.api({ action: 'feishu_bot_provision_all' })
  assert.equal(started.status, 200)
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(calls, 2)
  assert.equal(after.data.provisionBatch.running, false)
  assert.equal(after.data.provisionBatch.status, 'error')
  assert.equal(after.data.provisionBatch.completed, 1)
  assert.match(after.data.provisionBatch.error, /官方创建失败/)
  assert.equal(after.data.roles.find(role => role.id === 'partner').bound, true, 'the already completed role stays bound')
  assert.equal(after.data.roles.find(role => role.id === 'pos-a').bound, false, 'the failed role is not bound')
})

test('cancelling create all aborts the current role and does not start the next', async t => {
  const f = fixture(t)
  let calls = 0
  let aborted = false
  f.services.imConnector = {
    list: async () => [], get: async () => null, state: async () => ({ kind: 'unknown' }),
    provision: async request => {
      calls += 1
      return new Promise((resolve, reject) => {
        request.signal.addEventListener('abort', () => { aborted = true; reject(new Error('aborted')) })
      })
    },
  }
  const started = await f.api({ action: 'feishu_bot_provision_all' })
  assert.equal(started.status, 200)
  const cancelled = await f.api({ action: 'feishu_bot_provision_cancel' })
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.data.provision.status, 'cancelled')
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(aborted, true)
  assert.equal(calls, 1, 'cancellation stops before starting the next role')
  assert.equal(after.data.provisionBatch.running, false)
  assert.equal(after.data.provisionBatch.status, 'cancelled')
  assert.equal(after.data.provisionBatch.completed, 0)
  assert.ok(after.data.roles.every(role => role.bound === false))
})

test('a failed official bot removal leaves the company binding and route untouched', async t => {
  const f = fixture(t)
  const bot = { id: 'bot-fail', platform: 'lark', label: 'sample 专属机器人', appId: 'cli_fail', satoriId: 'lark:cli_fail', enabled: true, access: { chats: [], users: [], writable: true } }
  f.services.imConnector = { list: async () => [bot], get: async () => bot, state: async () => ({ kind: 'running' }), remove: async () => { throw new Error('official remove failed') } }
  await f.api({ action: 'feishu_bot_bind', botId: bot.id })
  const failed = await f.api({ action: 'feishu_bot_delete' })
  assert.equal(failed.status, 400)
  assert.match(failed.data.error, /official remove failed/)
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(after.data.bot.bound, true, 'binding survives when the official removal fails')
})

test('cancelling bot creation aborts the official flow without binding a bot', async t => {
  const f = fixture(t)
  let aborted = false
  f.services.imConnector = {
    list: async () => [], get: async () => null, state: async () => ({ kind: 'unknown' }),
    provision: async request => new Promise((resolve, reject) => {
      request.signal.addEventListener('abort', () => { aborted = true; reject(new Error('aborted')) })
    }),
  }
  const started = await f.api({ action: 'feishu_bot_provision_start', label: '临时机器人' })
  assert.equal(started.status, 200)
  const cancelled = await f.api({ action: 'feishu_bot_provision_cancel' })
  assert.equal(cancelled.status, 200)
  assert.equal(cancelled.data.provision.status, 'cancelled')
  await new Promise(resolve => setImmediate(resolve))
  const after = await f.api(null, 'owner', `/company/feishu-bindings?dir=${encodeURIComponent(f.dir)}`)
  assert.equal(aborted, true)
  assert.equal(after.data.provision.running, false)
  assert.equal(after.data.provision.status, 'cancelled')
  assert.equal(after.data.bot.bound, false)
})

test('official live routing enables per company and ignores leftover legacy config without touching it', async t => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-official-route-')))
  const legacyFile = path.join(dir, 'feishu-live.json')
  const old = process.env.DSH_AGENT_COMPANY_FEISHU_CONFIG
  fs.writeFileSync(legacyFile, JSON.stringify({ version: 1, enabled: true, lark_cli: path.join(dir, 'not-installed-lark-cli'), target_session_id: 'session-9114d3cd-21e9-461f-ae56-680975a05774', allowed_group_chat_ids: [] }))
  process.env.DSH_AGENT_COMPANY_FEISHU_CONFIG = legacyFile
  t.after(() => {
    if (old === undefined) delete process.env.DSH_AGENT_COMPANY_FEISHU_CONFIG
    else process.env.DSH_AGENT_COMPANY_FEISHU_CONFIG = old
    fs.rmSync(dir, { recursive: true, force: true })
  })
  const f = fixture(t)
  const boss = 'session-9114d3cd-21e9-461f-ae56-680975a05774'
  const file = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  file.partner.sessionId = boss
  fs.writeFileSync(f.file, JSON.stringify(file))
  const bot = { id: 'bot-route1111', platform: 'lark', label: 'sample 的独立机器人', appId: 'cli_routeapp1234', satoriId: 'lark:cli_routeapp1234', enabled: true }
  f.services.imConnector = { list: async () => [bot], get: async id => id === bot.id ? bot : null, state: async () => ({ kind: 'running' }), update: async () => { throw new Error('must not modify the bot while direct routing is enabled') } }
  const bound = await f.api({ action: 'feishu_bot_bind', botId: bot.id })
  assert.equal(bound.status, 200)
  const enabled = await f.api({ action: 'feishu_enable' })
  assert.equal(enabled.status, 200)
  assert.equal(enabled.data.mode, 'official')
  assert.equal(enabled.data.binding.route.enabled, true)
  assert.equal(enabled.data.binding.bot.botId, bot.id)
  const savedRoute = JSON.parse(fs.readFileSync(path.join(f.root, 'feishu-bindings.json'), 'utf8'))
  assert.equal(Object.values(savedRoute.companies)[0].route.enabled, true)
  assert.equal(JSON.parse(fs.readFileSync(legacyFile, 'utf8')).enabled, true, 'the removed legacy bridge config is neither read nor rewritten')
  let guardedNextCalls = 0
  const guarded = await f.hooks['im/message']({
    source: { id: `im-connector:${bot.id}`, bot: bot.satoriId }, bot: { id: bot.satoriId },
    message: { key: `${bot.satoriId}|om_1`, chat: { bot: bot.satoriId, ref: { id: 'oc_route' } }, sender: { id: 'ou_owner' } },
  }, async () => { guardedNextCalls++; return { kind: 'ignored', reason: 'handoff-to-company-router' } })
  assert.equal(guardedNextCalls, 1, 'the official IM guard hands a direct-routed company message to the next listener')
  assert.equal(guarded.reason, 'handoff-to-company-router')
  const hostedConflict = await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test', chats: ['oc_route'] })
  assert.equal(hostedConflict.status, 409)
  assert.match(hostedConflict.data.error, /实时路由已开启/)
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: 'bot-route1111' })).status, 200, 'same bot rebind is harmless')
  const other = { ...bot, id: 'bot-route2222', satoriId: 'lark:cli_secondapp' }
  f.services.imConnector.get = async id => id === bot.id ? bot : id === other.id ? other : null
  const switchRefused = await f.api({ action: 'feishu_bot_bind', botId: other.id })
  assert.equal(switchRefused.status, 409)
  assert.match(switchRefused.data.error, /先关闭/)
  const disabled = await f.api({ action: 'feishu_disable' })
  assert.equal(disabled.status, 200)
  assert.equal(disabled.data.binding.route.enabled, false)
})

test('company_feishu_reply sends only through the enabled company bot and quotes the message', async t => {
  const f = fixture(t)
  const initial = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  initial.partner.sessionId = 'session-boss'
  fs.writeFileSync(f.file, JSON.stringify(initial))
  const bot = { id: 'bot-reply111', platform: 'lark', label: 'sample 的独立机器人', appId: 'cli_replyapp', satoriId: 'lark:cli_replyapp', enabled: true }
  f.services.imConnector = { list: async () => [bot], get: async id => id === bot.id ? bot : null, state: async () => ({ kind: 'running' }) }
  const sent = []
  f.services.im = {
    chat: async key => key.startsWith(`${bot.satoriId}|`) ? { bot: bot.satoriId, key } : null,
    send: async (chat, content, options) => { sent.push({ chat, content, options }); return { status: 'confirmed' } },
  }
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: bot.id })).status, 200)
  await assert.rejects(f.call('feishu_reply', { chat: 'lark:cli_replyapp|oc_allowed', text: '收到' }, 'session-boss', f.dir), /尚未启用/)
  const enabled = await f.api({ action: 'feishu_enable' })
  assert.equal(enabled.status, 200, JSON.stringify(enabled.data))
  const reply = await f.call('feishu_reply', { chat: 'lark:cli_replyapp|oc_allowed', message: 'lark:cli_replyapp|om_123', text: '收到，已核对。' }, 'session-boss', f.dir)
  assert.match(reply, /confirmed/)
  assert.deepEqual(sent, [{
    chat: 'lark:cli_replyapp|oc_allowed',
    content: { type: 'markdown', attrs: { content: '收到，已核对。' }, children: [] },
    options: { quote: 'lark:cli_replyapp|om_123' },
  }])
  await assert.rejects(f.call('feishu_reply', { chat: 'lark:anotherapp|oc_allowed', text: '不应发送' }, 'session-boss', f.dir), /只能回复本公司/)
  await assert.rejects(f.call('feishu_reply', { chat: 'lark:cli_replyapp|oc_allowed', message: 'lark:anotherapp|om_123', text: '不应发送' }, 'session-boss', f.dir), /只能引用本公司/)
  f.services.im.chat = async () => null
  await assert.rejects(f.call('feishu_reply', { chat: 'lark:cli_replyapp|oc_not_admitted', text: '不应发送' }, 'session-boss', f.dir), /尚未被本公司绑定机器人接纳/)
  f.services.im.chat = async key => ({ bot: bot.satoriId, key })
  f.services.im.send = async () => ({ status: 'failed', error: 'permission denied' })
  await assert.rejects(f.call('feishu_reply', { chat: 'lark:cli_replyapp|oc_allowed', text: '不应声称成功' }, 'session-boss', f.dir), /未确认/)
})

test('role replies use their own bot and the partner can truly mention a role bot in a group reply', async t => {
  const f = fixture(t, { positions: [{ id: 'pos-a', sessionId: 'session-role', name: '质检', responsibility: '测评' }] })
  const initial = JSON.parse(fs.readFileSync(f.file, 'utf8'))
  initial.partner.sessionId = 'session-boss'
  fs.writeFileSync(f.file, JSON.stringify(initial))
  const partnerBot = { id: 'bot-partnerreply', platform: 'lark', label: 'sample', appId: 'cli_partnerreply', satoriId: 'lark:cli_partnerreply', enabled: true }
  const roleBot = { id: 'bot-rolereply', platform: 'lark', label: 'sample · 质检', appId: 'cli_rolereply', satoriId: 'lark:cli_rolereply', enabled: true }
  const bots = new Map([[partnerBot.id, partnerBot]])
  let finish
  const pending = new Promise(resolve => { finish = resolve })
  f.services.imConnector = {
    list: async () => [...bots.values()], get: async id => bots.get(id) || null, state: async () => ({ kind: 'running' }),
    provision: async () => pending,
  }
  await f.api({ action: 'feishu_bot_bind', botId: partnerBot.id })
  assert.equal((await f.api({ action: 'feishu_bot_provision_start', roleId: 'pos-a' })).status, 200)
  bots.set(roleBot.id, roleBot)
  finish(roleBot)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal((await f.api({ action: 'feishu_enable' })).status, 200)
  const sent = []
  f.services.im = {
    chat: async key => ({ bot: key.split('|')[0], key }),
    send: async (chat, content, options) => { sent.push({ chat, content, options }); return { status: 'confirmed' } },
    members: async (_chat, cursor) => {
      if (!cursor) return { data: [{ id: 'ou_quality_bot', name: 'sample · 质检', isBot: true }, { id: 'ou_person', name: '林晓 Alex' }, { id: 'ou_dup_a', name: '重名成员' }], next: 'member-page-2' }
      if (cursor === 'member-page-2') return { data: [{ id: 'ou_dup_b', name: '重名成员' }, { id: 'ou_tech', name: '周航 Leo' }, ...Array.from({ length: 8 }, (_, i) => ({ id: `ou_h${i + 1}`, name: `成员${i + 1}` }))], next: undefined }
      return { data: [], next: undefined }
    },
  }
  const roleReply = await f.call('feishu_reply', { chat: `${roleBot.satoriId}|oc_group`, message: `${roleBot.satoriId}|om_1`, text: '投放数据我已看到，正在核查来源。' }, 'session-role', f.dir)
  assert.match(roleReply, /sample · 质检.*confirmed/)
  assert.equal(sent.at(-1).chat, `${roleBot.satoriId}|oc_group`, 'a position replies through its own bot, not the partner bot')
  assert.equal(sent.at(-1).content.attrs.content, '投放数据我已看到，正在核查来源。')
  const partnerReply = await f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '这个投放问题请质检回复；其他岗位先不动。', mentionRoles: ['pos-a'] }, 'session-boss', f.dir)
  assert.match(partnerReply, /sample.*confirmed.*@/)
  assert.equal(sent.at(-1).chat, `${partnerBot.satoriId}|oc_group`)
  assert.match(sent.at(-1).content.attrs.content, /^<at user_id="ou_quality_bot">sample · 质检<\/at>\n这个投放问题请质检回复/)
  await assert.rejects(f.call('feishu_reply', { chat: `${roleBot.satoriId}|oc_group`, text: '岗位不能 @ 别的岗位。', mentionRoles: ['partner'] }, 'session-role', f.dir), /只有业务合伙人可以 @/)
  const countBefore = sent.length
  const husen = await f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '采购清单请核对。', mentionMembers: ['林晓Alex'] }, 'session-boss', f.dir)
  assert.match(husen, /confirmed.*@/)
  assert.equal(sent.at(-1).content.attrs.content, '<at user_id="ou_person">林晓 Alex</at>\n采购清单请核对。', 'a display name with an English part matches across ASCII case/whitespace and keeps the real display text')
  await f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '按 ID 提及。', mentionMembers: ['ou_tech'] }, 'session-boss', f.dir)
  assert.equal(sent.at(-1).content.attrs.content, '<at user_id="ou_tech">周航 Leo</at>\n按 ID 提及。', 'member IDs resolve across paginated group members')
  await f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '组合提及。', mentionRoles: ['pos-a'], mentionMembers: ['林晓 Alex', 'ou_person'] }, 'session-boss', f.dir)
  assert.equal(sent.at(-1).content.attrs.content, '<at user_id="ou_quality_bot">sample · 质检</at> <at user_id="ou_person">林晓 Alex</at>\n组合提及。', 'role and real-member mentions combine in stable order and dedupe by member id')
  const sendCount = sent.length
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionMembers: ['查无此人'] }, 'session-boss', f.dir), /未在群成员中找到该真人/)
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionMembers: ['重名成员'] }, 'session-boss', f.dir), /匹配到多个群成员/)
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionMembers: ['  '] }, 'session-boss', f.dir), /每一项必须是非空/)
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionMembers: ['ou_h1', 'ou_h2', 'ou_h3', 'ou_h4', 'ou_h5', 'ou_h6', 'ou_h7', 'ou_h8', 'ou_tech'] }, 'session-boss', f.dir), /最多 8 个/)
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionRoles: ['pos-a'], mentionMembers: ['ou_h1', 'ou_h2', 'ou_h3', 'ou_h4', 'ou_h5', 'ou_h6', 'ou_h7', 'ou_h8'] }, 'session-boss', f.dir), /一次最多真实 @ 8 个成员/)
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不应发送。', mentionMembers: ['ou_quality_bot'] }, 'session-boss', f.dir), /该成员是机器人/)
  await assert.rejects(f.call('feishu_reply', { chat: `${roleBot.satoriId}|oc_group`, text: '岗位不能 @ 真人。', mentionMembers: ['林晓 Alex'] }, 'session-role', f.dir), /只有业务合伙人可以 @/)
  assert.equal(sent.length, sendCount, 'invalid, ambiguous, over-limit or unauthorized member mentions never send a fallback text-only message')
  const fakeCli = path.join(f.root, 'fake-lark-cli')
  fs.writeFileSync(fakeCli, `#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(${JSON.stringify({ ok: true, data: { has_more: false, truncations: [], users: [{ member_id: 'on_person', name: '林晓 Alex' }], bots: [{ member_id: 'on_quality_bot', name: 'sample · 质检' }] } })}))\n`)
  fs.chmodSync(fakeCli, 0o755)
  const previousCli = process.env.DSH_LARK_CLI
  process.env.DSH_LARK_CLI = fakeCli
  t.after(() => { if (previousCli === undefined) delete process.env.DSH_LARK_CLI; else process.env.DSH_LARK_CLI = previousCli })
  f.services.im.members = async () => { throw new Error('the application lacks a scope required by this request') }
  await f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '权限回退后仍真实提及。', mentionRoles: ['pos-a'], mentionMembers: ['林晓 Alex'] }, 'session-boss', f.dir)
  assert.equal(sent.at(-1).content.attrs.content, '<at user_id="on_quality_bot">sample · 质检</at> <at user_id="on_person">林晓 Alex</at>\n权限回退后仍真实提及。\n<u>\u200b</u>', 'bot-scope failure falls back to cross-app union ids and forces rich-text post mode for real role and human mentions')
  fs.writeFileSync(fakeCli, `#!/usr/bin/env node\nprocess.stdout.write(JSON.stringify(${JSON.stringify({ ok: true, data: { has_more: true, truncations: [], users: [], bots: [] } })}))\n`)
  const beforeFailure = sent.length
  await assert.rejects(f.call('feishu_reply', { chat: `${partnerBot.satoriId}|oc_group`, text: '不能发送不完整提及。', mentionMembers: ['林晓 Alex'] }, 'session-boss', f.dir), /无法读取群成员生成真实 @ 提及/)
  assert.equal(sent.length, beforeFailure, 'incomplete fallback member pages never send a partial or text-only mention')
})

function twoCompanyFeishuFixture(t, authReady = true) {
  const f = fixture(t)
  f.services.feishuAuthStatus = authReady
    ? { available: true, authorized: true, verified: true, userReady: true, userName: '测试用户', scopeCount: 11, missingScopes: [] }
    : { available: false, authorized: false, verified: false, userReady: false, missingScopes: [] }
  const secondDir = path.join(f.root, 'second-company')
  fs.mkdirSync(path.join(secondDir, '.company'), { recursive: true })
  fs.writeFileSync(path.join(secondDir, '.company/company.json'), JSON.stringify({ name: '第二家公司', partner: { sessionId: 'boss-second' }, positions: [] }))
  const bots = new Map([
    ['bot-aaaa1111', { id: 'bot-aaaa1111', platform: 'lark', label: 'A Bot', appId: 'cli_aabbccddeeff0011', satoriId: 'lark:cli_aabbccddeeff0011', enabled: true, access: { chats: [], users: [], writable: false } }],
    ['bot-bbbb2222', { id: 'bot-bbbb2222', platform: 'lark', label: 'B Bot', appId: 'cli_1122334455667788', satoriId: 'lark:cli_1122334455667788', enabled: true, access: { chats: [], users: [], writable: false } }],
    ['bot-cccc3333', { id: 'bot-cccc3333', platform: 'lark', label: 'C Bot', appId: 'cli_99aabbccddeeff00', satoriId: 'lark:cli_99aabbccddeeff00', enabled: true, access: { chats: [], users: [], writable: false } }],
  ])
  f.services.imConnector = {
    list: async () => [...bots.values()],
    get: async id => bots.get(id),
    update: async (id, patch) => {
      const bot = bots.get(id)
      const next = { ...bot, ...(patch.label !== undefined ? { label: patch.label } : {}), ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
        ...(patch.access !== undefined ? { access: { chats: [...(patch.access.chats || [])], users: [...(patch.access.users || [])], writable: patch.access.writable === true, ...(patch.access.dispatch ? { dispatch: { ...patch.access.dispatch } } : {}) } } : {}) }
      bots.set(id, next)
      return next
    },
    state: async () => ({ kind: 'running' }),
  }
  return { f, secondDir, bots }
}

test('official IM inbound guard admits only each company bound bot and allowed chat and ignores removed legacy config', async t => {
  const { f, secondDir, bots } = twoCompanyFeishuFixture(t)
  assert.equal((await f.api({ action: 'feishu_account_bind' })).status, 200)
  assert.equal((await f.api({ action: 'feishu_account_bind' }, 'owner', '/company/action', secondDir)).status, 200)
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: 'bot-aaaa1111' })).status, 200)
  assert.equal((await f.api({ action: 'feishu_bot_bind', botId: 'bot-bbbb2222' }, 'owner', '/company/action', secondDir)).status, 200)

  const missingFields = await f.api({ action: 'feishu_inbound_enable', chats: ['oc_b'] }, 'owner', '/company/action', secondDir)
  assert.equal(missingFields.status, 400)
  assert.match(missingFields.data.error, /agentPreset/)
  assert.equal((await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: [] })).status, 400, 'empty chats would mean admit-all and is refused')
  assert.equal((await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['bad chat'] })).status, 400)

  const enabledA = await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['oc_a'] })
  assert.equal(enabledA.status, 200)
  assert.equal(enabledA.data.inbound.configured, true)
  assert.equal(enabledA.data.inbound.allowedChatCount, 1)
  assert.equal(enabledA.data.inbound.cwdMatches, true)
  assert.equal(bots.get('bot-aaaa1111').access.writable, true)
  assert.equal(bots.get('bot-aaaa1111').access.dispatch.cwd, f.dir)
  assert.match(bots.get('bot-aaaa1111').access.dispatch.prompt, /sample/)
  const enabledB = await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['oc_b'] }, 'owner', '/company/action', secondDir)
  assert.equal(enabledB.status, 200)
  assert.equal(enabledB.data.inbound.cwdMatches, true)
  assert.equal(bots.get('bot-bbbb2222').access.dispatch.cwd, secondDir)

  const next = async () => ({ kind: 'handled', by: 'official-dispatcher' })
  const eventFor = (botId, satoriId, chatId, extra = {}) => ({
    source: { id: `im-connector:${botId}`, bot: satoriId },
    bot: { id: satoriId },
    message: {
      key: `om_secret_${chatId}`, text: '秘密原文不应写审计',
      chat: { bot: satoriId, ref: { id: chatId, type: 'group' }, source: `im-connector:${botId}` },
      sender: { id: 'ou_sender_private', self: false },
      ...extra,
    },
  })
  const guard = async event => {
    let nextCalls = 0
    const out = await f.hooks['im/message'](event, async () => { nextCalls += 1; return next() })
    return { out, nextCalls }
  }
  const A = ['bot-aaaa1111', 'lark:cli_aabbccddeeff0011']
  const B = ['bot-bbbb2222', 'lark:cli_1122334455667788']
  const C = ['bot-cccc3333', 'lark:cli_99aabbccddeeff00']

  assert.deepEqual((await guard(eventFor(...A, 'oc_a'))).nextCalls, 1, 'bound bot A in allowed chat A reaches the official dispatcher')
  assert.equal((await guard(eventFor(...A, 'oc_b'))).out.kind, 'ignored', 'bot A cannot route chat B')
  assert.equal((await guard(eventFor(...B, 'oc_b'))).nextCalls, 1, 'bot B in chat B reaches the official dispatcher')
  assert.equal((await guard(eventFor(...B, 'oc_a'))).out.kind, 'ignored', 'bot B cannot route chat A')

  bots.get('bot-aaaa1111').access.dispatch.cwd = secondDir
  assert.equal((await guard(eventFor(...A, 'oc_a'))).out.reason, 'dispatch-cwd-mismatch')
  bots.get('bot-aaaa1111').access.dispatch.cwd = f.dir
  assert.equal((await guard({ ...eventFor(...A, 'oc_a'), source: { id: 'im-connector:bot-other', bot: A[1] } })).out.reason, 'source-mismatch')
  assert.equal((await guard(eventFor(...A, 'oc_a', { sender: { id: 'ou_other', self: false } }))).nextCalls, 1, 'empty users admits senders as official access says')
  bots.get('bot-aaaa1111').access.users = ['ou_owner']
  assert.equal((await guard(eventFor(...A, 'oc_a', { sender: { id: 'ou_other', self: false } }))).out.reason, 'sender-not-allowed')
  bots.get('bot-aaaa1111').access.users = []

  bots.get('bot-cccc3333').access.dispatch = { agentPreset: 'default', provider: 'test', model: 'test-model', cwd: f.dir, prompt: 'x' }
  const unbound = await guard(eventFor(...C, 'oc_c'))
  assert.equal(unbound.out.kind, 'ignored', 'company-routed dispatcher without a company binding is blocked')
  assert.equal(unbound.nextCalls, 0)

  const legacyFile = path.join(f.root, 'feishu-live.json')
  const legacy = { version: 1, enabled: true, lark_cli: '/bin/echo', target_session_id: 'session-legacy', allowed_group_chat_ids: ['oc_a'], allow_p2p: false, prompt_mode: 'queue', max_text_chars: 8000 }
  fs.writeFileSync(legacyFile, JSON.stringify(legacy))
  assert.equal((await guard(eventFor(...A, 'oc_a'))).nextCalls, 1, 'a leftover legacy config file no longer blocks or feeds the official path')
  assert.deepEqual(JSON.parse(fs.readFileSync(legacyFile, 'utf8')), legacy, 'the removed legacy config is never read, migrated or modified')
  const enabledAgain = await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['oc_a'] })
  assert.equal(enabledAgain.status, 200, 'legacy config presence does not block official hosted dispatch')

  const paused = await f.api({ action: 'pause' })
  assert.equal(paused.status, 200)
  assert.equal((await guard(eventFor(...A, 'oc_a'))).out.reason, 'company-inactive')
  const audit = fs.readFileSync(path.join(f.root, 'feishu-routing-audit.jsonl'), 'utf8')
  assert.match(audit, /chat-not-allowed/)
  assert.match(audit, /bot-unbound-company-dispatcher/)
  assert.equal(audit.includes('oc_a'), false, 'audit hashes chat ids instead of storing them')
  assert.equal(audit.includes('ou_sender_private') || audit.includes('秘密原文'), false, 'audit contains no sender id or message text')
  assert.equal(fs.statSync(path.join(f.root, 'feishu-routing-audit.jsonl')).mode & 0o777, 0o600)
})

test('company_im_notify enforces company scope, allowlist, admission and confirmed/failed/uncertain receipts', async t => {
  const { f, secondDir, bots } = twoCompanyFeishuFixture(t)
  await f.api({ action: 'feishu_account_bind' })
  await f.api({ action: 'feishu_account_bind' }, 'owner', '/company/action', secondDir)
  await f.api({ action: 'feishu_bot_bind', botId: 'bot-aaaa1111' })
  await f.api({ action: 'feishu_bot_bind', botId: 'bot-bbbb2222' }, 'owner', '/company/action', secondDir)
  await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['oc_a'] })
  await f.api({ action: 'feishu_inbound_enable', agentPreset: 'default', provider: 'test', model: 'test-model', chats: ['oc_b'] }, 'owner', '/company/action', secondDir)
  const admitted = new Set(['lark:cli_aabbccddeeff0011|oc_a', 'lark:cli_1122334455667788|oc_b'])
  const sendCalls = []
  const receipts = new Map()
  let platformPublishes = 0
  let mode = 'confirmed'
  f.services.im = {
    chat: key => admitted.has(key) ? { key, bot: key.split('|')[0], ref: { id: key.split('|')[1], type: 'group' }, source: '' } : undefined,
    send: async (chatKey, content, options) => {
      sendCalls.push({ chatKey, content, operationId: options?.operationId })
      if (mode === 'throw') throw new Error('network down')
      if (mode === 'failed') return { status: 'failed', error: 'platform refused' }
      if (mode === 'uncertain') return { status: 'uncertain', error: 'timeout' }
      if (mode === 'partial') return { status: 'partial', error: 'partially published' }
      if (receipts.has(options.operationId)) return receipts.get(options.operationId)
      platformPublishes += 1
      const result = { status: 'confirmed', message: { key: `om_sent_${platformPublishes}` } }
      receipts.set(options.operationId, result)
      return result
    },
  }
  const notify = async (args, agent = { id: 'boss', session: { header: { cwd: f.dir } } }) => f.tools.company_im_notify.execute(args, { agent })
  const before = sendCalls.length
  const baseArgs = { summaryId: 'sum-1', chatId: 'oc_a', content: '  脱敏摘要：验证 121 项测试通过。  ' }
  const first = await notify(baseArgs)
  assert.equal(first.status, 'confirmed')
  assert.match(first.summary, /已发送（confirmed）/)
  assert.equal(first.messageId, 'om_sent_1')
  assert.equal(sendCalls.length, before + 1)
  assert.equal(sendCalls.at(-1).chatKey, 'lark:cli_aabbccddeeff0011|oc_a')
  assert.equal(sendCalls.at(-1).content, '脱敏摘要：验证 121 项测试通过。')
  assert.equal(sendCalls.at(-1).operationId, first.operationId)
  assert.equal(platformPublishes, 1)

  const retry = await notify(baseArgs)
  assert.equal(retry.status, 'confirmed')
  assert.equal(retry.operationId, first.operationId)
  assert.equal(sendCalls.length, before + 2, 'tool calls official send again with the same operationId')
  assert.equal(platformPublishes, 1, 'official operationId idempotency publishes only once')

  const changed = await notify({ ...baseArgs, content: '另一份脱敏摘要：内容已更新。' })
  assert.equal(changed.status, 'confirmed')
  assert.notEqual(changed.operationId, first.operationId, 'changed content gets a new operationId')
  assert.equal(platformPublishes, 2)

  const beforeNotAllowed = sendCalls.length
  const notAllowed = await notify({ summaryId: 'sum-2', chatId: 'oc_b', content: '不应发送到其他公司群。' })
  assert.equal(notAllowed.status, 'failed')
  assert.equal(notAllowed.code, 'chat_not_allowed')
  assert.equal(sendCalls.length, beforeNotAllowed)
  const secret = await notify({ summaryId: 'sum-secret', chatId: 'oc_a', content: '验证码：123456' })
  assert.equal(secret.status, 'failed')
  assert.equal(secret.code, 'invalid_content')
  assert.equal(JSON.stringify(secret).includes('123456'), false, 'rejected content is not echoed')
  assert.equal(sendCalls.length, beforeNotAllowed)

  bots.get('bot-aaaa1111').access.chats.push('oc_unadmitted')
  const unadmitted = await notify({ summaryId: 'sum-3', chatId: 'oc_unadmitted', content: '尚未被接纳的群。' })
  assert.equal(unadmitted.status, 'failed')
  assert.equal(unadmitted.code, 'chat_not_admitted')
  assert.equal(sendCalls.length, beforeNotAllowed)

  const crossCompany = await notify({ summaryId: 'sum-4', chatId: 'oc_a', content: 'B 公司不能发 A 公司群。' }, { id: 'dispatcher-second', session: { header: { cwd: secondDir } } })
  assert.equal(crossCompany.status, 'failed')
  assert.equal(crossCompany.code, 'chat_not_allowed')
  const secondBotSend = await notify({ summaryId: 'sum-5', chatId: 'oc_b', content: '第二家公司自己的摘要。' }, { id: 'dispatcher-second', session: { header: { cwd: secondDir } } })
  assert.equal(secondBotSend.status, 'confirmed')
  assert.equal(sendCalls.at(-1).chatKey, 'lark:cli_1122334455667788|oc_b')

  const thirdDir = path.join(f.root, 'third-company')
  fs.mkdirSync(path.join(thirdDir, '.company'), { recursive: true })
  fs.writeFileSync(path.join(thirdDir, '.company/company.json'), JSON.stringify({ name: '第三家公司', partner: { sessionId: 'boss-third' }, positions: [] }))
  const noBot = await notify({ summaryId: 'sum-6', chatId: 'oc_a', content: '未绑定机器人不能发。' }, { id: 'dispatcher-third', session: { header: { cwd: thirdDir } } })
  assert.equal(noBot.status, 'failed')
  assert.equal(noBot.code, 'bot_not_bound')
  const outsider = await notify({ summaryId: 'sum-7', chatId: 'oc_a', content: '外部会话不能发。' }, { id: 'outsider', session: { header: { cwd: os.tmpdir() } } })
  assert.equal(outsider.status, 'failed')
  assert.equal(outsider.code, 'company_scope')

  const savedIm = f.services.im
  f.services.im = undefined
  const noIm = await notify({ summaryId: 'sum-8', chatId: 'oc_a', content: '缺少官方 IM 服务。' })
  assert.equal(noIm.status, 'failed')
  assert.equal(noIm.code, 'im_unavailable')
  f.services.im = savedIm

  for (const [testMode, expected, code] of [['failed', 'failed', undefined], ['uncertain', 'uncertain', undefined], ['partial', 'uncertain', undefined], ['throw', 'uncertain', 'send_exception']]) {
    mode = testMode
    const result = await notify({ summaryId: `sum-${testMode}`, chatId: 'oc_a', content: `模式 ${testMode} 的摘要。` })
    assert.equal(result.status, expected, testMode)
    if (code) assert.equal(result.code, code)
    if (expected !== 'confirmed') assert.equal(/已发送（confirmed）/.test(result.summary), false)
    if (expected === 'uncertain') assert.match(result.summary, /不确定（uncertain）/)
  }
  mode = 'confirmed'

  fs.writeFileSync(path.join(f.dir, '.company/im-info.json'), JSON.stringify({ version: 1, channels: [{ name: '只观察群', mode: 'observe_only', chatId: 'oc_watch' }, { name: '外部群', mode: 'bot', chatId: 'oc_ext', external: true }] }))
  bots.get('bot-aaaa1111').access.chats.push('oc_watch')
  admitted.add('lark:cli_aabbccddeeff0011|oc_watch')
  const watch = await notify({ summaryId: 'sum-watch', chatId: 'oc_watch', content: '只观察群不得发送。' })
  assert.equal(watch.status, 'failed')
  assert.equal(watch.code, 'chat_observe_only')
  bots.get('bot-aaaa1111').access.chats.push('oc_ext')
  admitted.add('lark:cli_aabbccddeeff0011|oc_ext')
  const external = await notify({ summaryId: 'sum-ext', chatId: 'oc_ext', content: '外部群不得发送。' })
  assert.equal(external.status, 'failed')
  assert.equal(external.code, 'chat_external')
})

test('native DSH tool approvals appear in company state and the panel settles the exact pending request once', async t => {
  const f = fixture(t)
  const resolved = []
  const gateway = { pendingRemoteEvents: new Map(), settled: [] }
  gateway.settleRemoteEvent = (pending, outcome) => {
    gateway.pendingRemoteEvents.delete(pending.id)
    gateway.settled.push(outcome)
    pending.source?.resolve?.(outcome.value)
  }
  const pending = {
    id: 'gw-approval-1',
    frame: { event: 'approval/request', agentId: 'session-generic', request: { toolName: 'plugin_manager', reason: '允许本次操作使用 danger-full-access 权限：plugin_manager {...}' } },
    source: { resolve: value => resolved.push(value) },
  }
  gateway.pendingRemoteEvents.set(pending.id, pending)
  f.services.typertGateway = gateway
  const state = await f.api(null)
  assert.equal(state.status, 200)
  assert.equal(state.data.toolApprovals.length, 1)
  assert.deepEqual(state.data.toolApprovals[0], {
    id: 'tool-gw-approval-1', sessionId: 'session-generic', toolName: 'plugin_manager',
    reason: '允许本次操作使用 danger-full-access 权限：plugin_manager {...}',
    askedAt: state.data.toolApprovals[0].askedAt,
  })
  assert.equal((await f.api({ action: 'answer_tool_approval', approvalId: 'tool-gw-approval-1', decision: 'always' })).status, 400)
  assert.equal((await f.api({ action: 'answer_tool_approval', approvalId: 'tool-gw-approval-1', decision: 'allowed-once' }, 'guest')).status, 403)
  assert.equal(gateway.pendingRemoteEvents.size, 1, 'invalid and unauthorized answers change nothing')
  const allowed = await f.api({ action: 'answer_tool_approval', approvalId: 'tool-gw-approval-1', decision: 'allowed-once' })
  assert.equal(allowed.status, 200)
  assert.equal(allowed.data.outcome, 'allowed-once')
  assert.deepEqual(resolved, ['allowed-once'])
  assert.deepEqual(gateway.settled, [{ kind: 'result', value: 'allowed-once' }])
  assert.equal(gateway.pendingRemoteEvents.size, 0)
  assert.equal((await f.api(null)).data.toolApprovals.length, 0)
  assert.equal((await f.api({ action: 'answer_tool_approval', approvalId: 'tool-gw-approval-1', decision: 'allowed-once' })).status, 409)
})

const REPLY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const REPLY_IMAGE = { name: '回执截图.png', mediaType: 'image/png', data: REPLY_PNG }

function imageStore(services) {
  const saved = []
  services.attachments = {
    saveImage: async input => {
      const ref = { attachmentId: `att-${saved.length + 1}`, mediaType: input.mediaType, bytes: input.data.length, width: 1, height: 1, name: input.name }
      saved.push({ input, ref })
      return ref
    },
  }
  return saved
}

test('approval replies carry images into the asking session and company_answer can show them again', async t => {
  const f = fixture(t)
  const saved = imageStore(f.services)
  await f.call('ask', { question: '按截图确认这次改动？', scope: '界面验收 v1' })
  const ask = (await f.state()).asks[0]
  const result = await f.api({ action: 'answer_ask', askId: ask.id, answer: '按图里的红框处理', images: [REPLY_IMAGE] })
  assert.equal(result.status, 200)
  assert.equal(result.data.delivery, 'sent')
  assert.equal(saved.length, 1)
  assert.equal(saved[0].input.name, REPLY_IMAGE.name)
  assert.equal(saved[0].input.mediaType, 'image/png')
  assert.equal(f.prompts.length, 1)
  const request = f.prompts[0].request
  assert.equal(request.content.length, 2)
  assert.equal(request.content[1].type, 'image')
  assert.equal(request.content[1].mediaType, 'image/png')
  assert.equal(request.content[1].data, REPLY_PNG)
  assert.equal(request.content[1].name, REPLY_IMAGE.name)
  assert.match(request.content[0].text, /1 张图片/)
  assert.doesNotMatch(request.content[0].text, /按图里的红框处理|界面验收 v1/, 'answer text is not injected into the system notification')
  const fresh = await f.state()
  assert.equal(fresh.asks[0].answer, '按图里的红框处理')
  assert.equal(fresh.asks[0].attachments.length, 1)
  assert.equal(fresh.asks[0].attachments[0].attachmentId, 'att-1')
  assert.ok(!JSON.stringify(fresh.asks[0]).includes(REPLY_PNG), 'the ledger stores attachment references, not base64')
  assert.ok(!fs.readFileSync(f.file, 'utf8').includes(REPLY_PNG))
  assert.match(fresh.history.at(-1).text, /附 1 张图片/)
  const read = await f.tools.company_answer.execute({ id: ask.id }, { agent: { id: 'role' } })
  assert.equal(read.images.length, 1)
  assert.match(read.summary, /附 1 张图片/)
  assert.match(read.summary, /按图里的红框处理/)
  assert.deepEqual(f.tools.company_answer.output.render({ id: ask.id }, read), [
    { type: 'text', text: read.summary },
    { type: 'image', attachment: read.images[0] },
  ])
})

test('image-only approval replies work and option answers may carry images too', async t => {
  const f = fixture(t)
  imageStore(f.services)
  await f.call('ask', { question: '看截图选一个？', options: '同意|不同意' })
  let ask = (await f.state()).asks[0]
  let result = await f.api({ action: 'answer_ask', askId: ask.id, images: [REPLY_IMAGE] })
  assert.equal(result.status, 200)
  assert.equal(result.data.delivery, 'sent')
  assert.equal((await f.state()).asks[0].answer, '')
  assert.equal(f.prompts[0].request.content.length, 2)
  let read = await f.tools.company_answer.execute({ id: ask.id }, { agent: { id: 'role' } })
  assert.match(read.summary, /（仅附图片）/)
  assert.equal(read.images.length, 1)

  const second = fixture(t)
  imageStore(second.services)
  await second.call('ask', { question: '同意吗？', options: '同意|不同意' })
  ask = (await second.state()).asks[0]
  result = await second.api({ action: 'answer_ask', askId: ask.id, answer: '同意', option: true, images: [REPLY_IMAGE] })
  assert.equal(result.status, 200)
  assert.equal(second.prompts[0].request.content.length, 2)
  assert.equal(second.prompts[0].request.content[1].type, 'image')
  assert.equal((await second.state()).asks[0].answer, '同意')
})

test('approval reply image validation runs before the ask is marked answered', async t => {
  const f = fixture(t)
  await f.call('ask', { question: '确认？' })
  let ask = (await f.state()).asks[0]
  assert.equal((await f.api({ action: 'answer_ask', askId: ask.id })).status, 400)
  assert.equal((await f.api({ action: 'answer_ask', askId: ask.id, images: [{ ...REPLY_IMAGE, mediaType: 'image/svg+xml' }] })).status, 400)
  assert.equal((await f.api({ action: 'answer_ask', askId: ask.id, images: Array(10).fill(REPLY_IMAGE) })).status, 400)
  assert.equal((await f.api({ action: 'answer_ask', askId: ask.id, images: [{ ...REPLY_IMAGE, data: 'not-base64!' }] })).status, 400)
  assert.equal((await f.state()).asks[0].status, 'open')
  assert.equal(f.prompts.length, 0)
})

test('approval replies with images can fall back to a scheduled wake when the images were stored', async t => {
  const f = fixture(t)
  imageStore(f.services)
  await f.call('ask', { question: '确认？' })
  const ask = (await f.state()).asks[0]
  delete f.services.sessionController
  const result = await f.api({ action: 'answer_ask', askId: ask.id, images: [REPLY_IMAGE] })
  assert.equal(result.status, 200)
  assert.equal(result.data.delivery, 'scheduled')
  assert.equal(f.wakes.length, 1)
  assert.match(f.wakes[0].prompt, /company_answer/)
  assert.match(f.wakes[0].prompt, /附带图片/)
  const read = await f.tools.company_answer.execute({ id: ask.id }, { agent: { id: 'role' } })
  assert.equal(read.images.length, 1)

  const noStore = fixture(t)
  await noStore.call('ask', { question: '确认？' })
  const second = (await noStore.state()).asks[0]
  delete noStore.services.sessionController
  const failed = await noStore.api({ action: 'answer_ask', askId: second.id, images: [REPLY_IMAGE] })
  assert.equal(failed.status, 200)
  assert.equal(failed.data.delivery, 'failed')
  assert.equal((await noStore.state()).asks[0].attachments.length, 1)
  assert.equal((await noStore.state()).asks[0].attachments[0].attachmentId, undefined)
  assert.equal(noStore.wakes.length, 0)
})

test('approval reply images use the batch attachment API when it is available', async t => {
  const f = fixture(t)
  let batches = 0
  f.services.attachments = {
    saveImages: async inputs => {
      batches++
      return inputs.map((input, index) => ({ attachmentId: `batch-${index}`, mediaType: input.mediaType, bytes: input.data.length, width: 1, height: 1, name: input.name }))
    },
  }
  await f.call('ask', { question: '批量图？' })
  const ask = (await f.state()).asks[0]
  const result = await f.api({ action: 'answer_ask', askId: ask.id, answer: '看图', images: [REPLY_IMAGE] })
  assert.equal(result.status, 200)
  assert.equal(result.data.delivery, 'sent')
  assert.equal(batches, 1)
  assert.equal((await f.state()).asks[0].attachments[0].attachmentId, 'batch-0')
})
