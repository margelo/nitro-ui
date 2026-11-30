export type ImageScale = 1 | 2 | 3

export interface ImageVariant {
  scale: ImageScale
  data: Buffer
}

export type ImageAsset =
  | { kind: 'vector'; name: string; data: Buffer }
  | { kind: 'bitmap'; name: string; format: 'png' | 'jpg' | 'webp'; variants: ImageVariant[] }
