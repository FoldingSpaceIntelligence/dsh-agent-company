/**
 * Read-only Feishu account helpers.
 *
 * Login, bot provisioning and message transport belong to the official DSH
 * Feishu / IM plugins. Agent Company only reads the default account's safe
 * status to explain whether a company can bind it. No live bridge runs here.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

const REQUIRED_USER_SCOPES = ['im:message:readonly', 'im:message.send_as_user', 'im:message.group_msg:get_as_user']

export function findLarkCli(explicit) {
  const candidates = []
  if (explicit) candidates.push(explicit)
  if (process.env.DSH_LARK_CLI) candidates.push(process.env.DSH_LARK_CLI)
  const profiles = path.join(os.homedir(), '.dsh', 'profiles')
  try {
    for (const name of fs.readdirSync(profiles)) {
      candidates.push(path.join(profiles, name, 'node_modules', '@larksuite', 'cli', 'bin', 'lark-cli'))
    }
  } catch { /* optional discovery */ }
  try {
    for (const name of fs.readdirSync(path.join(os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', '@larksuite', 'cli', 'bin'))) {
      if (name === 'lark-cli') candidates.push(path.join(os.homedir(), '.dsh', 'profiles', 'desktop', 'node_modules', '@larksuite', 'cli', 'bin', name))
    }
  } catch { /* optional discovery */ }
  return candidates.find(candidate => path.isAbsolute(candidate) && fs.existsSync(candidate)) || ''
}

/** Run a short lark-cli read command and parse its JSON; never prints raw auth output. */
export function runLarkJson(larkCli, args, timeoutMs = 20000) {
  return new Promise(resolve => {
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = value => { if (!settled) { settled = true; resolve(value) } }
    try {
      const child = spawn(larkCli, args, { env: { ...process.env, LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1', LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1' } })
      const timer = setTimeout(() => { try { child.kill('SIGTERM') } catch {} finish({ ok: false, error: 'timeout' }) }, timeoutMs)
      timer.unref?.()
      child.stdout.setEncoding('utf8')
      child.stderr.setEncoding('utf8')
      child.stdout.on('data', chunk => { stdout = (stdout + chunk).slice(-500000) })
      child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-20000) })
      child.on('error', error => { clearTimeout(timer); finish({ ok: false, error: String(error?.message || error).slice(0, 200) }) })
      child.on('close', code => {
        clearTimeout(timer)
        try {
          const parsed = JSON.parse(stdout)
          finish({ ...parsed, exitCode: code })
        } catch { finish({ ok: false, error: `lark-cli exit ${code}: ${stderr.slice(-300)}` }) }
      })
    } catch (error) { finish({ ok: false, error: String(error?.message || error).slice(0, 200) }) }
  })
}

/** Normalize only safe, useful auth facts; never expose access tokens or full scopes. */
export async function getFeishuAuthStatus(larkCli) {
  if (!larkCli) return { available: false, authorized: false, summary: '未找到 lark-cli；需先安装/启用 DSH 飞书插件。' }
  const raw = await runLarkJson(larkCli, ['auth', 'status', '--json', '--verify'])
  if (raw?.ok === false) return { available: true, authorized: false, appId: raw.appId || '', error: raw.error?.message || raw.error || 'auth status failed' }
  const identities = raw.identities || {}
  const user = identities.user || {}, bot = identities.bot || {}
  const userScopes = String(user.scope || '').split(/\s+/).filter(Boolean)
  const missing = REQUIRED_USER_SCOPES.filter(scope => !userScopes.includes(scope))
  return {
    available: true,
    authorized: Boolean(user.available !== false && user.verified !== false && raw.verified !== false),
    verified: raw.verified === true,
    appId: raw.appId || '',
    userReady: user.status === 'ready' && user.available !== false && user.verified !== false,
    botReady: bot.status === 'ready' && bot.available !== false && bot.verified !== false,
    userName: user.userName || '', userOpenId: user.openId || '',
    botName: bot.appName || '', botOpenId: bot.openId || '',
    scopeCount: userScopes.length, missingScopes: missing,
  }
}

/**
 * Read all members of a group with the already-authorized Feishu user CLI.
 * This is a read-only fallback for mention resolution when the company bot's
 * own tenant token cannot list chat members. It returns both human and bot
 * members; only names/ids are retained, never raw CLI output or tokens.
 */
export async function readChatMembersViaCli(chatId, larkCli = findLarkCli()) {
  if (!larkCli) return { ok: false, error: '未找到 lark-cli；需先启用 DSH 飞书插件' }
  if (!/^oc_[A-Za-z0-9_-]+$/.test(String(chatId || ''))) return { ok: false, error: '会话标识不可用' }
  const raw = await runLarkJson(larkCli, [
    'im', '+chat-members-list', '--chat-id', chatId, '--member-types', 'user,bot', '--member-id-type', 'union_id', '--page-all', '--format', 'json',
  ])
  const data = raw?.data
  if (raw?.ok !== true || !data || !Array.isArray(data.users) || !Array.isArray(data.bots) || data.has_more === true
    || (Array.isArray(data.truncations) && data.truncations.length)) {
    return { ok: false, error: String(raw?.error?.message || raw?.error || 'lark-cli 无法完整读取群成员').slice(0, 160) }
  }
  const members = []
  for (const user of data.users) {
    const id = typeof user?.member_id === 'string' ? user.member_id.trim() : ''
    if (id) members.push({ id, name: typeof user.name === 'string' ? user.name : '' })
  }
  for (const bot of data.bots) {
    const id = typeof bot?.member_id === 'string' ? bot.member_id.trim() : ''
    if (id) members.push({ id, name: typeof bot.name === 'string' ? bot.name : '', isBot: true })
  }
  return { ok: true, idType: 'union_id', members }
}
