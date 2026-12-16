import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { addVersionToIndex, checkVersionConsistency, createIndexEntry, validateWithDshParser } from './scripts/release.mjs'

const manifest = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const currentIndex = JSON.parse(fs.readFileSync(new URL('./index.json', import.meta.url), 'utf8'))
const COMMIT = 'e'.repeat(40)
const next = { ...manifest, version: '99.0.0' }

test('release script checks that all visible version labels match package.json', () => {
  assert.deepEqual(checkVersionConsistency(fileURLToPath(new URL('.', import.meta.url)), manifest.version), [])
})

test('release script builds a commit-pinned format-1 index entry', () => {
  const entry = createIndexEntry(next, COMMIT, 1797000000)
  assert.deepEqual(entry, {
    version: '99.0.0',
    publishTimestamp: 1797000000,
    source: { type: 'git', url: 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company', commit: COMMIT },
    engines: { dsh: manifest.engines.dsh },
  })
  assert.throws(() => createIndexEntry(next, 'main', 1797000000), /40 位/)
  assert.throws(() => createIndexEntry({ ...next, engines: {} }, COMMIT, 1797000000), /engines\.dsh/)
})

test('release script appends a version without mutating or overwriting existing versions', () => {
  const entry = createIndexEntry(next, COMMIT, 1797000000)
  const before = JSON.stringify(currentIndex)
  const first = addVersionToIndex(currentIndex, entry, manifest.name)
  assert.equal(first.added, true)
  assert.equal(first.index.plugins[0].versions[0].version, '99.0.0')
  assert.equal(JSON.stringify(currentIndex), before)
  const again = addVersionToIndex(first.index, entry, manifest.name)
  assert.equal(again.added, false)
  assert.throws(() => addVersionToIndex(first.index, { ...entry, source: { ...entry.source, commit: 'f'.repeat(40) } }, manifest.name), /不同提交/)
  assert.throws(() => addVersionToIndex(currentIndex, entry, '@other/plugin'), /没有插件/)
})

test('DSH format-1 parser accepts the repository index when the running DSH provides it', async () => {
  const result = await validateWithDshParser(currentIndex, 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company')
  if (process.env.DSH_INSTALL_DIR) {
    assert.equal(result.validated, true)
    assert.ok(result.versions.length >= 1)
  }
})
