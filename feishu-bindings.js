/**
 * Per-company Feishu bindings for Agent Company.
 *
 * This file stores references only: one shared Feishu user-account reference
 * and one company-owned official IM bot id. It never stores user tokens, app
 * secrets, bot secrets, verification codes or message content. Those remain in
 * the official DSH Feishu / IM connector stores.
 *
 * The bindings file is local to the installation and is deliberately outside
 * company ledgers/export packs.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'

export const DEFAULT_FEISHU_BINDINGS_PATH = path.join(os.homedir(), '.dsh', 'agent-company', 'feishu-bindings.json')
export const DEFAULT_FEISHU_ACCOUNT_REF = 'feishu-user:default'

export function resolveBindingsPath(explicit) {
  if (explicit) return path.resolve(explicit)
  if (process.env.DSH_AGENT_COMPANY_FEISHU_BINDINGS) return path.resolve(process.env.DSH_AGENT_COMPANY_FEISHU_BINDINGS)
  return DEFAULT_FEISHU_BINDINGS_PATH
}

export function fileFromConfig(config) {
  const explicit = typeof config?.feishuBindingsFile === 'string' && config.feishuBindingsFile.trim()
    ? config.feishuBindingsFile.trim()
    : ''
  return resolveBindingsPath(explicit)
}

export function emptyBindings() {
  return { version: 1, companies: {} }
}

export function companyKey(dir) {
  return createHash('sha256').update(path.resolve(String(dir))).digest('hex').slice(0, 16)
}

function cleanText(value, max = 240) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function cleanAccount(account) {
  if (!account || typeof account !== 'object') return undefined
  const accountRef = cleanText(account.accountRef, 120)
  if (!/^feishu-user:[a-zA-Z0-9._-]+$/.test(accountRef)) return undefined
  return { accountRef, boundAt: cleanText(account.boundAt, 40) }
}

function cleanBot(bot) {
  if (!bot || typeof bot !== 'object') return undefined
  const botId = cleanText(bot.botId, 200)
  if (!/^bot-[a-zA-Z0-9_-]+$/.test(botId)) return undefined
  return {
    botId,
    label: cleanText(bot.label, 160),
    boundAt: cleanText(bot.boundAt, 40),
  }
}

function cleanRoleId(value) {
  const roleId = cleanText(value, 120)
  return /^(partner|efficiency|[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,119})$/.test(roleId) ? roleId : ''
}

function cleanRoleBots(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const result = {}
  for (const [rawRoleId, rawBot] of Object.entries(value)) {
    const roleId = cleanRoleId(rawRoleId)
    const bot = cleanBot(rawBot)
    if (roleId && roleId !== 'partner' && bot) result[roleId] = bot
  }
  return Object.keys(result).length ? result : undefined
}

function cleanRoute(route) {
  if (!route || typeof route !== 'object') return undefined
  return { enabled: route.enabled === true, updatedAt: cleanText(route.updatedAt, 40) }
}

function cleanRecord(record) {
  if (!record || typeof record !== 'object') return undefined
  const account = cleanAccount(record.account)
  const bot = cleanBot(record.bot)
  const roleBots = cleanRoleBots(record.roleBots)
  if (!account && !bot && !roleBots) return undefined
  const route = (bot || roleBots) ? cleanRoute(record.route) : undefined
  const companyDir = cleanText(record.companyDir, 4096)
  return {
    ...(companyDir ? { companyDir } : {}),
    ...(account ? { account } : {}),
    ...(bot ? { bot } : {}),
    ...(roleBots ? { roleBots } : {}),
    ...(route ? { route } : {}),
    updatedAt: cleanText(record.updatedAt, 40),
  }
}

/** Read only the whitelisted non-secret fields; malformed files fall back to empty. */
export function loadBindings(file = resolveBindingsPath()) {
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!raw || raw.version !== 1 || !raw.companies || typeof raw.companies !== 'object' || Array.isArray(raw.companies)) {
      return emptyBindings()
    }
    const companies = {}
    for (const [key, value] of Object.entries(raw.companies)) {
      if (!/^[0-9a-f]{16}$/.test(key)) continue
      const record = cleanRecord(value)
      if (record) companies[key] = record
    }
    return { version: 1, companies }
  } catch {
    return emptyBindings()
  }
}

