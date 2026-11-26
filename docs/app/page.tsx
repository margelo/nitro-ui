import type { Metadata } from 'next'
import { LandingPage } from '@/components/site/landing-page'
import { SiteShell } from '@/components/site/site-shell'

export const metadata: Metadata = {
  openGraph: { images: '/og/home' },
  twitter: { card: 'summary_large_image', images: '/og/home' },
}

export default function Home() {
  return (
    <SiteShell>
      <LandingPage />
    </SiteShell>
  )
}
