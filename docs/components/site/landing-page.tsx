import Link from 'next/link'
import { CopyCommand } from './copy-command'
import { Dither, type DitherArt } from './dither'
import { Drift } from './drift'
import { createCommand, Hero } from './hero'
import { cheetahLinesCopyTop, cheetahLinesLow, cheetahLinesPlacement, cheetahLinesSlowVideo } from './hero-art'
import { OneFrame } from './how-it-works'
import { ArrowIcon, ReasonIcon } from './icons'
import styles from './site.module.css'

const closingArt: DitherArt = { src: '/art/hero.jpg', top: 0.55, levels: [0.1, 0.85], gamma: 0.8 }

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

const K = ({ children }: { children: string }) => <span className={styles.k}>{children}</span>
const S = ({ children }: { children: string }) => <span className={styles.s}>{children}</span>
const T = ({ children }: { children: string }) => <span className={styles.t}>{children}</span>
const D = ({ children }: { children: string }) => <span className={styles.d}>{children}</span>

/** A shortened version of the screen in the docs' first-screen guide. */
function CodeSample() {
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.outcome}`}>
        <div className={styles.heading}>
          <h2>A native screen in one component</h2>
          <p>A real text field and a live preview of what you type, without touching Swift or Kotlin.</p>
          <Link className={`${styles.btn} ${styles.outline}`} href="/docs/first-screen">
            <Drift />
            Build your first screen
            <ArrowIcon />
          </Link>
        </div>
        <div className={styles.card}>
          <div className={styles.bar}>
            <span className={`${styles.barTitle} ${styles.label}`}>src/App.tsx</span>
          </div>
          <pre className={styles.code}>
            <code>
              <K>import</K> {'{ useState } '}
              <K>from</K> <S>{"'react'"}</S>
              {'\n'}
              <K>import</K> {'{ Text, TextInput, View, useSafeAreaInsets } '}
              <K>from</K> <S>{"'react-nitro-renderer'"}</S>
              {'\n\n'}
              <K>export function</K> <T>App</T>
              {'() {\n  '}
              <K>const</K>
              {" [note, setNote] = useState("}
              <S>{"''"}</S>
              {')\n  '}
              <K>const</K>
              {' insets = useSafeAreaInsets()\n\n  '}
              <K>return</K>
              {' (\n    '}
              <D>{'<'}</D>
              <T>View</T>
              {' layout={{ flex: 1, paddingTop: insets.top + 24, paddingHorizontal: 20 }}'}
              <D>{'>'}</D>
              {'\n      '}
              <D>{'<'}</D>
              <T>Text</T>
              {' fontSize={28} fontWeight='}
              <S>{'"bold"'}</S>
              <D>{'>'}</D>
              {'Field notes'}
              <D>{'</'}</D>
              <T>Text</T>
              <D>{'>'}</D>
              {'\n      '}
              <D>{'<'}</D>
              <T>TextInput</T>
              {'\n        placeholder='}
              <S>{'"What did you notice?"'}</S>
              {'\n        onTextChanged={(change) => setNote(change.text)}\n      '}
              <D>{'/>'}</D>
              {'\n      '}
              <D>{'<'}</D>
              <T>Text</T>
              <D>{'>'}</D>
              {'{note}'}
              <D>{'</'}</D>
              <T>Text</T>
              <D>{'>'}</D>
              {'\n    '}
              <D>{'</'}</D>
              <T>View</T>
              <D>{'>'}</D>
              {'\n  )\n}'}
            </code>
          </pre>
        </div>
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section className={`${styles.band} ${styles.closing}`} id="get-started">
      <div className={styles.col}>
        <div className={styles.art}>
          <Dither art={closingArt} />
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
