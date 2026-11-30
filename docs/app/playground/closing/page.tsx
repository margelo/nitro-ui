import type { Metadata } from 'next'
import { ClosingIdeas } from '@/components/site/closing-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: closing image ideas to choose from. Delete with the page.
export const metadata: Metadata = { title: 'Closing image ideas', robots: { index: false } }

export default function ClosingImages() {
  return (
    <SiteShell>
      <ClosingIdeas />
    </SiteShell>
  )
}
