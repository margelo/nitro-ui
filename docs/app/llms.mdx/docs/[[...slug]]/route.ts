import { notFound } from 'next/navigation'
import { siteUrl } from '@/components/site/site-config'
import { pageMarkdown } from '@/llms'
import { source } from '@/source'

// Each docs page as Markdown. The rewrites in next.config.mjs serve it at
// /docs/<slug>.md and for requests that accept text/markdown.
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return source.generateParams()
}

export async function GET(_request: Request, { params }: RouteContext<'/llms.mdx/docs/[[...slug]]'>) {
  const { slug } = await params
  const page = source.getPage(slug)
  if (page === undefined) notFound()
  return new Response(await pageMarkdown(page), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Link: `<${siteUrl}${page.url}>; rel="canonical"`,
    },
  })
}
