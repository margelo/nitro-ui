'use client'

import { useEffect, useRef } from 'react'
import styles from './site.module.css'

/** Ordered dithering thresholds: an 8×8 Bayer matrix, so a photo's shading bands finely. */
const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
]

/** One dot per this many CSS pixels. */
const CELL = 2

type Rgb = [number, number, number]

export interface DitherArt {
  /** A photo under `public/`. */
  src: string
  /** The brightness that prints as the darkest and the lightest tone, 0 to 1. */
  levels?: [black: number, white: number]
  /** A curve on the tones after `levels`; above 1 darkens the middle tones. */
  gamma?: number
  /** Prints dark parts light and light parts dark. */
  invert?: boolean
  /** Crops in past `object-fit: cover`. */
  zoom?: number
  /** Where the crop sits across, 0 to 1. */
  x?: number
  /** Where the crop sits down, 0 to 1. */
  top?: number
  /** A rectangle of the photo as fractions, stretched to fill the box; overrides the crop above. */
  crop?: [left: number, top: number, right: number, bottom: number]
  /** Colours the hero's headline and intro per dot from the print under them. */
  textMap?: boolean
}

/**
 * A photo printed in dithered dots in the site's `--dither` tones, like the
 * performance-saas site prints its photos. It covers its positioned parent and
 * redraws when the parent resizes or the theme changes.
 */
export function Dither({ art }: { art: DitherArt }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const box = canvas?.parentElement
    if (!canvas || !box) return
    const photo = new Image()
    const draw = () => {
      if (photo.naturalWidth > 0) drawDither(canvas, box, photo, art)
    }
    photo.onload = draw
    photo.src = art.src
    const resize = new ResizeObserver(draw)
    resize.observe(box)
    // Fumadocs switches themes with a class on <html>.
    const theme = new MutationObserver(draw)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    document.fonts.ready.then(draw)
    return () => {
      photo.onload = null
      resize.disconnect()
      theme.disconnect()
    }
  }, [art])

  return <canvas ref={ref} aria-hidden className={styles.dither} />
}

function drawDither(canvas: HTMLCanvasElement, box: HTMLElement, photo: HTMLImageElement, art: DitherArt) {
  const { width, height } = box.getBoundingClientRect()
  const cols = Math.max(1, Math.ceil(width / CELL))
  const rows = Math.max(1, Math.ceil(height / CELL))
  const scratch = document.createElement('canvas')
  scratch.width = cols
  scratch.height = rows
  const sampler = scratch.getContext('2d', { willReadFrequently: true })
  const context = canvas.getContext('2d')
  if (!sampler || !context) return

  const W = photo.naturalWidth
  const H = photo.naturalHeight
  if (art.crop) {
    const [left, top, right, bottom] = art.crop
    sampler.drawImage(photo, left * W, top * H, (right - left) * W, (bottom - top) * H, 0, 0, cols, rows)
  } else {
    const scale = Math.max(cols / W, rows / H) * (art.zoom ?? 1)
    const cropWidth = cols / scale
    const cropHeight = rows / scale
    const x = (W - cropWidth) * (art.x ?? 0.5)
    const y = (H - cropHeight) * (art.top ?? 0.5)
    sampler.drawImage(photo, x, y, cropWidth, cropHeight, 0, 0, cols, rows)
  }

  const source = sampler.getImageData(0, 0, cols, rows).data
  const tones = palette(box)
  if (tones.length === 0) return
  const [black, white] = art.levels ?? [0.1, 0.9]
  const gamma = art.gamma ?? 1
  canvas.width = cols
  canvas.height = rows
  const image = context.createImageData(cols, rows)
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4
      const luminance = (0.2126 * (source[i] ?? 0) + 0.7152 * (source[i + 1] ?? 0) + 0.0722 * (source[i + 2] ?? 0)) / 255
      const brightness = art.invert ? 1 - luminance : luminance
      const level = Math.max(0, Math.min(1, (brightness - black) / (white - black))) ** gamma
      const [r, g, b] = toneAt(level, tones, x, y)
      image.data[i] = r
      image.data[i + 1] = g
      image.data[i + 2] = b
      image.data[i + 3] = 255
    }
  }
  context.putImageData(image, 0, 0)
  if (art.textMap) paintTextMap(canvas, image, tones)
}

