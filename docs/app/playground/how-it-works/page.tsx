import type { Metadata } from 'next'
import { HowItWorksIdeas } from '@/components/site/how-it-works-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: How it works section ideas to choose from. Delete with the page.
export const metadata: Metadata = { title: 'How it works ideas', robots: { index: false } }

export default function HowItWorks() {
  return (
    <SiteShell>
      <HowItWorksIdeas />
    </SiteShell>
  )
}
