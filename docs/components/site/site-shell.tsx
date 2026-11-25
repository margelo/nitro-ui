import { Hedvig_Letters_Serif, IBM_Plex_Mono } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from './logo'
import { repositoryUrl, SiteHeader } from './site-header'
import styles from './site.module.css'

const plexMono = IBM_Plex_Mono({ weight: ['400', '500'], subsets: ['latin'], variable: '--font-plex-mono' })
const hedvig = Hedvig_Letters_Serif({ subsets: ['latin'], variable: '--font-hedvig' })

/**
 * A marketing page around the docs: the fonts, the slanted-grid patterns the
 * heroes fill with, the header and the footer.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className={`${styles.site} ${plexMono.variable} ${hedvig.variable}`}>
      {/* Switzer comes from Fontshare: its license does not allow committing the font files. */}
      <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=switzer@400,500,600,700&display=swap" precedence="default" />
      <SlantPatterns />
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  )
}

/** The logo's slanted grid as SVG patterns, in the accent and, for dark photos, in cream. */
function SlantPatterns() {
  const pattern = (id: string, className: string) => (
    <pattern id={id} className={className} patternUnits="userSpaceOnUse" width="312" height="212" patternTransform="skewX(-30)">
      <path d="M0.5 0V212M0 106.5H312" fill="none" />
    </pattern>
  )
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <defs>
        {pattern('slant', styles.slantPattern)}
        {pattern('slant-light', styles.slantLightPattern)}
      </defs>
    </svg>
  )
}

function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.col}>
        <div>
          <Link className={styles.brand} href="/" aria-label="React Nitro home">
            <Logo />
          </Link>
          <p className={styles.fine}>
            Photos by <a href="https://unsplash.com/photos/rocket-launch-arc-over-dark-water-TV2gg2kZD1o">SpaceX</a> and{' '}
            <a href="https://unsplash.com/photos/roZgc7SXXmI">Nathan Anderson</a> on Unsplash.
          </p>
        </div>
        <FooterColumn title="Docs">
          <Link href="/docs">Introduction</Link>
          <Link href="/docs/installation">Installation</Link>
          <Link href="/docs/native-modules">Native modules</Link>
        </FooterColumn>
        <FooterColumn title="Packages">
          <a href="https://www.npmjs.com/package/create-react-nitro">create-react-nitro</a>
          <a href="https://www.npmjs.com/package/react-nitro-renderer">react-nitro-renderer</a>
          <a href="https://www.npmjs.com/package/react-nitro-cli">react-nitro-cli</a>
        </FooterColumn>
        <FooterColumn title="Project">
          <a href={repositoryUrl}>GitHub</a>
          <a href="https://github.com/mrousavy/nitro">Nitro Modules</a>
          <a href="https://margelo.com">Margelo</a>
        </FooterColumn>
      </div>
    </footer>
  )
}

function FooterColumn({ title, children }: { title: string; children: ReactNode[] }) {
  return (
    <div>
      <h2 className={styles.label}>{title}</h2>
      <ul>
        {children.map((link, index) => (
          // The links are fixed, so their order is a stable key.
          <li key={index}>{link}</li>
        ))}
      </ul>
    </div>
  )
}