/** The tone a level dithers to at a cell: its band, or the next one up past the cell's threshold. */
function toneAt(level: number, tones: Rgb[], x: number, y: number): Rgb {
  const scaled = level * (tones.length - 1)
  const base = Math.floor(scaled)
  const threshold = ((BAYER[y % 8]?.[x % 8] ?? 0) + 0.5) / 64
  const index = Math.min(tones.length - 1, base + (scaled - base > threshold ? 1 : 0))
  return tones[index] ?? [0, 0, 0]
}

/** The `--dither` tones in scope at `element`, darkest to lightest for the current theme. */
function palette(element: HTMLElement): Rgb[] {
  return getComputedStyle(element).getPropertyValue('--dither').trim().split(/\s+/).filter(Boolean).map(hexToRgb)
}

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
}

/*
 * The text map: the hero's headline and intro take their colour from the print
 * under them. Each tone picks whichever of the page's ink or cream reads better
 * on it, averaged over a small square so a letter turns cream in whole patches
 * along a dark stretch of the photo instead of dot by dot.
 */
const INK: Rgb = [59, 39, 32]
const CREAM: Rgb = [243, 240, 232]
const SMOOTHING = 3

function paintTextMap(canvas: HTMLCanvasElement, image: ImageData, tones: Rgb[]) {
  const wantsCream = new Map(tones.map((tone) => [tone.join(), contrast(tone, CREAM) > contrast(tone, INK) ? 1 : 0]))
  const W = image.width
  const H = image.height
  // A summed-area table of `wantsCream`, so each square's average is four lookups.
  const sums = new Float32Array((W + 1) * (H + 1))
  const sumAt = (x: number, y: number) => sums[y * (W + 1) + x] ?? 0
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const key = `${image.data[i] ?? 0},${image.data[i + 1] ?? 0},${image.data[i + 2] ?? 0}`
      sums[(y + 1) * (W + 1) + x + 1] = (wantsCream.get(key) ?? 0) + sumAt(x + 1, y) + sumAt(x, y + 1) - sumAt(x, y)
    }
  }
  const map = new ImageData(W, H)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - SMOOTHING)
      const x1 = Math.min(W, x + SMOOTHING + 1)
      const y0 = Math.max(0, y - SMOOTHING)
      const y1 = Math.min(H, y + SMOOTHING + 1)
      const share = (sumAt(x1, y1) - sumAt(x1, y0) - sumAt(x0, y1) + sumAt(x0, y0)) / ((x1 - x0) * (y1 - y0))
      const [r, g, b] = share > 0.5 ? CREAM : INK
      const i = (y * W + x) * 4
      map.data[i] = r
      map.data[i + 1] = g
      map.data[i + 2] = b
      map.data[i + 3] = 255
    }
  }
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  out.getContext('2d')?.putImageData(map, 0, 0)
  const url = `url(${out.toDataURL()})`
  const origin = canvas.getBoundingClientRect()
  const hero = canvas.closest('[data-hero]')
  if (!hero) return
  hero.querySelectorAll<HTMLElement>('[data-text-map]').forEach((element) => {
    const rect = element.getBoundingClientRect()
    element.style.backgroundImage = url
    element.style.backgroundSize = `${origin.width}px ${origin.height}px`
    element.style.backgroundPosition = `${origin.left - rect.left}px ${origin.top - rect.top}px`
    element.style.backgroundRepeat = 'no-repeat'
    element.style.backgroundClip = 'text'
    element.style.setProperty('-webkit-background-clip', 'text')
    element.style.imageRendering = 'pixelated'
    element.style.color = 'transparent'
  })
}

function relativeLuminance([r, g, b]: Rgb) {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(a: Rgb, b: Rgb) {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}
