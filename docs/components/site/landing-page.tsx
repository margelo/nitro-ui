import Link from 'next/link'
import closing from './closing.module.css'
import { CodeCard } from './code-sample'
import sample from './code-sample.module.css'
import { CopyCommand } from './copy-command'
import { Dither, type DitherArt } from './dither'
import { Drift } from './drift'
import { createCommand, Hero } from './hero'
import { cheetahLinesCopyTop, cheetahLinesLow, cheetahLinesPlacement, cheetahLinesSlowVideo } from './hero-art'
import { OneFrame } from './how-it-works'
import { ArrowIcon, ReasonIcon } from './icons'
import styles from './site.module.css'

/**
 * The hero's line art cropped to the waves above the cheetah, so the page ends on the lines it opens with,
 * turned around into page-coloured lines on orange.
 */
const closingArt: DitherArt = { src: '/art/cheetah-lines.jpg', top: 0.2, levels: [0.25, 0.9], ink: true, invert: true }

export function LandingPage() {
  return (
    <>
      <Hero
        art={cheetahLinesLow}
        heroStyle="fade"
        headingLevel="h1"
        artPlacement={cheetahLinesPlacement}
        copyTop={cheetahLinesCopyTop}
        video={cheetahLinesSlowVideo}
      />
      <OneFrame marker="legend" id="how-it-works" />
      <Why />
      <CodeSample />
      <Closing />
    </>
  )
}

function Why() {
  const reasons = [
    {
      icon: 'typescript',
      title: 'TypeScript all the way',
      detail: 'The language coding agents write best, from your screens down to native module specs.',
    },
    {
      icon: 'react',
      title: 'It is React',
      detail: 'Components, hooks and state work the way people and agents already know them.',
    },
    {
      icon: 'skills',
      title: 'Skills in every app',
      detail: 'New apps ship agent skills that point to the SDK docs, so even small, fast models get it right.',
    },
  ] satisfies { icon: Parameters<typeof ReasonIcon>[0]['name']; title: string; detail: string }[]
  return (
    <section className={styles.band} id="why">
      <div className={`${styles.col} ${styles.sectionTop}`}>
        <div className={styles.featureHead}>
          <h2>Your agent already knows it</h2>
        </div>
        <div className={`${styles.ruled} ${styles.three}`}>
          {reasons.map((reason) => (
            <div key={reason.title} className={styles.lesson}>
              <ReasonIcon name={reason.icon} />
              <h3>{reason.title}</h3>
              <p>{reason.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/** A shortened version of the screen in the docs' first-screen guide. */
function CodeSample() {
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${sample.landing}`}>
        <div className={styles.heading}>
          <h2>A native screen in one component</h2>
          <p>A real text field and a live preview of what you type, without touching Swift or Kotlin.</p>
          <Link className={`${styles.btn} ${styles.outline}`} href="/docs/first-screen">
            <Drift />
            Build your first screen
            <ArrowIcon />
          </Link>
        </div>
        <CodeCard header={false} numbers={false} />
      </div>
    </section>
  )
}

/**
 * The closing call to action; `art` swaps its picture for the playground's ideas
 * and `fade` adds a fade into the page at its top.
 */
export function Closing({ art = closingArt, fade = false }: { art?: DitherArt; fade?: boolean }) {
  return (
    <section className={`${styles.band} ${styles.closing}`} id="get-started">
      <div className={`${styles.col} ${closing.col}`}>
        <div className={`${styles.art} ${closing.clip} ${fade ? '' : closing.noFade}`}>
          <Dither art={art} />
        </div>
        <div className={styles.closingCopy}>
          <h2>Start building</h2>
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
