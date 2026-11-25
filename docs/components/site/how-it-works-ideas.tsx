import type { CSSProperties } from 'react'
import { Dither, type DitherArt } from './dither'
import styles from './how-it-works.module.css'
import { IdeaStrip, PlaygroundIntro } from './playground'
import site from './site.module.css'

// A temporary page of ideas for the landing page's How it works section.
// Delete it and its route once one is picked.

const mainThread = {
  title: 'Rendering on the main thread',
  detail:
    'React updates native views synchronously on the main thread, the way platform code does. Nothing waits on an async render pass.',
}
const nitro = {
  title: 'Native calls through Nitro',
  detail: 'Swift and Kotlin modules are called through typed bindings that Nitro generates from your TypeScript spec.',
}

export function HowItWorksIdeas() {
  return (
    <>
      <PlaygroundIntro title="How it works ideas">
        The same two points in four treatments, each in the site&apos;s ruled column like the real section.
      </PlaygroundIntro>

      <IdeaStrip number="01" name="One frame">
        The main thread as a timeline: a tap, React&apos;s render and commit, and the native views updating in one frame while a
        playhead sweeps across. Brackets underneath mark which parts run in JavaScript and which run natively.
      </IdeaStrip>
      <OneFrame marker="brackets" />

      <IdeaStrip number="01b" name="One frame, with a legend">
        Idea 01 with a colour key under the timeline in place of the brackets.
      </IdeaStrip>
      <OneFrame marker="legend" />

      <IdeaStrip number="02" name="Layers">
        The stack drawn in the logo&apos;s slant, from your components down to the platform&apos;s views, with dots falling
        through it along the logo&apos;s lines.
      </IdeaStrip>
      <Layers />

      <IdeaStrip number="03" name="Bento">
        Two cells, each a small picture of one point: work circling the main thread, and a TypeScript spec turning into Swift.
      </IdeaStrip>
      <Bento />

      <IdeaStrip number="04" name="Statements">
        Both points as big lines on a dark, dithered launch photo, set on opposite sides like the hero&apos;s headline.
      </IdeaStrip>
      <Statements />
    </>
  )
}

function Heading() {
  return (
    <div className={site.featureHead}>
      <h2>How it works</h2>
    </div>
  )
}

/** Both points, side by side; `stacked` sets them one under the other for a narrow column. */
function Points({ stacked = false }: { stacked?: boolean }) {
  return (
    <div className={stacked ? styles.pointsStacked : styles.points}>
      {[mainThread, nitro].map((point) => (
        <div key={point.title} className={styles.point}>
          <h3>{point.title}</h3>
          <p>{point.detail}</p>
        </div>
      ))}
    </div>
  )
}

/** A block on the timeline, placed by its start and width as percentages of the frame. */
function Block({ from, width, label, native = false }: { from: number; width: number; label: string; native?: boolean }) {
  const place: CSSProperties & Record<'--from' | '--width', string> = { '--from': `${from}%`, '--width': `${width}%` }
  return (
    <div className={`${styles.block} ${native ? styles.blockNative : ''}`} style={place}>
      {label}
    </div>
  )
}

/** Which side runs a stretch of the frame, drawn under the blocks it spans. */
function Zone({ from, width, label, native = false }: { from: number; width: number; label: string; native?: boolean }) {
  const place: CSSProperties & Record<'--from' | '--width', string> = { '--from': `${from}%`, '--width': `${width}%` }
  return (
    <div className={`${styles.zone} ${native ? styles.zoneNative : ''}`} style={place}>
      <span className={styles.mono}>{label}</span>
    </div>
  )
}

/**
 * The main thread as one frame's timeline. `brackets` marks the JavaScript and
 * native stretches under the blocks; `legend` keys the block colours instead.
 */
