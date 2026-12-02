import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { bars, logoHeight, logoViewBox, logoWidth, wordmark } from '@/components/site/logo'

// Social preview images in the landing page's style, drawn with next/og at
// build time: the logo, a serif title and its description on cream at the
// left, and the hero's line art in orange filling the right.

export const ogSize = { width: 1200, height: 630 }

/** What an image says: the title, and a line or two under it. */
export interface OgContent {
  title: string
  description?: string
}

const cream = '#f3f0e8'
const brown = '#3b2720'
const muted = '#7a685e'
const orange = '#ff5a0b'

/** Renders an image as a PNG response. */
export async function renderOgImage(content: OgContent) {
  const [fonts, art] = await Promise.all([loadFonts(), loadArt()])
  return new ImageResponse(
    <div style={{ display: 'flex', width: '100%', height: '100%', background: cream }}>
      <div
        style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px', width: 680 }}
      >
        <Mark />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              display: 'block',
              fontFamily: 'Hedvig',
              fontSize: 64,
              lineHeight: 1.04,
              letterSpacing: -1.5,
              color: brown,
              lineClamp: 2,
            }}
          >
            {content.title}
          </div>
          {content.description && (
            <div
              style={{ display: 'block', fontFamily: 'Switzer', fontSize: 28, lineHeight: 1.35, color: muted, lineClamp: 3 }}
            >
              {content.description}
            </div>
          )}
        </div>
      </div>
      <img src={art} width={520} height={630} alt="" />
    </div>,
    { ...ogSize, fonts: fonts },
  )
}

/** The logo: the orange speed lines and the brown wordmark. */
function Mark() {
  const height = 52
  return (
    // Pulled left a little: the thin speed lines read as starting further in than the text below.
    <svg width={(height * logoWidth) / logoHeight} height={height} viewBox={logoViewBox} style={{ marginLeft: -6 }}>
      <path d={wordmark} fill={brown} />
      {bars.map(([x, y, width]) => (
        <rect key={`${x}:${y}`} x={x} y={y} width={width} height="12.7527" rx="6.37636" fill={orange} />
      ))}
    </svg>
  )
}

/**
 * The hero's line art, cropped to 520 by 630 around the cheetah and printed as cream
 * lines on orange, as a data URL. It was made from public/art/cheetah-lines.jpg with:
 * ffmpeg -i cheetah-lines.jpg -vf "scale=-1:630,crop=520:630:240:0,format=gray,format=rgb24,
 *   lutrgb=r='255+(243-255)*A':g='90+(240-90)*A':b='11+(232-11)*A'" -q:v 3 cheetah-lines-orange.jpg
 * where A is (1-clip((val/255-0.25)/0.65,0,1)), the same levels the hero uses.
 */
async function loadArt() {
  const data = await readFile(join(process.cwd(), 'public/og/cheetah-lines-orange.jpg'))
  return `data:image/jpeg;base64,${data.toString('base64')}`
}

/** One font as ImageResponse takes it. */
type Font = NonNullable<NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts']>[number]

let fontsPromise: Promise<Font[]> | undefined

/**
 * The site's fonts as TrueType, fetched once per build. Satori reads TTF and WOFF only, and
 * Switzer's license does not allow committing its files, so both come from their hosts.
 */
function loadFonts() {
  fontsPromise ??= Promise.all([
    fontFrom('https://fonts.googleapis.com/css2?family=Hedvig+Letters+Serif', 'Hedvig'),
    fontFrom('https://api.fontshare.com/v2/css?f[]=switzer@400', 'Switzer'),
  ])
  return fontsPromise
}

async function fontFrom(stylesheet: string, name: string): Promise<Font> {
  const css = await (await fetch(stylesheet)).text()
  const match = css.match(/url\(['"]?([^'")]+\.ttf)['"]?\)/)
  const url = match?.[1]
  if (url === undefined) throw new Error(`No TrueType font in ${stylesheet}`)
  const response = await fetch(url.startsWith('//') ? `https:${url}` : url)
  if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`)
  return { name: name, data: await response.arrayBuffer(), weight: 400, style: 'normal' }
}
