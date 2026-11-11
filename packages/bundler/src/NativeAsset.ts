import type { ImageAsset } from './ImageAsset'

interface FontAsset {
  kind: 'font'
  name: string
  format: 'ttf' | 'otf'
  data: Buffer
}

export type NativeAsset = ImageAsset | FontAsset
