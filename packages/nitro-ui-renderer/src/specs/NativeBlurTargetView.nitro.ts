import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'

export * from '#nitro/NativeBlurTargetView'

@iOS({ language: 'swift', implementation: { className: 'HybridNativeBlurTargetView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridNativeBlurTargetView' } })
export declare class NativeBlurTargetView extends View {
  public constructor()
}
