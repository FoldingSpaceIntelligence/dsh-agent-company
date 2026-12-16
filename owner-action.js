import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createHash } from 'node:crypto'

// A reminder is a pointer, never a forwarded message, verification link, or approval.
export const delay = 5 * 60_000
const run = promisify(execFile)
const labels = { scan:'扫码验证', login:'登录或设备验证', access:'本人授权', manual:'本人操作' }
export function detectAction(value) {
  const request = String(value || '').replace(/```[\s\S]*?```/g,'').replace(/[*_`]/g,'').split(/[。！？!?\n]/).find(s =>
    !/^\s*>|无需|不必|不用|不要|暂不|已完成|已取消|不需要|已失效|之前|此前|已反馈|如果|是否|例如|已停止|已验证|已登录|已授权|不再/.test(s) &&
    /(?:请(?:你|您|用|在|先|直接|打开|登录|扫码|点击|到|从|去)|需要(?:你|您|老板|本人)|麻烦(?:你|您)|等待(?:你|老板)|在手机上打开后|[你您](?:现在|先)?(?:用手机)?(?=扫)).{0,50}(?:扫码|扫一下|扫一扫|扫描|二维码|验证链接|手机验证|完成验证|设备验证|登录|登陆|点[击按].{0,10}同意|手动操作|本人操作|短信验证|按提示走完|手动授权)|请(?:扫码|登录|在手机上授权)/.test(s))
  if (!request) return ''
  if (/二维码|扫码|扫一下|扫一扫|扫描|验证链接/.test(request)) return 'scan'
  if (/登录|登陆|手机|验证/.test(request)) return 'login'
  return /同意|授权/.test(request) ? 'access' : 'manual'
}

export function actionLabel(kind) { return Object.hasOwn(labels,kind) ? labels[kind] : labels.manual }
export function pendingFor(company, sessionId) {
  return company.asks.filter(a => a.status === 'open' && a.ownerSessionId === sessionId && a.ownerAction)
}
export function eligible(company, ask, now) {
  if (!company || company.paused || !company.autoContinue || company.needsHandoff || !ask?.ownerAction || ask.status !== 'open' || ask.reminder || ask.repliedAt) return false
  if (ask.commissionId && !company.commissions.some(c => c.id === ask.commissionId && ['blocked','active'].includes(c.status))) return false
  const age = now - Date.parse(ask.createdAt)
  return ask.reminderEnabled === true && age >= delay && age < 3600000 && /^ask-[a-z0-9-]{1,45}$/.test(ask.id)
}

// Private machine binding, never read a destination or executable from company content.
export function localRoute(root) {
  try {
    const file = path.join(os.homedir(),'.config/dsh-company/owner-reminder.json')
    const st = fs.lstatSync(file)
    if (!st.isFile() || st.mode & 0o077 || st.size > 2048 || st.uid !== process.getuid?.()) return
    const r = JSON.parse(fs.readFileSync(file,'utf8'))
    if (path.dirname(r.dir) !== root || fs.realpathSync(r.dir) !== r.dir || ![r.userId,r.sender].every(id => /^ou_[a-zA-Z0-9]+$/.test(id)) || r.userId === r.sender || !r.appId || !r.createdAt || !Number.isFinite(Date.parse(r.since))) return
    return r
  } catch { return undefined }
}

export function reminderArgs(route, ask) {
  const key = createHash('sha256').update(`${route.createdAt}:${ask.id}`).digest('hex').slice(0,40)
  const subject = /^ask-[a-z0-9-]{1,45}$/.test(ask.id) ? ask.id : ''
  const msg = `【Agent 公司 · 系统自动提醒】${actionLabel(ask.ownerAction)}已等待至少 5 分钟。请在 DeepSeek Harness → 公司运行 → 需要你拍板 查看 ${subject}，完成或遇到问题请在那里反馈。请勿在飞书发送密码或验证码。`
  return ['im','+messages-send','--as','user','--user-id',route.userId,'--idempotency-key',key,'--text',msg]
}
export async function sendReminder(route, ask, claim, execute = run) {
  const cli = path.join(os.homedir(),'.dsh/profiles/desktop/node_modules/@larksuite/cli/bin/lark-cli')
  const call = async args => JSON.parse((await execute(cli,args,{timeout:15000,maxBuffer:256*1024})).stdout)
  const status = await call(['auth','status','--json'])
  const user = status.identities?.user
  if (status.brand !== 'feishu' || status.appId !== route.appId || !user?.available || user.openId !== route.sender || !user.scope?.includes('im:message.send_as_user')) throw Error('identity unavailable')
  if (!claim()) return 'cancelled'
  const result = await call(reminderArgs(route,ask))
  return result.ok === true && !result.dry_run && result.identity === 'user' && result.data?.message_id ? 'sent' : 'unconfirmed'
}

// One local writer. Re-read and claim synchronously just before sending; a crash
// after dispatch must never trigger an unverified re-send on reload.
export async function dispatchDue({route,read,save,verify,send = sendReminder,now = Date.now}) {
  const load = () => {
    const c = read(route.dir)
    if (c?.createdAt === route.createdAt) return c
  }
  const snapshot = load()
  for (const ask of snapshot?.asks || []) {
    if (!(Date.parse(ask.createdAt) >= Date.parse(route.since)) || !eligible(snapshot,ask,now()) || !verify(snapshot,ask)) continue
    const update = (state,expected) => {
      const c = load(), a = c?.asks.find(item => item.id === ask.id)
      if (!a || a.createdAt !== ask.createdAt || a.reminder !== expected) return false
      if (!expected && (!eligible(c,a,now()) || !verify(c,a))) return false
      a.reminder = state
      a.reminderAt = new Date(now()).toISOString()
      save(c,a)
      return true
    }
    let claimed = false
    try {
      const result = await send(route,ask,() => (claimed = update('sending')))
      if (claimed) update(result,'sending')
    } catch { update('unconfirmed',claimed ? 'sending' : undefined) }
  }
}
