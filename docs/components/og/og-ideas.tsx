import { docsOgImageUrl, ogSamples } from '@/components/og/docs-og'
import { type OgVariant, ogVariants } from '@/components/og/og-image'
import { IdeaStrip, PlaygroundIntro } from '@/components/site/playground'
import styles from '@/components/site/site.module.css'

// A temporary page of social preview image designs. Delete it, its route and
// app/og/ideas once one is picked.

const notes: Record<OgVariant, { name: string; note: string }> = {
  lines: { name: 'Lines', note: 'The hero line art along the bottom on cream, fading up behind the title. Docs pages use this one for now.' },
  dark: { name: 'Dark', note: 'The same layout in the dark theme, orange lines on dark brown.' },
  split: { name: 'Split', note: 'The copy on cream at the left and the orange line art filling the right third.' },
  splitPlain: { name: 'Split, no label', note: 'Idea 03 without the section label above the title.' },
  splitPlainLong: {
    name: 'Split, no label, longer text',
    note: 'Idea 04 with room for three lines of description before it is cut off.',
  },
  orange: { name: 'Orange', note: 'Solid orange with cream lines along the bottom and dark brown type.' },
  orangeWhite: { name: 'Orange, white type', note: 'The Orange idea with white type and a white logo.' },
  ruled: { name: 'Ruled', note: "No art: the landing page's ruled column, with orange pixels where the rules cross." },
}

/** Each design for three docs pages: a short title, a nested page and a long title. */
export function OgIdeas() {
  return (
    <>
      <PlaygroundIntro title="Social image ideas">
        Each design rendered for real docs pages at 1200×630. Every docs page gets its own image from its title and
        description.
      </PlaygroundIntro>
      {ogVariants.map((variant, index) => (
        <div key={variant}>
          <IdeaStrip number={String(index + 1).padStart(2, '0')} name={notes[variant].name}>
            {notes[variant].note}
          </IdeaStrip>
          <section className={styles.band}>
            <div className={styles.col} style={{ display: 'grid', gap: 24, gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
              {ogSamples.map((slugs) => {
                const src = docsOgImageUrl(slugs).replace('/og/docs/', `/og/ideas/${variant}/`)
                return (
                  <a key={src} href={src}>
                    {/* A plain img: these are already 1200×630 PNGs built at build time. */}
                    <img src={src} alt={`The ${notes[variant].name} design for /docs/${slugs.join('/')}`} width={1200} height={630}
                      style={{ width: '100%', height: 'auto', border: '1px solid var(--rule)', borderRadius: 8 }}
                    />
                  </a>
                )
              })}
            </div>
          </section>
        </div>
      ))}
    </>
  )
}
