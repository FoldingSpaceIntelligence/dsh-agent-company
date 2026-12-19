import test from 'node:test'
import assert from 'node:assert/strict'

test('rebind prompt uses company_bind_position with force=true and keeps normal creation unchanged', async () => {
  let module, mainSlot
  const react = {
    createElement: () => ({}),
    useState: value => [typeof value === 'function' ? value() : value, () => {}],
    useEffect() {},
    useRef: current => ({ current }),
    useCallback: fn => fn,
  }
  globalThis.window = { __ModuleLoader__: { load: value => { module = value } } }
  await import('./client.js')
  const starts = []
  const ctx = {
    effect: fn => fn(),
    locale: { register() {}, bind: () => key => key },
    slots: {
      inject: (_name, fn) => fn(),
      register: slot => { if (slot.name === 'main') mainSlot = slot },
    },
    uiWorkspace: {
      openSession() {},
      startSession: (workspaceId, options) => starts.push({ workspaceId, options }),
    },
  }
  module.factory(() => react).apply(ctx)
  assert.ok(mainSlot?.inject, 'company page registers its main-slot injection')
  const injected = mainSlot.inject()

  injected.startPosition('ws-1', 'pos-app', 'App 上架与研发协作', true)
  assert.equal(starts[0].workspaceId, 'ws-1')
  assert.equal(starts[0].options.whenDraftExists, 'append')
  assert.match(starts[0].options.prompt, /company_bind_position\(positionId="pos-app", force=true\)/)
  assert.match(starts[0].options.prompt, /旧会话保留/)

  injected.startPosition('ws-1', 'pos-app', 'App 上架与研发协作')
  assert.doesNotMatch(starts[1].options.prompt, /force=true/)

  injected.startPosition('ws-1', 'efficiency', '效率部合伙人', true)
  assert.match(starts[2].options.prompt, /company_bind_position\(positionId="efficiency"\)/)
  assert.doesNotMatch(starts[2].options.prompt, /force=true/)
})
