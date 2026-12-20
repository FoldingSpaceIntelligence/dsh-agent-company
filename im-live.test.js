import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { findLarkCli, getFeishuAuthStatus } from './im-live.js'

test('Feishu account helpers only locate an absolute CLI and degrade when missing', async () => {
  assert.notEqual(findLarkCli('/definitely/missing/lark-cli'), '/definitely/missing/lark-cli', 'a missing explicit CLI never comes back as the selected path')
  assert.equal((await getFeishuAuthStatus('')).available, false)
  assert.equal((await getFeishuAuthStatus('')).authorized, false)
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'company-feishu-cli-'))
  try {
    const cli = path.join(root, 'lark-cli')
    fs.writeFileSync(cli, '#!/bin/sh\nexit 0\n', { mode: 0o755 })
    assert.equal(findLarkCli(cli), cli)
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
})

test('an unavailable Feishu account returns only a safe failed status', async () => {
  const result = await getFeishuAuthStatus('/usr/bin/false')
  assert.equal(result.available, true)
  assert.equal(result.authorized, false)
  assert.equal(result.userReady, undefined)
  assert.equal(JSON.stringify(result).includes('Bearer'), false)
})
