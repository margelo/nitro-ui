import { ThreadBenchmark } from '@callstack/nitro-performance-analytics'
import { it } from 'nitro-ui-harness'
import { post } from '../workloads'
import { prepareAndroidViewLayout } from './androidViewLayout'
import { prepareBoxShadowMount } from './boxShadowMount'
import { prepareImageCacheRebind } from './imageCache'
import { prepareScroll, prepareSelection, prepareSelfSizingInput, prepareTextInput } from './interactions'
import type { InteractionAction, PhotoAction } from './interactionTypes'
import { prepareHardwareImages, prepareImages } from './images'
import { prepareRawPixels } from './rawPixels'
import { prepareListEquivalentUpdate } from './listEquivalentUpdate'
import { prepareImageSizes, prepareListReplacement } from './rendererUpdates'
import { prepareImageResize, prepareListEdit, prepareListFirstBind, prepareListPrefix } from './rendererFollowups'
import { prepareURLAppend, prepareURLRecord } from './runtimeSweep'
import { prepareMount, prepareUpdate } from './render'
import { prepareScrollViewContentUpdate } from './scrollViewContentUpdate'
import { prepareScrollViewTextMount } from './scrollViewText'

export function registerSuite(nonce: string) {
  async function verifyThumbnail(edge: number) {
    await post('/verify-image-cache', { nonce: nonce, color: 'red', count: 1, edge: edge })
  }
  const measuredScenarios = [
    ['mount', prepareMount],
    ['update', prepareUpdate],
    ['android-view-layout', prepareAndroidViewLayout],
    ['image-cache-rebind', () => prepareImageCacheRebind(async (color, count) => {
      await post('/verify-image-cache', { nonce: nonce, color: color, count: count })
    })],
    ['list-equivalent-update', prepareListEquivalentUpdate],
    ['list-rebind', () => prepareListReplacement(false)],
    ['image-sizes', () => prepareImageSizes(verifyThumbnail)],
    ['list-disjoint', () => prepareListReplacement(true)],
    ['list-first-bind', prepareListFirstBind],
    ['list-edit', prepareListEdit],
    ['list-prefix', prepareListPrefix],
    ['image-resize', () => prepareImageResize(verifyThumbnail)],
    ['url-append', () => prepareURLAppend(false)],
    ['url-read', () => prepareURLAppend(true)],
    ['url-record', prepareURLRecord],
    ['pixels-rgba', () => prepareRawPixels('RGBA')],
    ['pixels-bgra', () => prepareRawPixels('BGRA')],
    ['pixels-rgbx', () => prepareRawPixels('RGBX')],
    ['pixels-rgb', () => prepareRawPixels('RGB')],
    ['box-shadow-mount', prepareBoxShadowMount],
    ['scroll-view-text-mount', prepareScrollViewTextMount],
    ['scroll-view-content-update', () => prepareScrollViewContentUpdate(async (contentHeight) => {
      await post('/verify-scroll-content', { nonce: nonce, height: contentHeight })
    })],
  ] as const
  for (const [name, prepare] of measuredScenarios) {
    it(name, async () => {
      const scenario = await prepare()
      const window = new ThreadBenchmark(name)
      await scenario.run()
      const measurement = window.end()
      await scenario.verify()
      await post('/scenario', { nonce: nonce, name: name, window: measurement })
    })
  }

  async function drive(action: InteractionAction) {
    await post('/drive', { nonce: nonce, action: action })
  }
  async function verifyPhotos(action: PhotoAction, hardwareBitmaps: number) {
    await post('/verify-photos', { nonce: nonce, action: action, hardwareBitmaps: hardwareBitmaps })
  }
  const interactions = [
    ['text-input', prepareTextInput],
    ['self-sizing-input', prepareSelfSizingInput],
    ['scroll', prepareScroll],
    ['selection', prepareSelection],
    ['images', prepareImages],
    ['hardware-images', prepareHardwareImages],
  ] as const
  for (const [name, prepare] of interactions) {
    it(name, async () => {
      const scenario = await prepare(drive, verifyPhotos)
      await scenario.run()
      await scenario.verify()
    })
  }
}
