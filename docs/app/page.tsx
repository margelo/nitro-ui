import type { Metadata } from 'next'
import { LandingPage } from '@/components/site/landing-page'
import { siteDescription, siteName, socialMetadata } from '@/components/site/site-config'
import { SiteShell } from '@/components/site/site-shell'

const title = `${siteName}: native iOS and Android apps with React`

export const metadata: Metadata = {
  title: { absolute: title },
  description: siteDescription,
  alternates: { canonical: '/' },
  ...socialMetadata({ title: title, description: siteDescription, path: '/', image: '/og/home' }),
}

export default function Home() {
  return (
    <SiteShell>
      <LandingPage />
    </SiteShell>
  )
}
