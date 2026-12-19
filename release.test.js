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
    assert.doesNotMatch(content, /Agent的小公司|feishu_im_config\.json|IM-COLLABORATION\.md|MAIL-TRIAGE-|backgrounds-2026|ou_mooting|\bMooting\b(?!Mozart)/, name)
    assert.doesNotMatch(content, /-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}/, name)
  }
  for (const name of ['gateway/README.md', 'gateway/Dockerfile', 'gateway/compose.yaml', 'gateway/.env.example']) {
    const content = read(name)
    assert.doesNotMatch(content, /muningring\.com|110\.41\.190\.15|dokploy\.muningring|FEISHU_APP_SECRET=(?!replace_me|replace_me_in_secret_store|\.\.\.)[A-Za-z0-9_-]{8,}|cli_[A-Za-z0-9]{12,}/i, name)
    assert.doesNotMatch(content, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, name)
  }
  // Company-specific runtime data belongs in each company's own directory,
  // never in the public plugin. These names are sentinels from prior leaked
  // fixtures/docs; tests and examples must stay synthetic.
  const privateCompanyPattern = /MuningRing|Muning Ring|\bMuning\b|mootingmozart|\bMooting\b|张俊林|赵鑫|business@foldingspace\.tech|GTM-Muning|oc_test_private_route|mootingmac|110\.41\.190\.15|dokploy\.muning|macbook-air|FoldingSpace Unified Context Network/i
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
