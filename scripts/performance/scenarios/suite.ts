import { ThreadBenchmark } from '@callstack/nitro-performance-analytics'
import { it } from 'nitro-ui-harness'
import { post } from '../workloads'
import { prepareScroll, prepareTextInput } from './interactions'
import type { InteractionAction } from './interactionTypes'
import { prepareMount, prepareUpdate } from './render'
import { prepareLinkingCanOpenURL } from './linking'

export function registerSuite(nonce: string) {
  for (const [name, prepare] of [
    ['mount', prepareMount], ['update', prepareUpdate],
    ['linkingCanOpenURL', prepareLinkingCanOpenURL],
  ] as const) {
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
  for (const [name, prepare] of [['text-input', prepareTextInput], ['scroll', prepareScroll]] as const) {
    it(name, async () => {
      const scenario = await prepare(drive)
      await scenario.run()
      await scenario.verify()
    })
  }
}
