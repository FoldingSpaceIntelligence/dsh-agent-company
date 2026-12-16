#!/usr/bin/env node
/**
 * Publish the version already committed in this checkout into the DSH plugin index.
 *
 * Flow: version/files already changed and committed -> this script validates the
 * version labels, runs tests, commits the version tag, pushes to GitHub, appends
 * this exact Git commit to index.json, validates the index with DSH's format-1
 * parser when available, and pushes the index commit.
 *
 * It never touches company data. The DSH update button (not this script) pulls
 * the new commit into the running plugin.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseVersion } from '../updater.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export class ReleaseError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ReleaseError'
  }
}

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), 'utf8')
}

/** Check that every current-version label points at the package version. */
export function checkVersionConsistency(root, version) {
  const at = relative => fs.readFileSync(path.join(root, relative), 'utf8')
  const problems = []
  if (!at('client.js').includes(`const clientVersion='${version}'`)) problems.push(`client.js clientVersion 不是 ${version}`)
  if (!at('docs/DETAIL.md').startsWith(`# Agent 公司 v${version}\n`)) problems.push(`docs/DETAIL.md 标题不是 v${version}`)
  if (!at('docs/DESIGN.md').startsWith(`# v${version} `)) problems.push(`docs/DESIGN.md 标题不是 v${version}`)
  if (!at('README.md').includes(`v${version}`)) problems.push(`README.md 没有提到 v${version}`)
  return problems
}

/** Build one format-1 index version record from the manifest and the tagged Git commit. */
export function createIndexEntry(manifest, commit, publishTimestamp) {
  if (!parseVersion(manifest.version)) throw new ReleaseError(`package.json version 不是有效 SemVer：${manifest.version}`)
  if (!/^[0-9a-f]{40}$/.test(String(commit))) throw new ReleaseError('source.commit 必须是 40 位小写 Git 提交 SHA')
  const repository = String(manifest.repository?.url || '').replace(/^git\+/, '').replace(/\.git$/, '')
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(repository)) throw new ReleaseError(`package.json repository.url 不是 GitHub 仓库：${repository}`)
  if (typeof manifest.engines?.dsh !== 'string' || !manifest.engines.dsh.trim()) throw new ReleaseError('package.json 缺少 engines.dsh')
  const record = {
    version: manifest.version,
    publishTimestamp: Math.floor(Number(publishTimestamp)),
    source: { type: 'git', url: repository, commit },
    engines: { dsh: manifest.engines.dsh },
  }
  if (!Number.isFinite(record.publishTimestamp)) throw new ReleaseError('publishTimestamp 无效')
  return record
}

/**
 * Return a copy of the index with this version added at the front.
 * Re-running for the same version and commit is a no-op; the same version on a
 * different commit is refused because clients identify versions by SemVer.
 */
export function addVersionToIndex(index, entry, packageName) {
  if (!index || index.format !== 1 || !Array.isArray(index.plugins)) throw new ReleaseError('index.json 不是 format 1')
  const next = JSON.parse(JSON.stringify(index))
  const plugin = next.plugins.find(item => item?.name === packageName)
  if (!plugin) throw new ReleaseError(`index.json 没有插件 ${packageName}`)
  if (!Array.isArray(plugin.versions)) throw new ReleaseError('index.json 插件缺少 versions')
  const existing = plugin.versions.find(item => item?.version === entry.version)
  if (existing) {
    if (JSON.stringify(existing.source) !== JSON.stringify(entry.source)) {
      throw new ReleaseError(`index.json 已存在 ${entry.version} 但指向不同提交；请先提升版本号，不要覆盖已发布版本`)
    }
    return { index: next, added: false }
  }
  plugin.versions = [entry, ...plugin.versions]
  return { index: next, added: true }
}

function normalizeGitUrl(value) {
  return String(value || '').trim()
    .replace(/^git\+/, '')
    .replace(/^ssh:\/\/git@([^/]+)\//, 'https://$1/')
    .replace(/^git@([^:]+):/, 'https://$1/')
    .replace(/\.git$/, '')
    .replace(/\/$/, '')
}

function git(args) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new ReleaseError(`git ${args.join(' ')} 失败：${String(result.stderr || result.stdout || '').trim().slice(0, 600)}`)
  }
  return String(result.stdout || '').trim()
}

function gitStatus(args) {
  return spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
}

function runTests() {
  const files = fs.readdirSync(ROOT).filter(name => name.endsWith('.test.js')).sort()
  const result = spawnSync(process.execPath, ['--test', ...files], {
    cwd: ROOT, stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: process.env.ELECTRON_RUN_AS_NODE || '1' },
  })
  if (result.status !== 0) throw new ReleaseError('测试未通过，未修改 / 推送任何内容')
}

/** Validate with the format-1 parser shipped with DSH when this checkout can resolve it. */
export async function validateWithDshParser(index, indexUrl) {
  if (!process.env.DSH_INSTALL_DIR) return { validated: false, reason: '未设置 DSH_INSTALL_DIR' }
  let modulePath
  try {
    const require = createRequire(import.meta.url)
    modulePath = require.resolve('@deepseek-ai/dsh-plugin-market-index', { paths: [process.env.DSH_INSTALL_DIR] })
  } catch {
    return { validated: false, reason: '当前环境找不到 @deepseek-ai/dsh-plugin-market-index' }
  }
  const parser = await import(pathToFileURL(modulePath).href)
  try {
    const parsed = parser.parseMarketIndex(index, indexUrl)
    return { validated: true, versions: parsed.plugins[0]?.versions.map(item => item.version) || [] }
  } catch (error) {
    throw new ReleaseError(`DSH 索引校验失败：${String(error?.message || error)}`)
  }
}

