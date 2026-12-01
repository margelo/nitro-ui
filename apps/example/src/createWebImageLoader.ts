import { ImageLoader } from 'nitro-ui-renderer/hybrids'

export function createWebImageLoader(url: string, cacheKey?: string): ImageLoader {
  return new ImageLoader(async () => ({ url: url }), { cacheKey: cacheKey })
}
