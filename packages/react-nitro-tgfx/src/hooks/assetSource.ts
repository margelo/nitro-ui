/** Where a bundled asset lives, in the shape React Native's `Image.resolveAssetSource` reports it. */
export function resolveAssetSource(source: number): { uri?: string } | null {
  // TODO: resolve bundled assets once React Nitro gives a module a path or a resource name for one. An import there is an `ImageLoader` or a font name, never a number.
  throw new Error(
    `[tgfx] numeric asset ids are not supported on React Nitro (got ${source}); pass a path or URL`
  )
}
