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

/**
 * A real verification entry, never just the word "login". Accepts a
 * verification URL, a device/user code field, or a QR image carried in
 * message/tool data. The value is inspected in memory only; callers must
 * never persist its raw text.
 */
export function hasVerificationArtifact(value) {
  let serialized = ''
  if (typeof value === 'string') serialized = value
  else {
    try { serialized = JSON.stringify(value) ?? '' } catch { serialized = '' }
  }
  if (serialized.length > 60000) serialized = serialized.slice(0, 60000)
  const flat = serialized.replace(/\\(["\\/])/g, '$1')
  const urls = flat.match(/https?:\/\/[^\s"'<>)]+/g) || []
  const verificationUrl = urls.some(url =>
    /(?:device|verification|verify|oauth|authorize|authen|qr|scan|login|user[_-]?code)/i.test(url) &&
    !/(?:docs?\.|developer\.|github\.|npmjs\.|marketplace|help\.|support\.|\/(?:docs?|help|support|developer|marketplace)\/)/i.test(url))
  if (verificationUrl) return true
  if (/(?:verification[_-]?(?:uri|url|link)|device[_-]?code|user[_-]?code|qr[_-]?code)\\?["']?\s*[:=]\s*\\?["']?[A-Za-z0-9_./:-]{3,}/i.test(serialized)) return true
  // An actual image/QR part can be the verification entry, but only a part
  // carried by this turn (not an arbitrary filename mention).
  try {
    const seen = new Set()
    const visit = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > 4 || seen.has(node)) return false
      seen.add(node)
      if (Array.isArray(node)) return node.some(item => visit(item, depth + 1))
      const type = String(node.type || '')
      if (/^(?:image|image_url|input_image|qr|qrcode)$/i.test(type)) return true
      if (/^image\//i.test(String(node.mediaType || node.mimeType || ''))) return true
      return ['content', 'parts', 'data', 'message', 'output', 'result'].some(key => visit(node[key], depth + 1))
    }
    if (visit(value, 0)) return true
  } catch { /* ignore malformed parts */ }
  return false
}

function directVerificationRequest(text) {
  const source = String(text || '').replace(/```[\s\S]*?```/g, '').replace(/[*_`]/g, '')
  const sentences = source.split(/[。！？!?\n]/).map(item => item.trim()).filter(Boolean)
  const direct = /(?:请(?:你|您)?(?:现在|立即|先用|直接)?|需要(?:你|您))(?:[^。！？!\n]{0,24})(?:扫码|扫一下|扫一扫|用手机扫|在手机上打开|打开(?:下方|以下|这个|此)?(?:验证|授权|登录)?(?:链接|网址|页面)|访问(?:下方|以下|这个)?(?:验证|授权|登录)?(?:链接|网址)|输入(?:设备码|验证码|验证代码|user[_-]?code)|点击(?:下方|以下|这个)?(?:验证|授权|登录)?链接|完成(?:设备|手机|短信)验证|按(?:以下|下方)链接)/i
  const request = sentences.find(sentence => direct.test(sentence) &&
    !/^\s*>|无需|不必|不用|不要|暂不|已完成|已取消|不需要|已失效|之前|此前|已反馈|如果|是否|例如|已停止|已验证|已登录|已授权|不再|尝试登录|重新登录|重新连接|重连|插件\s*(?:→|->|>)\s*飞书|官方插件页|DSH\s*[「『"']?插件/i.test(sentence))
  return request || ''
}

/**
 * Stricter than detectAction(): auto-fill (会话操作补登) may only fire when a
 * direct human-verification instruction is backed by a real entry artifact or
 * a tool signal from the same user turn.
 */
export function detectVerifiedAction(text, { parts = [], toolSignal = false } = {}) {
  const request = directVerificationRequest(text)
  if (!request) return ''
  if (!toolSignal && !hasVerificationArtifact(parts) && !hasVerificationArtifact(text)) return ''
  if (/扫码|扫一下|扫一扫|用手机扫|二维码/.test(request)) return 'scan'
  if (/登录|登陆|手机|验证|设备码|验证码|user[_-]?code/i.test(request)) return 'login'
  return /同意|授权/.test(request) ? 'access' : 'manual'
}

function normalizedVerificationText(value) {
  return String(value || '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/https?:\/\/[^\s"'<>)]+/g, ' ')
    .replace(/[A-Za-z0-9_./:-]{8,}/g, ' ')
    .replace(/\d{4,}/g, ' ')
    .toLowerCase()
    .replace(/[\s*_`「」『』"'：:，,。.!！?？()（）\[\]【】<>]/g, '')
    .slice(0, 400)
}

/** Hash only; never stores the request text, link or code in the ledger. */
export function autoAskFingerprint(sessionId, kind, value) {
  return createHash('sha256').update(`${sessionId}|${kind}|${normalizedVerificationText(value)}`).digest('hex').slice(0, 24)
}

/**
 * An automatic ask that is open, answered, withdrawn/expired or otherwise
 * already ended suppresses the same session + action + similar request, so a
 * dismissed reminder can never resurrect on the next reply. Legacy automatic
 * asks without a fingerprint suppress any repeat of the same session+action.
 */
export function priorAutoAsk(company, sessionId, kind, fingerprint, excludeId = '') {
  return (company?.asks || []).find(ask =>
    ask && ask.id !== excludeId &&
    ask.scope === '会话操作补登' &&
    ask.ownerSessionId === sessionId &&
    ask.ownerAction === kind &&
    (ask.status === 'open' || !ask.autoFingerprint || ask.autoFingerprint === fingerprint))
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
