import type { Metadata } from 'next'
import { ButtonIdeas } from '@/components/site/button-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: button hover ideas to choose from. Delete with the page.
export const metadata: Metadata = { title: 'Button hover ideas', robots: { index: false } }

export default function Buttons() {
  return (
    <SiteShell>
      <ButtonIdeas />
    </SiteShell>
  )
}
