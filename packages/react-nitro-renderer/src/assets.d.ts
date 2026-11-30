declare module '*.svg' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.png' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.jpg' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.jpeg' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.webp' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.ttf' {
  import type { FontAsset } from 'react-nitro-renderer'

  const font: FontAsset
  export default font
}

declare module '*.otf' {
  import type { FontAsset } from 'react-nitro-renderer'

  const font: FontAsset
  export default font
}
