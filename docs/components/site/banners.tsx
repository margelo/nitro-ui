'use client'

import { useEffect, useRef } from 'react'
import { createCommand, headline, lede } from './hero'
import { bars, logoHeight, wordmark } from './logo'
import styles from './site.module.css'

// A temporary page of newsletter banners built from the hero, each drawn on a
// 1200×600 canvas so it downloads as a PNG at exactly that size.

const W = 1200
const H = 600
const ORANGE = '#ff5a0b'
const CREAM = '#f3f0e8'
const BROWN = '#3b2720'
const DARK = '#1a120e'

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => {
  const v = Number.parseInt(hex.slice(1), 16)
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255]
}

interface Banner {
  id: string
  name: string
  note: string
  paper: string
  ink: string
  text: string
  muted: string
  /** Where the drawing sits: a box in the banner, filled by the drawing like `object-fit: cover`, cropped from the bottom. */
  art: { x: number; y: number; w: number; h: number }
  /** How much of the drawing's top fades into the paper, 0 to 1 of its height. */
  fade: number
  align: 'center' | 'left'
  /** Top of the headline. */
  textTop: number
  headlineSize: number
  showLede: boolean
  showCommand: boolean
  /** A size other than the newsletter's 1200×600, in layout pixels, drawn at `ratio` times for sharp screens. */
  size?: { w: number; h: number; ratio: number }
}

const banners: Banner[] = [
  {
    id: 'hero',
    name: 'Hero',
    note: 'The landing hero as a banner: centred copy, the cheetah running underneath.',
    paper: CREAM,
    ink: ORANGE,
    text: BROWN,
    muted: BROWN,
    art: { x: 0, y: 150, w: W, h: 450 },
    fade: 0.75,
    align: 'center',
    textTop: 120,
    headlineSize: 80,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'dark',
    name: 'Dark',
    note: 'The same layout in the dark theme: orange lines on dark brown.',
    paper: DARK,
    ink: ORANGE,
    text: CREAM,
    muted: '#ffffff',
    art: { x: 0, y: 150, w: W, h: 450 },
    fade: 0.75,
    align: 'center',
    textTop: 120,
    headlineSize: 80,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'left',
    name: 'Left',
    note: 'Headline set left over open space, the cheetah filling the lower right.',
    paper: CREAM,
    ink: ORANGE,
    text: BROWN,
    muted: BROWN,
    art: { x: 0, y: 160, w: W, h: 440 },
    fade: 0.55,
    align: 'left',
    textTop: 112,
    headlineSize: 88,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'left-dark',
    name: 'Left, dark',
    note: 'The left layout in the dark theme: orange lines on dark brown, cream type.',
    paper: DARK,
    ink: ORANGE,
    text: CREAM,
    muted: BROWN,
    art: { x: 0, y: 160, w: W, h: 440 },
    fade: 0.55,
    align: 'left',
    textTop: 112,
    headlineSize: 88,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'left-orange',
    name: 'Left, orange',
    note: 'The left layout on orange, drawing and type in cream.',
    paper: ORANGE,
    ink: CREAM,
    text: CREAM,
    muted: BROWN,
    art: { x: 0, y: 160, w: W, h: 440 },
    fade: 0.55,
    align: 'left',
    textTop: 112,
    headlineSize: 88,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'big',
    name: 'Headline only',
    note: 'Just the logo, a big headline and the cheetah, for a quiet header image.',
    paper: CREAM,
    ink: ORANGE,
    text: BROWN,
    muted: BROWN,
    art: { x: 0, y: 160, w: W, h: 440 },
    fade: 0.75,
    align: 'center',
    textTop: 130,
    headlineSize: 96,
    showLede: false,
    showCommand: false,
  },
  {
    id: 'orange',
    name: 'Orange',
    note: 'An orange ground with the drawing and type in cream, the boldest of the five.',
    paper: ORANGE,
    ink: CREAM,
    text: CREAM,
    muted: '#ffffff',
    art: { x: 0, y: 150, w: W, h: 450 },
    fade: 0.75,
    align: 'center',
    textTop: 120,
    headlineSize: 80,
    showLede: true,
    showCommand: false,
  },
  {
    id: 'readme-light',
    name: 'README, light',
    note: 'A 1280×400 GitHub README banner, exported at 2× (2560×800). Pair it with the dark one in a <picture> so it follows the reader\'s theme.',
    paper: CREAM,
    ink: ORANGE,
    text: BROWN,
    muted: BROWN,
    art: { x: 0, y: 90, w: 1280, h: 310 },
    fade: 1.1,
    align: 'center',
    textTop: 0,
    headlineSize: 60,
    showLede: false,
    showCommand: false,
    size: { w: 1280, h: 400, ratio: 2 },
  },
  {
    id: 'readme-dark',
    name: 'README, dark',
    note: 'The README banner for GitHub\'s dark theme.',
    paper: DARK,
    ink: ORANGE,
    text: CREAM,
    muted: CREAM,
    art: { x: 0, y: 90, w: 1280, h: 310 },
    fade: 1.1,
    align: 'center',
    textTop: 0,
    headlineSize: 60,
    showLede: false,
    showCommand: false,
    size: { w: 1280, h: 400, ratio: 2 },
  },
]

