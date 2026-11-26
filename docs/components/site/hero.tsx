import Link from 'next/link'
import { CopyCommand } from './copy-command'
import { Dither, type DitherArt } from './dither'
import { Drift } from './drift'
import { TintedVideo, type VideoSources } from './tinted-video'
import styles from './site.module.css'

export const createCommand = 'bunx create-react-nitro@latest MyApp'

export const headline = 'The native React we always wanted.'
export const lede = 'Real UIKit and Android views, with Swift and Kotlin one call away.'

/**
 * How a hero sits on its photo: `fade` keeps the photo low and fades it into
 * the page under the type; `full` fills the band with it; `dark` fills the band
 * with a dark photo and turns the type, grid lines and buttons light.
 */
export type HeroStyle = 'fade' | 'full' | 'dark'

interface HeroProps {
  art: DitherArt
  heroStyle: HeroStyle
  /** Centres the copy top to bottom instead of setting it from the top. */
  centered?: boolean
  /** The landing page's hero is its h1; the image ideas repeat it as plain text. */
  headingLevel: 'h1' | 'p'
  /** Places the photo in the band, in pixels, instead of the style's default. */
  artPlacement?: { top: number; height: number }
  /** Sets the copy this many pixels from the band's top instead of the style's default. */
  copyTop?: number
  /** A looping black-and-white video to tint and play in place of the photo. */
  video?: VideoSources
}

/** The page's opening: the headline, one line under it and the ways in, over a dithered photo. */
export function Hero({ art, heroStyle, centered = false, headingLevel, artPlacement, copyTop, video }: HeroProps) {
  const classes = [styles.band, styles.hero]
  if (heroStyle !== 'fade') classes.push(styles.full)
  if (heroStyle === 'dark') classes.push(styles.onDark)
  if (centered) classes.push(styles.centered)
  const Heading = headingLevel
  const textMap = art.textMap ? { 'data-text-map': '' } : {}

  return (
    <section className={classes.join(' ')} data-hero="">
      <div className={`${styles.col} ${styles.noCross}`}>
        <div className={styles.art} style={artPlacement ? { top: artPlacement.top, height: artPlacement.height } : undefined}>
          {video ? <TintedVideo sources={video} /> : <Dither art={art} />}
        </div>
        <svg className={styles.slantLines} aria-hidden>
          <rect
            width="100%"
            height="100%"
            fill={heroStyle === 'dark' ? 'url(#slant-light)' : 'url(#slant)'}
          />
        </svg>
        <div className={styles.heroCopy} style={copyTop === undefined ? undefined : { paddingTop: copyTop }}>
          <Heading className={styles.headline} {...textMap}>
            {headline}
          </Heading>
          <p className={styles.lede} {...textMap}>
            {lede}
          </p>
          <div className={styles.actions}>
            <CopyCommand command={createCommand} />
            <Link className={`${styles.btn} ${styles.outline} ${styles.borderless}`} href="/docs">
              <Drift />
              Read the docs
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
