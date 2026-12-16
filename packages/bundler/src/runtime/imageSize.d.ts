declare module 'nitro:image-size' {
  /** In points. `undefined` when the file does not say how large it is. */
  const imageSize: { width: number; height: number } | undefined
  export default imageSize
}
