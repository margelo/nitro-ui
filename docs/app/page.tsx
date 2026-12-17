import type { Metadata } from 'next'
import { LandingPage } from '@/components/site/landing-page'
import { siteDescription, siteName, socialMetadata } from '@/components/site/site-config'
import { SiteShell } from '@/components/site/site-shell'
import { HomeStructuredData } from '@/components/site/structured-data'

const title = `${siteName} | Build native apps with React and TypeScript`

export const metadata: Metadata = {
  title: { absolute: title },
  description: siteDescription,
  alternates: { canonical: '/' },
  ...socialMetadata({ title: title, description: siteDescription, path: '/', image: '/og/home' }),
}

export default function Home() {
  return (
    <SiteShell>
      <HomeStructuredData />
      <LandingPage />
    </SiteShell>
  )
}
