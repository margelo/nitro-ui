import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import type { ReactElement } from 'react'
import { bars, wordmark } from '@/components/site/logo'

// Social preview images in the landing page's style, drawn with next/og at
// build time. Each design is a 1200×630 layout of a section label, a title and
// a description, with the hero's line art tinted to match (public/og).

export const ogSize = { width: 1200, height: 630 }

export const ogVariants = ['lines', 'dark', 'split', 'splitPlain', 'splitPlainLong', 'orange', 'orangeWhite', 'ruled'] as const
export type OgVariant = (typeof ogVariants)[number]

export function isOgVariant(value: string): value is OgVariant {
  return ogVariants.some((variant) => variant === value)
}

/** What an image says: a small label over the title, the title, and a line under it. */
export interface OgContent {
  section: string
  title: string
  description?: string
}

interface Palette {
  bg: string
  fg: string
  muted: string
  accent: string
  rule: string
}

const light: Palette = { bg: '#f3f0e8', fg: '#3b2720', muted: '#7a685e', accent: '#ff5a0b', rule: '#e4d5c8' }
const dark: Palette = { bg: '#1a120e', fg: '#f3f0e8', muted: '#b3a396', accent: '#ff6a1f', rule: '#3a2a22' }
const orange: Palette = { bg: '#ff5a0b', fg: '#2a1a13', muted: '#4a2410', accent: '#2a1a13', rule: '#ff7a33' }
const orangeWhite: Palette = { bg: '#ff5a0b', fg: '#ffffff', muted: '#ffe6d6', accent: '#ffffff', rule: '#ff7a33' }

/** Renders one design as a PNG response. */
export async function renderOgImage(variant: OgVariant, content: OgContent) {
  const [fonts, art] = await Promise.all([loadFonts(), loadArt(variant)])
  return new ImageResponse(designs[variant](content, art), { ...ogSize, fonts: fonts })
}

const designs: Record<OgVariant, (content: OgContent, art: string | null) => ReactElement> = {
  lines: (content, art) => <Band content={content} art={art} palette={light} />,
  dark: (content, art) => <Band content={content} art={art} palette={dark} />,
  orange: (content, art) => <Band content={content} art={art} palette={orange} orangeMark />,
  orangeWhite: (content, art) => <Band content={content} art={art} palette={orangeWhite} orangeMark />,
  split: (content, art) => <Split content={content} art={art} />,
  splitPlain: (content, art) => <Split content={content} art={art} eyebrow={false} />,
  splitPlainLong: (content, art) => <Split content={content} art={art} eyebrow={false} descriptionLines={3} />,
  ruled: (content) => <Ruled content={content} />,
}

/** The text block: section label, serif title and the description, clamped to fit. `eyebrow` shows the label. */
function Copy({
  content,
  palette,
  titleSize,
  eyebrow = true,
  descriptionLines = 2,
}: {
  content: OgContent
  palette: Palette
  titleSize: number
  eyebrow?: boolean
  /** How many lines the description may take before it is cut off. */
  descriptionLines?: number
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {eyebrow && (
        <div
          style={{
            display: 'flex',
            fontFamily: 'Plex Mono',
            fontSize: 20,
            letterSpacing: 2,
            textTransform: 'uppercase',
            color: palette.accent,
          }}
        >
          {content.section}
        </div>
      )}
      <div
        style={{
          display: 'block',
          fontFamily: 'Hedvig',
          fontSize: titleSize,
          lineHeight: 1.04,
          letterSpacing: -1.5,
          color: palette.fg,
          lineClamp: 2,
        }}
      >
        {content.title}
      </div>
      {content.description && (
        <div
          style={{
            display: 'block',
            fontFamily: 'Switzer',
            fontSize: 28,
            lineHeight: 1.35,
            color: palette.muted,
            lineClamp: descriptionLines,
          }}
        >
          {content.description}
        </div>
      )}
    </div>
  )
}

/** The logo: the orange speed lines and the wordmark in the given colour. */
function Mark({ color, barColor = '#ff5a0b', height = 52 }: { color: string; barColor?: string; height?: number }) {
  return (
    // Pulled left a little: the thin speed lines read as starting further in than the text below.
    <svg width={(height * 1226) / 264} height={height} viewBox="0 0 1226 264" style={{ marginLeft: -6 }}>
      <path d={wordmark} fill={color} />
      {bars.map(([x, y, width]) => (
        <rect key={`${x}:${y}`} x={x} y={y} width={width} height="12.7527" rx="6.37636" fill={barColor} />
      ))}
    </svg>
  )
}

