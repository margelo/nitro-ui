import { Android, iOS } from 'nitro-core'
import type { View } from './View.nitro'
import type { BlurMaterial } from './BlurMaterial'
import type { BlurRadii } from './BlurRadii'
import type { NativeBlurTargetView } from './NativeBlurTargetView.nitro'

export * from '#nitro/NativeBlurView'

@iOS({ language: 'swift', implementation: { className: 'HybridNativeBlurView' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridNativeBlurView' } })
export declare class NativeBlurView extends View {
  public constructor()
  material: BlurMaterial | undefined
  setAndroidBlur(target: NativeBlurTargetView | undefined, radii: BlurRadii | undefined): void
}