export function saveBindings(data, file = resolveBindingsPath()) {
  const directory = path.dirname(file)
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 })
  try { fs.chmodSync(directory, 0o700) } catch { /* best effort */ }
  const clean = { version: 1, companies: {} }
  for (const [key, value] of Object.entries(data?.companies || {})) {
    if (!/^[0-9a-f]{16}$/.test(key)) continue
    const record = cleanRecord(value)
    if (record) clean.companies[key] = record
  }
  const temporary = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    fs.writeFileSync(temporary, `${JSON.stringify(clean, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
    fs.renameSync(temporary, file)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch { /* best effort */ }
    throw error
  }
  return file
}

export function bindingFor(data, dir) {
  return data?.companies?.[companyKey(dir)] || null
}

function copyBindings(data) {
  return {
    version: 1,
    companies: Object.fromEntries(Object.entries(data?.companies || {}).map(([key, value]) => [key, {
      ...value,
      ...(value.account ? { account: { ...value.account } } : {}),
      ...(value.bot ? { bot: { ...value.bot } } : {}),
      ...(value.roleBots ? { roleBots: Object.fromEntries(Object.entries(value.roleBots).map(([roleId, bot]) => [roleId, { ...bot }])) } : {}),
      ...(value.route ? { route: { ...value.route } } : {}),
    }])),
  }
}

function pruneEmpty(record) {
  if (!record) return null
  if (!record.account && !record.bot && !Object.keys(record.roleBots || {}).length) return null
  return record
}

/** All role-bound official bots, with the legacy company.bot kept as the partner bot. */
export function roleBotEntries(record) {
  const result = {}
  if (record?.bot?.botId) result.partner = record.bot
  for (const [roleId, bot] of Object.entries(record?.roleBots || {})) {
    if (roleId !== 'partner' && bot?.botId) result[roleId] = bot
  }
  return result
}

export function roleBotFor(record, roleId) {
  return roleBotEntries(record)[cleanRoleId(roleId)] || null
}

/** Find which company and role currently owns one official bot. */
export function botOwner(data, botId) {
  for (const [key, record] of Object.entries(data?.companies || {})) {
    for (const [roleId, bot] of Object.entries(roleBotEntries(record))) {
      if (bot.botId === botId) return { key, record, roleId, bot }
    }
  }
  return null
}

/** Bind a company to a shared user-account reference. Multiple companies may share one ref. */
export function bindAccount(data, dir, accountRef = DEFAULT_FEISHU_ACCOUNT_REF, at = new Date().toISOString()) {
  if (!/^feishu-user:[a-zA-Z0-9._-]+$/.test(accountRef)) throw new Error('飞书账号引用格式无效')
  const next = copyBindings(data)
  const key = companyKey(dir)
  const record = next.companies[key] || { companyDir: path.resolve(String(dir)) }
  record.companyDir = path.resolve(String(dir))
  record.account = { accountRef, boundAt: at }
  record.updatedAt = at
  next.companies[key] = record
  return { data: next, record }
}

export function unbindAccount(data, dir, at = new Date().toISOString()) {
  const next = copyBindings(data)
  const key = companyKey(dir)
  const record = next.companies[key]
  if (!record) return { data: next, changed: false }
  delete record.account
  const kept = pruneEmpty(record)
  if (!kept) delete next.companies[key]
  else next.companies[key] = { ...kept, updatedAt: at }
  return { data: next, changed: true }
}

/**
 * Bind a company to one official IM bot. A bot may belong to at most one
 * company; the conflict error carries the other company's directory so the
 * server can display its name without exposing it in the renderer API.
 */
export function bindBot(data, dir, bot, at = new Date().toISOString()) {
  const clean = cleanBot(bot)
  if (!clean || !clean.botId) throw new Error('机器人引用格式无效')
  const key = companyKey(dir)
  const next = copyBindings(data)
  const owner = botOwner(next, clean.botId)
  if (owner && (owner.key !== key || owner.roleId !== 'partner')) {
    const error = new Error(owner.key === key
      ? '该机器人已绑定到本公司的其他角色；一个机器人只能绑定一个角色。'
      : '该机器人已绑定到其他公司；一个机器人只能绑定一家公司。')
    error.code = 'BOT_CONFLICT'
    error.conflictDir = owner.record.companyDir || ''
    throw error
  }
  const record = next.companies[key] || { companyDir: path.resolve(String(dir)) }
  record.companyDir = path.resolve(String(dir))
  if (record.bot?.botId !== clean.botId) delete record.route
  record.bot = { ...clean, boundAt: at }
  record.updatedAt = at
  next.companies[key] = record
  return { data: next, record }
}

/**
 * Bind one role's dedicated bot. The business partner keeps using the legacy
 * `bot` slot so existing installations migrate without rewriting their file.
 */
export function bindRoleBot(data, dir, roleId, bot, at = new Date().toISOString()) {
  const role = cleanRoleId(roleId)
  if (!role) throw new Error('角色 ID 无效')
  if (role === 'partner') return bindBot(data, dir, bot, at)
  const clean = cleanBot(bot)
  if (!clean || !clean.botId) throw new Error('机器人引用格式无效')
  const key = companyKey(dir)
  const next = copyBindings(data)
  const owner = botOwner(next, clean.botId)
  if (owner && (owner.key !== key || owner.roleId !== role)) {
    const error = new Error(owner.key === key
      ? '该机器人已绑定到本公司的其他角色；一个机器人只能绑定一个角色。'
      : '该机器人已绑定到其他公司；一个机器人只能绑定一家公司。')
    error.code = 'BOT_CONFLICT'
    error.conflictDir = owner.record.companyDir || ''
    throw error
  }
  const record = next.companies[key] || { companyDir: path.resolve(String(dir)) }
  record.companyDir = path.resolve(String(dir))
  record.roleBots = { ...(record.roleBots || {}), [role]: { ...clean, boundAt: at } }
  record.updatedAt = at
  next.companies[key] = record
  return { data: next, record }
}

/** Remove one role's reference. The company route is dropped only when its last bot is gone. */
export function unbindRoleBot(data, dir, roleId, at = new Date().toISOString()) {
  const role = cleanRoleId(roleId)
  if (!role) throw new Error('角色 ID 无效')
  const next = copyBindings(data)
  const key = companyKey(dir)
  const record = next.companies[key]
  if (!record) return { data: next, changed: false }
  let changed = false
  if (role === 'partner' && record.bot) { delete record.bot; changed = true }
  if (record.roleBots?.[role]) { delete record.roleBots[role]; changed = true }
  if (!changed) return { data: next, changed: false }
  if (!record.bot && !Object.keys(record.roleBots || {}).length) delete record.route
  if (record.roleBots && !Object.keys(record.roleBots).length) delete record.roleBots
  const kept = pruneEmpty(record)
  if (!kept) delete next.companies[key]
  else next.companies[key] = { ...kept, updatedAt: at }
  return { data: next, changed: true }
}

export function unbindBot(data, dir, at = new Date().toISOString()) {
  const next = copyBindings(data)
  const key = companyKey(dir)
  const record = next.companies[key]
  if (!record) return { data: next, changed: false }
  delete record.bot
  delete record.route
  const kept = pruneEmpty(record)
  if (!kept) delete next.companies[key]
  else next.companies[key] = { ...kept, updatedAt: at }
  return { data: next, changed: true }
}

/** Enable or disable live routing for a company's already-bound official bot. */
export function setBotRoute(data, dir, enabled, at = new Date().toISOString()) {
  const key = companyKey(dir)
  const record = data?.companies?.[key]
  if (!Object.keys(roleBotEntries(record)).length) throw new Error('请先为本公司至少一个角色绑定专属机器人，再启用实时路由')
  const next = copyBindings(data)
  next.companies[key] = { ...record, route: { enabled: enabled === true, updatedAt: at }, updatedAt: at }
  return { data: next, record: next.companies[key] }
}

export function sharedAccountCount(data, accountRef) {
  if (!accountRef) return 0
  return Object.values(data?.companies || {}).filter(record => record.account?.accountRef === accountRef).length
}

/** Only a short suffix of the application id is safe to display. */
export function maskAppId(appId) {
  const value = typeof appId === 'string' ? appId.trim() : ''
  if (!value) return ''
  if (value.length <= 4) return '••••'
  return `••••${value.slice(-4)}`
}
