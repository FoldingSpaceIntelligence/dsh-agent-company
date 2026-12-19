import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = name => fs.readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
const manifest = JSON.parse(read('package.json'))

test('release metadata, bundle row, client id and visible versions agree', () => {
  assert.equal(manifest.name, '@foldingspaceintelligence/dsh-agent-company')
  assert.equal(manifest.private, undefined)
  assert.equal(manifest.license, 'MIT')
  assert.ok(manifest.engines.dsh)
  assert.ok(read('cordis.patch.yml').includes(`name: '${manifest.name}'`))
  assert.ok(read('client.js').includes(`id: '${manifest.name}'`))
  assert.ok(read('client.js').includes(`const clientVersion='${manifest.version}'`))
  assert.ok(read('docs/DETAIL.md').startsWith(`# Agent 公司 v${manifest.version}`))
  assert.ok(read('docs/DESIGN.md').includes(`v${manifest.version}`))
})

test('every local runtime module is included in the published file list', () => {
  const files = new Set(manifest.files.flatMap(entry => entry.includes('*') ? [] : [entry.replace(/^\.\//, '')]))
  for (const match of read('index.js').matchAll(/from '\.\/([\w.-]+\.js)'/g)) assert.ok(files.has(match[1]), match[1])
  for (const match of read('client.js').matchAll(/(?:require\(|id: )'\.\/([\w.-]+\.js)'/g)) assert.ok(files.has(match[1]), match[1])
  assert.ok(files.has('updater.js'))
  assert.ok(files.has('LICENSE'))
})

test('the public source does not carry machine paths or private workspace references', () => {
  const publicFiles = ['index.js', 'client.js', 'context-network.js', 'gateway/server.mjs', 'gateway/README.md', 'gateway/Dockerfile', 'gateway/compose.yaml', 'gateway/.env.example', 'gateway/.dockerignore', 'im-live.js', 'owner-action.js', 'updater.js', 'docs/DETAIL.md', 'docs/DESIGN.md', 'docs/CONTEXT-NETWORK.md', 'docs/MIGRATION.md', 'docs/REVIEW.md']
  for (const name of publicFiles) {
    const content = read(name)
    assert.doesNotMatch(content, /\/Users\//, name)
    assert.doesNotMatch(content, /Agent的小公司|feishu_im_config\.json|IM-COLLABORATION\.md|MAIL-TRIAGE-|backgrounds-2026/, name)
    assert.doesNotMatch(content, /-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}/, name)
  }
  for (const name of ['gateway/README.md', 'gateway/Dockerfile', 'gateway/compose.yaml', 'gateway/.env.example']) {
    const content = read(name)
    assert.doesNotMatch(content, /FEISHU_APP_SECRET=(?!replace_me|replace_me_in_secret_store|\.\.\.)[A-Za-z0-9_-]{8,}|cli_[A-Za-z0-9]{12,}/i, name)
    assert.doesNotMatch(content, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, name)
  }
  // Company-specific runtime data belongs in each company's own directory,
  // never in the public plugin. The sentinel names are encoded so this guard
  // does not itself repeat the private data in the public repository.
  const sentinelHex = ['4d756e696e6752696e67', '4d756e696e672052696e67', '4d756e696e67', '6d6f6f74696e676d6f7a617274', '4d6f6f74696e67', 'e5bca0e4bf8ae69e97', 'e8b5b5e991ab', '627573696e65737340666f6c64696e6773706163652e74656368', '6f635f746573745f707269766174655f726f757465', '6d6f6f74696e676d6163', '3131302e34312e3139302e3135', '646f6b706c6f792e6d756e696e67', '6d6163626f6f6b2d616972', '466f6c64696e67537061636520556e696669656420436f6e74657874204e6574776f726b', '6d756e696e6772696e672e636f6d']
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const privateCompanyPattern = new RegExp(sentinelHex.map(hex => escape(Buffer.from(hex, 'hex').toString('utf8'))).join('|'), 'i')
  for (const name of ['README.md', ...publicFiles, 'gateway/test/gateway.test.mjs', 'operations.test.js', 'docs/RELEASING.md']) {
    assert.doesNotMatch(read(name), privateCompanyPattern, name)
  }
})

test('README documents installation and the manual update path', () => {
  const readme = read('README.md')
  assert.match(readme, /github\.com\/FoldingSpaceIntelligence\/dsh-agent-company/)
  assert.match(readme, /api\.github\.com\/repos\/FoldingSpaceIntelligence\/dsh-agent-company\/contents\/index\.json/)
  assert.match(readme, /检查更新/)
  assert.match(readme, /更新到 v/)
  assert.match(readme, /updateIndexUrl/)
  assert.match(readme, /MIT/)
})
