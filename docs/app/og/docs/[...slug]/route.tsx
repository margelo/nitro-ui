import { notFound } from 'next/navigation'
import { docsOgContent, docsOgParams } from '@/components/og/docs-og'
import { renderOgImage } from '@/components/og/og-image'

// Each docs page's social preview image, built once per page at build time.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return docsOgParams()
}

export async function GET(_request: Request, { params }: RouteContext<'/og/docs/[...slug]'>) {
  const { slug } = await params
  const content = docsOgContent(slug)
  if (content === null) notFound()
  return renderOgImage('lines', content)
}
