import type { Metadata } from 'next'
import { OgIdeas } from '@/components/og/og-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: social image designs to choose from. Delete with the page.
export const metadata: Metadata = { title: 'Social image ideas', robots: { index: false } }

export default function OgPlayground() {
  return (
    <SiteShell>
      <OgIdeas />
    </SiteShell>
  )
}
