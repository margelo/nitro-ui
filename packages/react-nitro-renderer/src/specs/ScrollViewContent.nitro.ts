import { iOS } from 'nitro-modules'
import type { View } from './View.nitro'

export * from '#nitro/ScrollViewContent'

@iOS({
  language: 'swift',
  allowMultipleImplementations: true,
})
export declare class ScrollViewContent extends View {}
