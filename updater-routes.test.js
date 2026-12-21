import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { apply } from './index.js'
import manifest from './package.json' with { type: 'json' }

const COMMIT = 'd'.repeat(40)

function updateIndex(version) {
  return { format: 1, title: 'Agent Company', plugins: [{ name: manifest.name, versions: [{
    version, publishTimestamp: 1790000000,
    source: { type: 'git', url: 'https://github.com/FoldingSpaceIntelligence/dsh-agent-company', commit: COMMIT },
    engines: { dsh: '^0.3.0-rc.1' },
  }] }] }
}

async function indexServer(t, getIndex) {
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify(getIndex()))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise(resolve => server.close(resolve)))
  return `http://127.0.0.1:${server.address().port}/index.json`
}

function mountUpdaterRoutes(t, { manager, indexUrl, config = {} }) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'company-update-route-')))
  t.after(() => fs.rmSync(root, { recursive: true }))
  const routes = {}
  apply({
    tools: { register: () => {} }, effect: fn => fn(),
    webServer: { register: route => { routes[route.path] = route.handler } },
    get: key => key === 'pluginManager' ? manager : undefined, on: () => {},
  }, {
    companiesRoot: path.join(root, 'companies'), bootstrap: false,
    updateIndexUrl: indexUrl, updateStatusFile: path.join(root, 'update-status.json'), contextNetworkFile: path.join(root, 'context-networks.json'), ...config,
  })
  async function invoke(endpoint, { method = 'GET', body, kind = 'owner' } = {}) {
    const request = body === undefined ? [] : [Buffer.from(JSON.stringify(body))]
    request.method = method
    const result = { status: 0, body: null }
    await routes[endpoint](request, {
      writeHead: status => { result.status = status },
      end: text => { result.body = JSON.parse(text) },
    }, { principal: { kind } })
    return result
  }
  return { invoke, statusFile: path.join(root, 'update-status.json') }
}

test('update routes: check, apply through the DSH manager, persist result and reject non-owners', async t => {
  let updated = null
  const manager = {
    listBundles: async ({ names }) => {
      assert.deepEqual(names, [manifest.name])
      return [{ name: manifest.name, version: manifest.version, update: 'git', installed: true, availability: 'profile' }]
    },
    updateBundle: async (name, version, options) => {
      updated = { name, version, options }
      return { from: manifest.version, to: version, step: 'install', result: { changed: true, application: 'applied', stage: 'install', target: name } }
    },
  }
  const url = await indexServer(t, () => updateIndex('9.8.7'))
  const h = mountUpdaterRoutes(t, { manager, indexUrl: url })

  assert.equal((await h.invoke('/company/update-check', { kind: 'guest' })).status, 403)
  assert.equal((await h.invoke('/company/update', { method: 'GET' })).status, 405)
  const check = await h.invoke('/company/update-check')
  assert.equal(check.status, 200)
  assert.equal(check.body.ok, true)
  assert.equal(check.body.current, manifest.version)
  assert.equal(check.body.latest, '9.8.7')
  assert.equal(check.body.hasUpdate, true)
  assert.equal(check.body.canUpdate, true)
  assert.equal(check.body.reasonCode, 'ready')
  assert.equal(updated, null)

  const stale = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.6' } })
  assert.equal(stale.status, 409)
  assert.equal(updated, null)
  assert.equal((await h.invoke('/company/update', { method: 'POST', body: {}, kind: 'guest' })).status, 403)

  const applied = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(applied.status, 200)
  assert.equal(applied.body.ok, true)
  assert.equal(applied.body.to, '9.8.7')
  assert.equal(updated.name, manifest.name)
  assert.equal(updated.version, '9.8.7')
  assert.match(updated.options.spec, new RegExp(`^git\\+https://github\\.com/FoldingSpaceIntelligence/dsh-agent-company\\.git#${COMMIT}$`))
  assert.match(updated.options.requestId, /^agent-company-update-/)

  const status = JSON.parse(fs.readFileSync(h.statusFile, 'utf8'))
  assert.equal(status.phase, 'updated')
  assert.equal(status.from, manifest.version)
  assert.equal(status.to, '9.8.7')
  assert.equal(status.application, 'applied')
  manager.listBundles = async () => [{ name: manifest.name, version: '9.8.7', update: 'git' }]
  const after = await h.invoke('/company/update-check')
  assert.equal(after.body.lastUpdate.phase, 'updated')
  assert.equal(after.body.current, '9.8.7')
  assert.equal(after.body.runningVersion, manifest.version)
  assert.equal(after.body.hasUpdate, false)
})

