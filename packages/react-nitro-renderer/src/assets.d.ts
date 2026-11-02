declare module '*.svg' {
  import type { ImageAsset } from 'react-nitro-renderer'

  const asset: ImageAsset
  export default asset
}