function OneFrame({ marker }: { marker: 'brackets' | 'legend' }) {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.column}`}>
        <Heading />
        <div className={styles.frame} aria-hidden>
          <div className={styles.bracketLine}>
            <span className={styles.mono}>One frame on the main thread</span>
          </div>
          <div className={styles.track}>
            <Block from={0} width={12} label="Tap" native />
            <Block from={12} width={30} label="React renders" />
            <Block from={42} width={16} label="Commit" />
            <Block from={58} width={22} label="UIKit updates" native />
            <span className={`${styles.mono} ${styles.idle}`}>Idle</span>
            <div className={styles.sweep} />
          </div>
          {marker === 'brackets' ? (
            <div className={styles.zones}>
              <Zone from={0} width={12} label="Native" native />
              <Zone from={12} width={46} label="JavaScript" />
              <Zone from={58} width={22} label="Native" native />
            </div>
          ) : (
            <div className={styles.legend}>
              <span className={`${styles.mono} ${styles.legendItem}`}>
                <span className={styles.swatch} />
                JavaScript
              </span>
              <span className={`${styles.mono} ${styles.legendItem}`}>
                <span className={`${styles.swatch} ${styles.swatchNative}`} />
                Native
              </span>
            </div>
          )}
        </div>
        <Points />
      </div>
    </section>
  )
}

function Layers() {
  const layers = [
    { name: 'Your components', note: 'TSX', className: styles.layerTop },
    { name: 'React Nitro renderer', note: 'Main thread', className: '' },
    { name: 'Nitro', note: 'Typed bindings', className: '' },
    { name: 'UIKit and Android views', note: 'Native', className: styles.layerBottom },
  ]
  const drops = [
    { x: '34%', delay: '0s' },
    { x: '52%', delay: '0.6s' },
    { x: '70%', delay: '1.2s' },
    { x: '88%', delay: '1.8s' },
  ]
  return (
    <section className={site.band}>
      <div className={`${site.col} ${site.outcome}`}>
        <div className={site.heading}>
          <h2>How it works</h2>
          <Points stacked />
        </div>
        <div className={styles.layers} aria-hidden>
          {layers.map((layer) => (
            <div key={layer.name} className={`${styles.layer} ${layer.className}`}>
              <b>{layer.name}</b>
              <span className={styles.mono}>{layer.note}</span>
            </div>
          ))}
          <div className={styles.drops}>
            {drops.map((drop) => {
              const place: CSSProperties & Record<'--x' | '--delay', string> = { '--x': drop.x, '--delay': drop.delay }
              return <span key={drop.x} className={styles.drop} style={place} />
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

function Bento() {
  const labels: { text: string; style: CSSProperties }[] = [
    { text: 'Touch', style: { top: '6%', left: '50%', transform: 'translate(-50%, -100%)' } },
    { text: 'Render', style: { top: '50%', right: '-6%', transform: 'translate(100%, -50%)' } },
    { text: 'Commit', style: { bottom: '6%', left: '50%', transform: 'translate(-50%, 100%)' } },
    { text: 'Draw', style: { top: '50%', left: '-6%', transform: 'translate(-100%, -50%)' } },
  ]
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.column}`}>
        <Heading />
        <div className={styles.bento}>
          <div className={styles.cell}>
            <div className={styles.cellArt} aria-hidden>
              <div className={styles.orbit}>
                <span className={`${styles.mono} ${styles.orbitCenter}`}>Main thread</span>
                <div className={styles.orbitArm}>
                  <span className={styles.orbitDot} />
                </div>
                {labels.map((label) => (
                  <span key={label.text} className={`${styles.mono} ${styles.orbitLabel}`} style={label.style}>
                    {label.text}
                  </span>
                ))}
              </div>
            </div>
            <div className={styles.point}>
              <h3>{mainThread.title}</h3>
              <p>{mainThread.detail}</p>
            </div>
          </div>
          <div className={styles.cell}>
            <div className={styles.cellArt} aria-hidden>
              <div className={styles.flow}>
                <div className={styles.snippet}>
                  <span className={`${styles.mono} ${styles.snippetName}`}>Greeter.nitro.ts</span>
                  {'getMessage(): string'}
                </div>
                <div className={styles.wire}>
                  <span className={`${styles.mono} ${styles.wireLabel}`}>Nitrogen</span>
                </div>
                <div className={styles.snippet}>
                  <span className={`${styles.mono} ${styles.snippetName}`}>HybridGreeter.swift</span>
                  {'func getMessage()\n  -> String'}
                </div>
              </div>
            </div>
            <div className={styles.point}>
              <h3>{nitro.title}</h3>
              <p>{nitro.detail}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The launch photo again, cropped onto the dark sky so the big type has room. */
const statementsArt: DitherArt = { src: '/art/launch.jpg', zoom: 1.6, x: 0.15, top: 0.35, levels: [0.18, 0.75], gamma: 0.9 }

function Statements() {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${site.noCross} ${styles.statements}`}>
        <div className={styles.statementsArt}>
          <Dither art={statementsArt} />
        </div>
        <div className={styles.statement}>
          <span className={styles.mono}>How it works</span>
          <h3>Renders on the main thread.</h3>
          <p>{mainThread.detail}</p>
        </div>
        <div className={styles.statement}>
          <span className={styles.mono}>Native calls</span>
          <h3>Talks to Swift and Kotlin through Nitro.</h3>
          <p>{nitro.detail}</p>
        </div>
      </div>
    </section>
  )
}