/** 01, 02, 06 and 07: the copy over a band of line art along the bottom, fading up into the background. */
function Band({ content, art, palette, orangeMark = false }: { content: OgContent; art: string | null; palette: Palette; orangeMark?: boolean }) {
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', background: palette.bg, position: 'relative' }}>
      {art && <img src={art} width={1200} height={340} style={{ position: 'absolute', left: 0, bottom: 0 }} alt="" />}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 340,
          backgroundImage: `linear-gradient(${palette.bg}, ${palette.bg}00 70%)`,
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 44, padding: '56px 72px', width: '100%' }}>
        <Mark color={palette.fg} barColor={orangeMark ? palette.fg : '#ff5a0b'} />
        <Copy content={content} palette={palette} titleSize={68} />
      </div>
    </div>
  )
}

/**
 * 03 to 05: the copy on cream at the left, the orange line art filling the right.
 * 04 drops the section label and 05 also lets the description run to three lines.
 */
function Split({
  content,
  art,
  eyebrow = true,
  descriptionLines = 2,
}: {
  content: OgContent
  art: string | null
  eyebrow?: boolean
  descriptionLines?: number
}) {
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', background: light.bg }}>
      <div
        style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px', width: 680 }}
      >
        <Mark color={light.fg} />
        <Copy
          content={content}
          palette={light}
          titleSize={64}
          eyebrow={eyebrow}
          descriptionLines={descriptionLines}
        />
      </div>
      {art && <img src={art} width={520} height={630} alt="" />}
    </div>
  )
}

/** 08: no art, the landing page's ruled column: rules down both sides and across, an orange pixel where they cross. */
function Ruled({ content }: { content: OgContent }) {
  const left = 72
  const right = 1128
  const top = 104
  const bottom = 526
  const rule = (style: Record<string, number | string>) => (
    <div style={{ position: 'absolute', background: light.rule, ...style }} />
  )
  const dot = (x: number, y: number) => (
    <div
      key={`${x}:${y}`}
      style={{ position: 'absolute', left: x - 4, top: y - 4, width: 9, height: 9, background: light.bg, display: 'flex' }}
    >
      <div style={{ margin: 3, width: 3, height: 3, background: light.accent }} />
    </div>
  )
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%', background: light.bg, position: 'relative' }}>
      {rule({ left: left, top: 0, width: 1, height: 630 })}
      {rule({ left: right, top: 0, width: 1, height: 630 })}
      {rule({ left: 0, top: top, width: 1200, height: 1 })}
      {rule({ left: 0, top: bottom, width: 1200, height: 1 })}
      {[dot(left, top), dot(right, top), dot(left, bottom), dot(right, bottom)]}
      <div style={{ position: 'absolute', left: left + 48, top: 27, display: 'flex' }}>
        <Mark color={light.fg} height={50} />
      </div>
      <div style={{ position: 'absolute', left: left + 48, right: 1200 - right + 48, top: top + 56, display: 'flex' }}>
        <Copy content={content} palette={light} titleSize={72} />
      </div>
    </div>
  )
}

/** The line art crop a design uses, as a data URL, or null for designs without art. */
async function loadArt(variant: OgVariant) {
  const files: Record<OgVariant, string | null> = {
    lines: 'band-light.jpg',
    dark: 'band-dark.jpg',
    orange: 'band-orange.jpg',
    orangeWhite: 'band-orange.jpg',
    split: 'side-orange.jpg',
    splitPlain: 'side-orange.jpg',
    splitPlainLong: 'side-orange.jpg',
    ruled: null,
  }
  const file = files[variant]
  if (file === null) return null
  const data = await readFile(join(process.cwd(), 'public/og', file))
  return `data:image/jpeg;base64,${data.toString('base64')}`
}

/** One font as ImageResponse takes it. */
type Font = NonNullable<NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts']>[number]

let fontsPromise: Promise<Font[]> | undefined

/**
 * The site's fonts as TrueType, fetched once per build. Satori reads TTF and WOFF only, and
 * Switzer's license does not allow committing its files, so all three come from their hosts.
 */
function loadFonts() {
  fontsPromise ??= Promise.all([
    fontFrom('https://fonts.googleapis.com/css2?family=Hedvig+Letters+Serif', 'Hedvig', 400),
    fontFrom('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500', 'Plex Mono', 500),
    fontFrom('https://api.fontshare.com/v2/css?f[]=switzer@400', 'Switzer', 400),
  ])
  return fontsPromise
}

async function fontFrom(stylesheet: string, name: string, weight: 400 | 500): Promise<Font> {
  const css = await (await fetch(stylesheet)).text()
  const match = css.match(/url\(['"]?([^'")]+\.ttf)['"]?\)/)
  const url = match?.[1]
  if (url === undefined) throw new Error(`No TrueType font in ${stylesheet}`)
  const response = await fetch(url.startsWith('//') ? `https:${url}` : url)
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`)
  return { name: name, data: await response.arrayBuffer(), weight: weight, style: 'normal' }
}