function printHelp() {
  process.stdout.write([
    '用法：node scripts/release.mjs [--push] [--skip-tests]',
    '',
    '默认只校验版本与索引并运行测试，不写入文件、不推送。',
    '--push      创建/推送版本 tag 与 main，提交并推送 index.json 的新版本记录。',
    '--skip-tests 跳过测试（不推荐）。',
    '',
    '前置：已在本地修改版本号与文档并提交到 main（工作区干净），origin 指向发布仓库。',
    '',
  ].join('\n'))
}

async function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) { printHelp(); return }
  const unknown = argv.filter(arg => !['--push', '--skip-tests'].includes(arg))
  if (unknown.length) throw new ReleaseError(`未知参数：${unknown.join(' ')}（使用 --help）`)
  const push = argv.includes('--push')
  const skipTests = argv.includes('--skip-tests')

  const manifest = JSON.parse(read('package.json'))
  const version = manifest.version
  if (!parseVersion(version)) throw new ReleaseError(`package.json version 无效：${version}`)
  const problems = checkVersionConsistency(ROOT, version)
  if (problems.length) throw new ReleaseError(`版本标签不一致：\n- ${problems.join('\n- ')}`)
  if (git(['status', '--porcelain'])) throw new ReleaseError('工作区有未提交修改；先 commit（只允许干净的发布提交），脚本不会碰脏工作区')
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'])
  if (branch !== 'main') throw new ReleaseError(`当前分支是 ${branch}，请在 main 上发布`)

  const expectedRepository = normalizeGitUrl(manifest.repository?.url)
  const origin = normalizeGitUrl(git(['remote', 'get-url', 'origin']))
  if (origin !== expectedRepository) throw new ReleaseError(`origin=${origin} 不是 package.json 的发布仓库 ${expectedRepository}`)

  if (!skipTests) runTests()

  // The version tag identifies the source commit. The index commit that follows
  // is intentionally untagged and only changes index.json.
  const tag = `v${version}`
  const tagLookup = gitStatus(['rev-parse', '-q', '--verify', `refs/tags/${tag}^{commit}`])
  const head = git(['rev-parse', 'HEAD'])
  const sourceSha = tagLookup.status === 0 ? String(tagLookup.stdout).trim() : head
  const taggedManifest = JSON.parse(git(['show', `${sourceSha}:package.json`]))
  if (taggedManifest.version !== version) throw new ReleaseError(`${tag} 指向提交的 package.json 版本是 ${taggedManifest.version}，不是 ${version}`)
  if (sourceSha !== head) {
    const changed = git(['diff', '--name-only', `${sourceSha}..${head}`]).split('\n').filter(Boolean)
    if (changed.some(file => file !== 'index.json')) throw new ReleaseError(`版本 tag 之后 main 还有非 index.json 的提交：${changed.join(', ')}；请提升版本号后重新提交`)
  }

  const indexUrl = `https://github.com/${expectedRepository.split('github.com/')[1]}`
  const index = JSON.parse(read('index.json'))
  const entry = createIndexEntry({ ...manifest, repository: { url: expectedRepository } }, sourceSha, Math.floor(Date.now() / 1000))
  const { index: nextIndex, added } = addVersionToIndex(index, entry, manifest.name)
  const parserResult = await validateWithDshParser(nextIndex, indexUrl)

  process.stdout.write(`版本 ${version}；源码提交 ${sourceSha}；索引 ${added ? '将新增' : '已包含'}该版本。\n`)
  if (parserResult.validated) process.stdout.write(`DSH format-1 校验通过；索引版本：${parserResult.versions.join(', ')}\n`)
  else process.stdout.write(`（跳过 DSH 解析器：${parserResult.reason}）\n`)
  if (!push) {
    process.stdout.write('校验完成，未写入文件或推送。确认无误后运行：node scripts/release.mjs --push\n')
    return
  }

  if (tagLookup.status !== 0) git(['tag', '-a', tag, '-m', `Agent Company ${tag}`])
  git(['push', 'origin', 'main'])
  git(['push', 'origin', `refs/tags/${tag}`])
  if (added) {
    fs.writeFileSync(path.join(ROOT, 'index.json'), `${JSON.stringify(nextIndex, null, 2)}\n`)
    // Validate the exact bytes about to be committed, then commit and push.
    await validateWithDshParser(JSON.parse(read('index.json')), indexUrl)
    git(['add', 'index.json'])
    git(['commit', '-m', `Publish ${version} in the plugin index`])
    git(['push', 'origin', 'main'])
  }
  process.stdout.write(`已推送到 GitHub：${tag} 和 index.json。\n`)
  process.stdout.write('本机拉取：打开 DSH「智能公司」→ 检查更新 → 更新到 v' + version + '。\n')
  process.stdout.write('公司数据位于公司目录（默认 ~/Documents/AgentCompanies），不会被动到。\n')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => {
    process.stderr.write(`${error?.message || error}\n`)
    process.exitCode = 1
  })
}
