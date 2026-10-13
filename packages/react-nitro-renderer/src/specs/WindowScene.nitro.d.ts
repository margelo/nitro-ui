import { iOS, type HybridObject } from 'nitro-modules'
import type { Window } from './Window.nitro'

@iOS({ language: 'swift', allowMultipleImplementations: true })
export declare class WindowScene extends HybridObject {
  readonly windows: Window[]
}
