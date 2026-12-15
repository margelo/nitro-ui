import type { Metadata } from 'next'
import { Banners } from '@/components/site/banners'
import { PlaygroundIntro } from '@/components/site/playground'
import { SiteShell } from '@/components/site/site-shell'

// Temporary: newsletter banners made from the hero. Delete with the page.
export const metadata: Metadata = { title: 'Newsletter banners', robots: { index: false } }

export default function BannersPage() {
  return (
    <SiteShell>
      <PlaygroundIntro title="Newsletter banners">
        Seven 1200×600 newsletter banners and two GitHub README banners made from the hero. Each one downloads as a PNG at full size.
      </PlaygroundIntro>
      <Banners />
    </SiteShell>
  )
}
