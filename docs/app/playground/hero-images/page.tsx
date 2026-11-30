import type { Metadata } from 'next'
import { HeroIdeas } from '@/components/site/hero-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: hero photo ideas to choose from. Delete with the page.
export const metadata: Metadata = { title: 'Hero image ideas', robots: { index: false } }

export default function HeroImages() {
  return (
    <SiteShell>
      <HeroIdeas />
    </SiteShell>
  )
}
