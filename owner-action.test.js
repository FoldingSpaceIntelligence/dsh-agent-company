import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detectAction, detectVerifiedAction, hasVerificationArtifact, autoAskFingerprint, priorAutoAsk, delay, dispatchDue, eligible, reminderArgs, sendReminder} from './owner-action.js'

const at = '2026-12-15T03:00:00Z', now=Date.parse(at)+delay
const route={dir:'mock',createdAt:at,since:at,userId:'recipient',appId:'mock',sender:'sender'}
const ask={id:'ask-a',createdAt:at,ownerAction:'scan',reminderEnabled:true,status:'open',question:'private'}
const c={createdAt:at,autoContinue:true,asks:[ask]}
test('direct requests only, no secrets copied',()=>{
  for(const input of ['请你用手机扫一下','你扫一下','请扫码验证']) assert.equal(detectAction(input),'scan')
  for(const input of ['不需要你扫码','之前请你登录的流程已停止','> 请你扫码','如果需要你登录我会登记']) assert.equal(detectAction(input),'')
  const args=reminderArgs(route,ask)
  assert.equal(args.includes('--user-id'),true);assert.doesNotMatch(args.at(-1),/private|http/)
  assert.match(args.at(-1),/系统自动提醒/)
})
test('wait five minutes, no stale, paused, replied, ended or unbound sends',()=>{
  assert.equal(eligible(c,ask,now-1),false);assert.equal(eligible(c,ask,now),true)
  assert.equal(eligible(c,ask,now+3600000),false)
  for(const flags of [{autoContinue:false},{paused:true},{needsHandoff:true}]) assert.equal(eligible({...c,...flags},ask,now),false)
  for(const flags of [{commissionId:'missing'},{status:'answered'},{repliedAt:at},{reminderEnabled:false}]) assert.equal(eligible({...c,commissions:[]},{...ask,...flags},now),false)
})
test('race, late answer and uncertain delivery never trigger repeated sends',async()=>{
  for(const scenario of ['old','success','timeout','reply','unbound']) {
    let state=structuredClone(c),calls=0
    const run=()=>dispatchDue({route:scenario==='old'?{...route,since:new Date(now).toISOString()}:route,read:()=>structuredClone(state),save:v=>{state=v},verify:()=>scenario!=='unbound',now:()=>now,
      send:async(_,a,claim)=>{await Promise.resolve();if(scenario==='reply') state.asks[0].status='answered';if(!claim()) return 'cancelled';calls++;if(scenario==='timeout') throw Error('timeout');return 'sent'}})
    await Promise.all([run(),run()]);await run()
    assert.equal(calls,['success','timeout'].includes(scenario)?1:0)
    if(calls) assert.equal(state.asks[0].reminder,scenario==='success'?'sent':'unconfirmed')
  }
})
test('authenticate before claiming; dry run is never a receipt',async()=>{
  const auth={brand:'feishu',appId:'mock',identities:{user:{openId:'sender',available:true,scope:['im:message.send_as_user']}}}
  let claimed=0
  const call=r=>sendReminder(r,ask,()=>++claimed,async(_,args)=>({stdout:JSON.stringify(args[0]==='auth'?auth:{ok:true,dry_run:true,identity:'user',data:{message_id:'mock'}})}))
  await assert.rejects(call({...route,sender:'other'}));assert.equal(claimed,0)
  assert.equal(await call(route),'unconfirmed');assert.equal(claimed,1)
})

test('auto-fill requires a verifiable entry or tool signal, not ordinary login guidance', () => {
  const url = 'https://accounts.feishu.cn/oauth/v1/device/verify?code=ABCD1234'
  for (const text of [
    '请直接到 DSH「插件 → 飞书」页面尝试登录',
    '请到官方插件页尝试登录，或使用官方页面完成连接',
    '需要你重新登录飞书；请到插件页重连',
    '无需扫码，请勿操作',
  ]) {
    assert.equal(detectVerifiedAction(text, { toolSignal: true }), '', text)
  }
  assert.equal(detectVerifiedAction('请用手机扫码完成登录'), '', 'plain text with no entry must not auto-fill')
  assert.equal(detectVerifiedAction('请用手机扫码完成登录', { toolSignal: true }), 'scan')
  assert.equal(detectVerifiedAction('请用手机扫码完成登录', { parts: [{ type: 'text', text: `入口：${url}` }] }), 'scan')
  assert.equal(detectVerifiedAction('请打开以下验证链接', { parts: [{ type: 'text', text: url }] }), 'login')
  assert.equal(detectVerifiedAction('请用手机扫码', { parts: [{ type: 'text', text: '二维码图片如下' }, { type: 'image', mediaType: 'image/png' }] }), 'scan')
  assert.equal(hasVerificationArtifact({ type: 'text', text: '请到 DSH 插件页登录' }), false)
  assert.equal(hasVerificationArtifact({ type: 'tool-result', output: JSON.stringify({ verification_uri: url, user_code: 'ABCD-EFGH' }) }), true)
  assert.equal(hasVerificationArtifact('docs https://example.com/docs/login-guide'), false, 'ordinary docs links are not verification entries')
})

test('auto-fill fingerprint is stable across new links/codes and prior ended asks suppress resurrection', () => {
  const a = autoAskFingerprint('session-a', 'scan', '请用手机扫码完成登录\n链接：https://accounts.feishu.cn/oauth/v1/device/verify?code=FIRST')
  const b = autoAskFingerprint('session-a', 'scan', '请用手机扫码完成登录\n链接：https://accounts.feishu.cn/oauth/v1/device/verify?code=SECOND')
  assert.equal(a, b)
  assert.notEqual(a, autoAskFingerprint('session-b', 'scan', '请用手机扫码完成登录'))
  assert.match(a, /^[0-9a-f]{24}$/)
  const base = { scope: '会话操作补登', ownerSessionId: 'session-a', ownerAction: 'scan' }
  for (const status of ['open', 'answered', 'withdrawn', 'expired']) {
    const company = { asks: [{ id: 'ask-old', ...base, status, autoFingerprint: a }] }
    assert.equal(priorAutoAsk(company, 'session-a', 'scan', a)?.id, 'ask-old', status)
  }
  assert.equal(priorAutoAsk({ asks: [{ id: 'ask-old', ...base, status: 'withdrawn', autoFingerprint: 'different' }] }, 'session-a', 'scan', a), undefined)
  assert.equal(priorAutoAsk({ asks: [{ id: 'ask-old', ...base, status: 'withdrawn' }] }, 'session-a', 'scan', a)?.id, 'ask-old', 'legacy auto ask without fingerprint still suppresses same action')
  assert.equal(priorAutoAsk({ asks: [{ id: 'ask-manual', scope: 'account', ownerSessionId: 'session-a', ownerAction: 'scan', status: 'withdrawn' }] }, 'session-a', 'scan', a), undefined, 'manual asks never suppress auto-fill logic')
  assert.equal(priorAutoAsk({ asks: [{ id: 'ask-old', ...base, status: 'withdrawn', autoFingerprint: a }] }, 'session-a', 'scan', a, 'ask-old'), undefined)
})
