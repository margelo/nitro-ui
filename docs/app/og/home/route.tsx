import { renderOgImage } from '@/components/og/og-image'
import { headline, lede } from '@/components/site/hero'

// The landing page's social preview image, built once at build time.
export const dynamic = 'force-static'

export function GET() {
  return renderOgImage({ title: headline, description: lede })
}
