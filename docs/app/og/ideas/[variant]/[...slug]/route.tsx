import { notFound } from 'next/navigation'
import { docsOgContent, ogSamples } from '@/components/og/docs-og'
import { isOgVariant, ogVariants, renderOgImage } from '@/components/og/og-image'

// Temporary: every image design for a few docs pages, for the OG playground. Delete with the page.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return ogVariants.flatMap((variant) => ogSamples.map((slugs) => ({ variant: variant, slug: [...slugs, 'image.png'] })))
}

export async function GET(_request: Request, { params }: RouteContext<'/og/ideas/[variant]/[...slug]'>) {
  const { variant, slug } = await params
  const content = docsOgContent(slug)
  if (!isOgVariant(variant) || content === null) notFound()
  return renderOgImage(variant, content)
}
