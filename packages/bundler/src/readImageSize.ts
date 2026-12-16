import type { ImageSize, ImageVariant } from './ImageAsset'

/** Reads a bitmap's size from its file header, turned upright like both platforms draw it. */
export async function readBitmapSize(variant: ImageVariant): Promise<ImageSize> {
  const image = new Bun.Image(variant.data)
  const pixels = await image.metadata()
  return { width: pixels.width / variant.scale, height: pixels.height / variant.scale }
}

// Quoted values may contain `>`.
const rootTag = /<svg(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/
const comments = /<!--[\s\S]*?-->/g

/**
 * Reads the size from the root tag. A side the tag leaves out follows from the `viewBox`.
 * Percentages and physical units have no fixed size in points, so they count as left out.
 */
export function readVectorSize(data: Buffer): ImageSize | undefined {
  const text = data.toString('utf8')
  const tag = text.replace(comments, '').match(rootTag)?.[0]
  if (tag === undefined) return undefined
  const width = parseLength(attribute(tag, 'width'))
  const height = parseLength(attribute(tag, 'height'))
  if (width !== undefined && height !== undefined) return { width: width, height: height }

  const viewBox = attribute(tag, 'viewBox')?.trim().split(/[\s,]+/)
  const boxWidth = parseLength(viewBox?.[2])
  const boxHeight = parseLength(viewBox?.[3])
  if (boxWidth === undefined || boxHeight === undefined) return undefined
  if (width !== undefined) return { width: width, height: (width * boxHeight) / boxWidth }
  if (height !== undefined) return { width: (height * boxWidth) / boxHeight, height: height }
  return { width: boxWidth, height: boxHeight }
}

function attribute(tag: string, name: string): string | undefined {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))
  return match?.[1] ?? match?.[2]
}

function parseLength(value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const digits = value.trim().replace(/px$/, '')
  const length = Number(digits)
  return Number.isFinite(length) && length > 0 ? length : undefined
}