export function Banners() {
  return (
    <div className={styles.banners}>
      {banners.map((banner, index) => (
        <BannerCard key={banner.id} banner={banner} number={index + 1} />
      ))}
    </div>
  )
}

function BannerCard({ banner, number }: { banner: Banner; number: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const photo = new Image()
    photo.onload = () => {
      document.fonts.ready.then(() => draw(canvas, banner, photo))
    }
    photo.src = '/art/cheetah-lines.jpg'
  }, [banner])

  const download = () => {
    const canvas = ref.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `nitro-ui-banner-${number}-${banner.id}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <figure className={styles.bannerCard}>
      <figcaption className={styles.bannerCaption}>
        <span className={`${styles.label} ${styles.ideaNumber}`}>{String(number).padStart(2, '0')}</span>
        <span className={styles.ideaName}>{banner.name}</span>
        <span className={styles.ideaNote}>{banner.note}</span>
        <button type="button" className={`${styles.btn} ${styles.primary} ${styles.small}`} onClick={download}>
          Download PNG
        </button>
      </figcaption>
      <canvas
        ref={ref}
        width={(banner.size?.w ?? W) * (banner.size?.ratio ?? 1)}
        height={(banner.size?.h ?? H) * (banner.size?.ratio ?? 1)}
        className={styles.bannerCanvas}
      />
    </figure>
  )
}

/** A CSS font family from a custom property the page sets, such as next/font's variables. */
function fontFamily(variable: string, fallback: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim()
  const site = document.querySelector(`.${styles.site}`)
  const scoped = site ? getComputedStyle(site).getPropertyValue(variable).trim() : ''
  return `${scoped || value || ''}${scoped || value ? ', ' : ''}${fallback}`
}

function draw(canvas: HTMLCanvasElement, banner: Banner, photo: HTMLImageElement) {
  const context = canvas.getContext('2d')
  if (!context) return
  const { w: BW, h: BH, ratio } = banner.size ?? { w: W, h: H, ratio: 1 }
  // Lay out in banner pixels and draw at `ratio` times.
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.fillStyle = banner.paper
  context.fillRect(0, 0, BW, BH)
  drawInk(context, banner, photo, ratio)

  const serif = fontFamily('--font-hedvig', 'Georgia, serif')
  const sans = 'Switzer, ui-sans-serif, system-ui, sans-serif'
  const mono = fontFamily('--font-plex-mono', 'ui-monospace, Menlo, monospace')
  const margin = 64

  // Logo, top left.
  // On the orange banner the mark's bars turn cream so they don't vanish.
  drawLogo(context, margin, banner.align === 'left' ? margin : 44, 48, banner.text, banner.paper === ORANGE ? CREAM : ORANGE)

  // Headline, wrapped to the column.
  context.fillStyle = banner.text
  context.textBaseline = 'top'
  context.textAlign = banner.align === 'center' ? 'center' : 'left'
  const x = banner.align === 'center' ? BW / 2 : margin
  context.font = `400 ${banner.headlineSize}px ${serif}`
  // The README banner's narrower column keeps the headline to two even lines.
  const maxWidth = banner.size ? 720 : banner.align === 'center' ? 900 : 760
  const lines = wrap(context, headline, maxWidth)
  const lineHeight = banner.headlineSize * 1.02
  // Centred banners set the whole text block in the vertical middle.
  context.font = `400 26px ${sans}`
  const ledeLineCount = banner.showLede ? wrap(context, lede, banner.align === 'center' ? 860 : 640).length : 0
  const blockHeight = lines.length * lineHeight + (ledeLineCount > 0 ? 22 + ledeLineCount * 36 : 0)
  // Centred banners set the text block in the middle; left ones in the bottom left, the margin from the edges.
  // The README banners sit their headline a little below the middle, clear of the logo.
  const top = banner.align === 'center' ? (BH - blockHeight) / 2 + (banner.size ? 20 : 0) : BH - margin - blockHeight + 8
  context.font = `400 ${banner.headlineSize}px ${serif}`
  lines.forEach((line, index) => context.fillText(line, x, top + index * lineHeight))
  let y = top + lines.length * lineHeight + 22

  if (banner.showLede) {
    context.fillStyle = banner.text
    context.font = `400 26px ${sans}`
    const ledeLines = wrap(context, lede, banner.align === 'center' ? 860 : 640)
    ledeLines.forEach((line, index) => context.fillText(line, x, y + index * 36))
    y += ledeLines.length * 28 + 22
  }

  if (banner.showCommand) {
    context.font = `500 16px ${mono}`
    const text = `$ ${createCommand}`
    const padX = 18
    const width = context.measureText(text).width + padX * 2
    const height = 40
    const left = banner.align === 'center' ? BW / 2 - width / 2 : margin
    context.fillStyle = banner.text
    roundRect(context, left, y, width, height, 8)
    context.fill()
    context.fillStyle = banner.paper
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    context.fillText(text, left + padX, y + height / 2 + 1)
  }
}

/** The drawing as ink in the banner's ink colour over its paper, the top faded into the paper. */
function drawInk(context: CanvasRenderingContext2D, banner: Banner, photo: HTMLImageElement, ratio: number) {
  // putImageData ignores the context's scale, so the drawing works in device pixels.
  const x = Math.round(banner.art.x * ratio)
  const y = Math.round(banner.art.y * ratio)
  const w = Math.round(banner.art.w * ratio)
  const h = Math.round(banner.art.h * ratio)
  const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight)
  const cropW = w / scale
  const cropH = h / scale
  const scratch = document.createElement('canvas')
  scratch.width = w
  scratch.height = h
  const sampler = scratch.getContext('2d', { willReadFrequently: true })
  if (!sampler) return
  // Cover, anchored to the bottom so the cheetah stays in.
  sampler.drawImage(photo, (photo.naturalWidth - cropW) / 2, photo.naturalHeight - cropH, cropW, cropH, 0, 0, w, h)
  const data = sampler.getImageData(0, 0, w, h)
  const ink = rgb(banner.ink)
  const paper = rgb(banner.paper)
  const [black, white] = [0.25, 0.9]
  for (let row = 0; row < h; row++) {
    // Fade: no ink at the top, full ink below `fade` of the height.
    const fade = Math.min(1, row / (h * banner.fade))
    for (let col = 0; col < w; col++) {
      const i = (row * w + col) * 4
      const luminance = (0.2126 * (data.data[i] ?? 0) + 0.7152 * (data.data[i + 1] ?? 0) + 0.0722 * (data.data[i + 2] ?? 0)) / 255
      const amount = (1 - Math.max(0, Math.min(1, (luminance - black) / (white - black)))) * fade
      data.data[i] = paper[0] + (ink[0] - paper[0]) * amount
      data.data[i + 1] = paper[1] + (ink[1] - paper[1]) * amount
      data.data[i + 2] = paper[2] + (ink[2] - paper[2]) * amount
      data.data[i + 3] = 255
    }
  }
  context.putImageData(data, x, y)
}

function drawLogo(context: CanvasRenderingContext2D, x: number, y: number, height: number, text: string, mark: string) {
  const scale = height / logoHeight
  context.save()
  context.translate(x, y)
  context.scale(scale, scale)
  context.fillStyle = text
  context.fill(new Path2D(wordmark))
  context.fillStyle = mark
  for (const [bx, by, bw] of bars) {
    roundRect(context, bx, by, bw, 12.7527, 6.37636)
    context.fill()
  }
  context.restore()
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  context.beginPath()
  context.roundRect(x, y, w, h, r)
}

function wrap(context: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && context.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines
}
