declare module '*.svg' {
  import type { ImageLoader } from 'nitro-ui-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.png' {
  import type { ImageLoader } from 'nitro-ui-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.jpg' {
  import type { ImageLoader } from 'nitro-ui-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.jpeg' {
  import type { ImageLoader } from 'nitro-ui-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.webp' {
  import type { ImageLoader } from 'nitro-ui-renderer/hybrids'

  const image: ImageLoader
  export default image
}

declare module '*.ttf' {
  import type { FontAsset } from 'nitro-ui-renderer'

  const font: FontAsset
  export default font
}

declare module '*.otf' {
  import type { FontAsset } from 'nitro-ui-renderer'

  const font: FontAsset
  export default font
}
