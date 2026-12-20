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
