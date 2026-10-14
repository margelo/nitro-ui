import { iOS, type HybridObject } from 'nitro-modules'
import type { Screen } from './Screen.nitro'

export * from '#nitro/Window'

@iOS({ language: 'swift', allowMultipleImplementations: true })
export declare class Window extends HybridObject {
  readonly screen: Screen
  makeKeyAndVisible(): void
}