test('update routes retry only transient GitHub preflight timeouts and report attempts', async t => {
  let calls = 0
  const timeout = { from: manifest.version, to: '9.8.7', step: 'check', result: {
    changed: false, application: 'failed', stage: 'install', target: manifest.name, failedAt: 'spec-host',
    packageResult: { kind: 'timeout', timedOut: true, output: 'dsh: connection to github.com timed out after 5000ms\n' },
    error: { code: 'operation-error', diagnostic: 'dsh: connection to github.com timed out after 5000ms\n' },
  } }
  const success = { from: manifest.version, to: '9.8.7', step: 'install', result: { changed: true, application: 'applied', stage: 'install', target: manifest.name } }
  const manager = {
    listBundles: async () => [{ name: manifest.name, version: manifest.version, update: 'git' }],
    updateBundle: async () => { calls += 1; return calls < 3 ? timeout : success },
  }
  const url = await indexServer(t, () => updateIndex('9.8.7'))
  const h = mountUpdaterRoutes(t, { manager, indexUrl: url, config: { updateRetryDelaysMs: [0, 0] } })
  const applied = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(applied.status, 200)
  assert.equal(applied.body.ok, true)
  assert.equal(applied.body.attempts, 3)
  assert.equal(calls, 3, 'two preflight timeouts are retried, then the same target applies')
  const successStatus = JSON.parse(fs.readFileSync(h.statusFile, 'utf8'))
  assert.equal(successStatus.phase, 'updated')
  assert.equal(successStatus.attempts, 3)

  calls = 0
  manager.updateBundle = async () => { calls += 1; return timeout }
  const exhausted = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(exhausted.status, 200)
  assert.equal(exhausted.body.ok, false)
  assert.equal(exhausted.body.attempts, 3)
  assert.equal(calls, 3, 'retry count is bounded')
  assert.match(exhausted.body.message, /timed out after 5000ms/)
  assert.match(exhausted.body.message, /已自动重试 2 次/)
  const failedStatus = JSON.parse(fs.readFileSync(h.statusFile, 'utf8'))
  assert.equal(failedStatus.phase, 'failed')
  assert.equal(failedStatus.attempts, 3)

  calls = 0
  manager.updateBundle = async () => {
    calls += 1
    return { from: manifest.version, to: '9.8.7', step: 'install', result: {
      changed: false, application: 'failed', stage: 'install', target: manifest.name,
      error: { code: 'operation-error', diagnostic: 'compat refused' },
    } }
  }
  const installFailure = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(installFailure.body.ok, false)
  assert.equal(installFailure.body.attempts, 1)
  assert.equal(calls, 1, 'a failure after the update started is never replayed')
})

test('update routes: explain unavailable installs, keep profile unchanged and surface manager failures', async t => {
  let updateCalls = 0
  const manager = {
    listBundles: async () => [{ name: manifest.name, version: manifest.version, update: 'registry' }],
    updateBundle: async () => { updateCalls += 1; return null },
  }
  let current = updateIndex('9.8.7')
  const url = await indexServer(t, () => current)
  const h = mountUpdaterRoutes(t, { manager, indexUrl: url })

  const check = await h.invoke('/company/update-check')
  assert.equal(check.body.hasUpdate, true)
  assert.equal(check.body.canUpdate, false)
  assert.equal(check.body.reasonCode, 'registry')
  const refused = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(refused.status, 409)
  assert.equal(refused.body.reasonCode, 'registry')
  assert.equal(updateCalls, 0)

  manager.listBundles = async () => [{ name: manifest.name, version: manifest.version, update: 'git' }]
  manager.updateBundle = async () => { updateCalls += 1; throw new Error('simulated manager failure') }
  const failure = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(failure.status, 400)
  assert.equal(failure.body.ok, false)
  assert.match(failure.body.error, /simulated manager failure/)
  assert.equal(updateCalls, 1)
  const saved = JSON.parse(fs.readFileSync(h.statusFile, 'utf8'))
  assert.equal(saved.phase, 'failed')
  assert.match(saved.message, /simulated manager failure/)

  // A failed target installation still returns the manager's rollback result as a failed update.
  manager.updateBundle = async () => ({
    from: manifest.version, to: '9.8.7', step: 'install',
    result: { changed: false, application: 'failed', stage: 'install', target: manifest.name, error: { code: 'operation-error', diagnostic: 'compat refused' } },
    restore: { changed: true, application: 'applied', stage: 'install', target: manifest.name },
  })
  const rolledBack = await h.invoke('/company/update', { method: 'POST', body: { version: '9.8.7' } })
  assert.equal(rolledBack.status, 200)
  assert.equal(rolledBack.body.ok, false)
  assert.equal(rolledBack.body.restored, 'applied')
  assert.match(rolledBack.body.message, /compat refused/)
  const restored = JSON.parse(fs.readFileSync(h.statusFile, 'utf8'))
  assert.equal(restored.phase, 'failed')
  assert.equal(restored.restored, 'applied')

  current = updateIndex(manifest.version)
  const upToDate = await h.invoke('/company/update-check')
  assert.equal(upToDate.body.hasUpdate, false)
})
