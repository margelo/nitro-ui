import Link from 'next/link'
import { Hero } from './hero'
import { heroIdeas } from './hero-art'
import styles from './site.module.css'

// A temporary page of hero photo ideas, to pick one for the landing page.
// Delete it, its route and the unused photos in public/art once the hero is settled.

/** Each photo in the real hero, numbered, with a line on what it does and who took it. */
export function HeroIdeas() {
  return (
    <>
      <section className={`${styles.band} ${styles.intro}`}>
        <div className={styles.col}>
          <Link className={styles.back} href="/">
            ← Back to the landing page
          </Link>
          <h1>Hero image ideas</h1>
          <p>
            Each photo printed in the site&apos;s brown, orange and cream, in the real hero. Every photo is free under the
            Unsplash License.
          </p>
        </div>
      </section>
      {heroIdeas.map((idea) => (
        <div key={idea.number}>
          <section className={`${styles.band} ${styles.idea}`}>
            <div className={styles.col}>
              <span className={`${styles.label} ${styles.ideaNumber}`}>{idea.number}</span>
              <span className={styles.ideaName}>{idea.name}</span>
              <span className={styles.ideaNote}>
                {idea.note}
                {idea.credit && (
                  <>
                    {' '}
                    Photo by <a href={idea.credit.url}>{idea.credit.by}</a> on Unsplash.
                  </>
                )}
              </span>
            </div>
          </section>
          <Hero art={idea.art} heroStyle={idea.heroStyle} headingLevel="p" artPlacement={idea.artPlacement} />
        </div>
      ))}
    </>
  )
}
