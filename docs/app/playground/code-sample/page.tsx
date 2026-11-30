import type { Metadata } from 'next'
import { CodeSampleIdeas } from '@/components/site/code-sample-ideas'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: code sample section ideas to choose from. Delete with the page.
export const metadata: Metadata = { title: 'Code sample ideas', robots: { index: false } }

export default function CodeSample() {
  return (
    <SiteShell>
      <CodeSampleIdeas />
    </SiteShell>
  )
}
