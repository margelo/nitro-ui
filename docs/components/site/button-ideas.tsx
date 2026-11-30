import type { ReactNode } from 'react'
import fx from './button-ideas.module.css'
import { Drift } from './drift'
import { createCommand } from './hero'
import { ArrowIcon, CopyIcon } from './icons'
import { IdeaStrip, PlaygroundIntro } from './playground'
import styles from './site.module.css'

// A temporary page of hover ideas for the site's buttons.
// Delete it and its route once one is picked.

const ideas: { number: string; name: string; note: string; className: string; drift?: boolean; roll?: boolean }[] = [
  { number: '01', name: 'Pixel dust', note: 'What the buttons do now, for comparison.', className: '', drift: true },
  { number: '02', name: 'Tint', note: 'Filled buttons lighten a step, outlined ones pick up the strip colour.', className: fx.tint },
  {
    number: '03',
    name: 'Lift',
    note: 'The tint with a 1px rise and a hard shadow; pressing sets it back down.',
    className: fx.lift,
  },
  { number: '04', name: 'Nudge', note: 'The tint, and the icon moves a few pixels the way it points.', className: fx.nudge },
  { number: '05', name: 'Orange', note: 'Filled buttons turn the accent orange, outlined ones get orange type.', className: fx.orange },
  {
    number: '06',
    name: 'Underline',
    note: 'Outlined buttons draw a line under the label from the left; filled ones tint.',
    className: fx.underline,
  },
  { number: '07', name: 'Ring', note: 'An orange ring around the button, the same as a focus ring.', className: fx.ring },
  { number: '08', name: 'Sweep', note: 'Orange fills in from the left behind the label.', className: fx.sweep },
  {
    number: '09',
    name: 'Stepped fill',
    note: 'Orange rises from the bottom in four hard steps: a nod to the pixels without the noise.',
    className: fx.stepped,
  },
  { number: '10', name: 'Roll', note: 'The label slides up and rolls back in from below.', className: fx.roll, roll: true },
]

/** A label that the Roll idea can slide; other ideas show it as plain text. */
function Label({ roll, children }: { roll: boolean; children: string }) {
  if (!roll) return children
  return (
    <span className={fx.label}>
      <span>{children}</span>
    </span>
  )
}

/** The site's four kinds of button, inert, in one idea's hover style. */
function Buttons({ drift = false, roll = false }: { drift?: boolean; roll?: boolean }) {
  const dust: ReactNode = drift ? <Drift /> : null
  return (
    <div className={fx.row}>
      <button type="button" className={`${styles.btn} ${styles.primary} ${styles.small} ${fx.b} ${fx.p}`}>
        {dust}
        <Label roll={roll}>Get started</Label>
      </button>
      <button type="button" className={`${styles.btn} ${styles.primary} ${styles.command} ${fx.b} ${fx.p}`}>
        {dust}
        <span className={`${styles.prompt} ${fx.prompt}`}>$</span>
        <Label roll={roll}>{createCommand}</Label>
        <CopyIcon />
      </button>
      <button type="button" className={`${styles.btn} ${styles.outline} ${styles.borderless} ${fx.b} ${fx.o}`}>
        {dust}
        <Label roll={roll}>Read the docs</Label>
      </button>
      <button type="button" className={`${styles.btn} ${styles.outline} ${fx.b} ${fx.o}`}>
        {dust}
        <Label roll={roll}>Build your first screen</Label>
        <ArrowIcon />
      </button>
    </div>
  )
}

/** Each hover idea on the site's real buttons, numbered. */
export function ButtonIdeas() {
  return (
    <>
      <PlaygroundIntro title="Button hover ideas">
        Hover each row. Every idea is plain CSS on the site&apos;s real buttons, in light and dark.
      </PlaygroundIntro>
      {ideas.map((idea) => (
        <div key={idea.number}>
          <IdeaStrip number={idea.number} name={idea.name}>
            {idea.note}
          </IdeaStrip>
          <section className={styles.band}>
            <div className={`${styles.col} ${idea.className}`}>
              <Buttons drift={idea.drift} roll={idea.roll} />
            </div>
          </section>
        </div>
      ))}
    </>
  )
}
