import { beforeEach, expect, test } from 'bun:test'
import { getRootMountCount, hasDuplicateMounts, recordRootMount, resetRootMounts } from './mountTracker'

beforeEach(resetRootMounts)

test('one mount per scene is not a duplicate', () => {
  expect(recordRootMount()).toBe(1)
  expect(getRootMountCount()).toBe(1)
  expect(hasDuplicateMounts(1)).toBe(false)
})

// Models #1231: NitroUISceneDelegate.scene(_:willConnectTo:) and the dev loader's
// showLauncher completion both call mountRoot, so the registerRoot callback runs
// twice for the single scene. Only the Swift side is buggy; this checks that the
// tracker used by the example screen reports it.
test('two mounts for one scene are reported as a duplicate', () => {
  recordRootMount()
  recordRootMount()
  expect(getRootMountCount()).toBe(2)
  expect(hasDuplicateMounts(1)).toBe(true)
})
