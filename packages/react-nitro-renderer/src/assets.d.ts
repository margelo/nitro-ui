declare module '*.svg' {
  import type { ImageLoader } from 'react-nitro-renderer/hybrids'

  const image: ImageLoader
  export default image
}
