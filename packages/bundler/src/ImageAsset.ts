export type ImageScale = 1 | 2 | 3

export interface ImageVariant {
  scale: ImageScale
  data: Buffer
}

/** The size an image is drawn at without scaling, in points. */
export interface ImageSize {
  width: number
  height: number
}

/** `size` is missing for an SVG that declares neither its dimensions nor a `viewBox`. */
export type ImageAsset =
  | { kind: 'vector'; name: string; data: Buffer; size?: ImageSize }
  | { kind: 'bitmap'; name: string; format: 'png' | 'jpg' | 'webp'; variants: ImageVariant[]; size?: ImageSize }
