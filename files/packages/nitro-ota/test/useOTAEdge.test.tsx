import { expect, mock, test } from 'bun:test'
import { act } from 'react'
import type { EdgeInsets } from '../../nitro-ui-renderer/src/specs/EdgeInsets'
import type { ListenerSubscription } from '../../nitro-ui-renderer/src/specs/ListenerSubscription'
import type { Size } from '../../nitro-ui-renderer/src/specs/Size'
import type { ModifierKey, ViewController } from '../../nitro-ui-renderer/src/specs/ViewController.nitro'
import { FakeView } from '../../nitro-ui-renderer/test/listHarness'
import type { NativeOTAState } from '../src/specs/OTANative.nitro'
import type { OTANativeBridge, UpdatePlan } from '../src/types'

if (!('__DEV__' in globalThis)) {
  Object.defineProperty(globalThis, '__DEV__', { value: true, configurable: true })
}
Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, configurable: true })

mock.module('../src/specs/OTANative.nitro', () => ({ OTANative: {} }))

const { renderRoot } = await import('../../nitro-ui-renderer/src/renderRoot')
const { OTAClient } = await import('../src/otaClient')
const { useOTA } = await import('../src/useOTA')

class StubViewController implements ViewController {
  readonly view: FakeView
  readonly keyboardInset = 0
  readonly memorySize = 0
  readonly name = 'StubViewController'
  constructor() { this.view = new FakeView('root') }
  addOnKeyboardInsetChangedListener(_l: (inset: number) => void): ListenerSubscription { return { remove: () => {} } }
  addOnSafeAreaInsetsChangedListener(_l: (insets: EdgeInsets) => void): ListenerSubscription { return { remove: () => {} } }
  addOnSizeChangedListener(_l: (size: Size) => void): ListenerSubscription { return { remove: () => {} } }
  present(_o: ViewController, _a: boolean, completion: () => void): void { completion() }
  dismiss(_a: boolean, completion: () => void): void { completion() }
  setBackgroundColor(_c: number): void {}
  setTitle(_t: string): void {}
  setKeyCommands(_c: ReadonlyArray<{ input: string; modifierFlags: number }>): void {}
  addOnKeyCommandListener(_l: (index: number) => void): ListenerSubscription { return { remove: () => {} } }
  addOnKeyPressedListener(_k: string, _m: ModifierKey[], _o: () => void): ListenerSubscription { return { remove: () => {} } }
  dispose(): void {}
  equals(_o: ViewController): boolean { return false }
}

function makeState(running: string, staged: string): NativeOTAState {
  return {
    embeddedBuildId: 'build-1',
    embeddedAssetNames: ['nitro_image_embedded'],
    embeddedChannel: '',
    embeddedBaseSha256: 'a'.repeat(64),
    embeddedBuiltAt: '2026-01-01T00:00:00.000Z',
    fingerprint: 'fp-ios-1',
    frameworkId: 'fw-1',
    hbcVersion: 100,
    installId: 'install-1',
    lastSeenCatalogVersion: 0,
    runningReleaseId: running,
    activeReleaseId: '',
    stagedReleaseId: staged,
    previousHealthyReleaseId: '',
    launchState: running ? 'launching' : 'embedded',
    launchAttempts: 1,
    failedReleaseIds: [],
  }
}

function makeBridge(state: NativeOTAState): OTANativeBridge {
  return {
    getState: () => state,
    hasObject: () => false,
    stageRawBytes: async () => {},
    stageCompressedLaunchAsset: async () => {},
    applyPatchAndStageLaunchAsset: async () => {},
    commitStagedRelease: () => {},
    confirmLaunchReady: () => {
      if (state.stagedReleaseId === state.runningReleaseId) state.stagedReleaseId = ''
      state.activeReleaseId = state.runningReleaseId
      state.launchState = 'healthy'
      return true
    },
    reportLaunchError: () => {},
    rollbackToEmbedded: () => {},
    rollbackToRelease: () => false,
    applyRevocations: () => false,
    getLastSeenCatalogVersion: () => 0,
    updateLastSeenCatalogVersion: () => {},
    collectGarbage: () => 0,
  }
}

async function mountWith(state: NativeOTAState, checkOnMount: boolean) {
  const client = new OTAClient()
  client.configure({
    driver: { name: 'stub', checkForUpdate: async (): Promise<UpdatePlan> => ({ kind: 'noop' }) },
    platform: 'ios',
    nativeBridge: makeBridge(state),
  })
  const ref: { status: string; check?: () => Promise<UpdatePlan | undefined>; confirm?: () => boolean } = { status: '' }
  function Harness() {
    const ota = useOTA({ client: client, checkOnMount: checkOnMount })
    ref.status = ota.status
    ref.check = ota.checkForUpdate
    ref.confirm = ota.confirmReady
    return null
  }
  await act(async () => {
    renderRoot(<Harness />, new StubViewController())
  })
  return ref
}

test('EDGE embedded launch with a staged release reports ready', async () => {
  const ref = await mountWith(makeState('', 'rel_2'), true)
  expect(ref.status).toBe('ready')
})

test('EDGE mount check with running==staged is up-to-date', async () => {
  const ref = await mountWith(makeState('rel_1', 'rel_1'), true)
  expect(ref.status).toBe('up-to-date')
})

test('EDGE manual check before confirm with running==staged is up-to-date', async () => {
  const state = makeState('rel_1', 'rel_1')
  const ref = await mountWith(state, false)
  expect(ref.status).toBe('idle')
  await act(async () => { await ref.check?.() })
  expect(ref.status).toBe('up-to-date')
})

test('EDGE confirm then check remains up-to-date', async () => {
  const state = makeState('rel_1', 'rel_1')
  const ref = await mountWith(state, false)
  await act(async () => { ref.confirm?.() })
  expect(state.stagedReleaseId).toBe('')
  await act(async () => { await ref.check?.() })
  expect(ref.status).toBe('up-to-date')
})

test('EDGE new release staged while running release unconfirmed reports ready', async () => {
  const state = makeState('rel_1', 'rel_2')
  const ref = await mountWith(state, true)
  expect(ref.status).toBe('ready')
})

test('EDGE running release healthy with a different staged release reports ready', async () => {
  const state = makeState('rel_1', 'rel_3')
  state.launchState = 'healthy'
  const ref = await mountWith(state, true)
  expect(ref.status).toBe('ready')
})
