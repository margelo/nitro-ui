import Link from 'next/link'
import type { ReactNode } from 'react'
import styles from './site.module.css'

// The frame of a temporary playground page: ideas for one part of the landing
// page, each under a numbered strip, so one can be picked and the rest deleted.

export function PlaygroundIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${styles.band} ${styles.intro}`}>
      <div className={styles.col}>
        <Link className={styles.back} href="/">
          ← Back to the landing page
        </Link>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </section>
  )
}

/** One idea's number, name and a line on what it does, in a ruled strip above the idea itself. */
export function IdeaStrip({ number, name, children }: { number: string; name: string; children: ReactNode }) {
  return (
    <section className={`${styles.band} ${styles.idea}`}>
      <div className={styles.col}>
        <span className={`${styles.label} ${styles.ideaNumber}`}>{number}</span>
        <span className={styles.ideaName}>{name}</span>
        <span className={styles.ideaNote}>{children}</span>
      </div>
    </section>
  )
}
