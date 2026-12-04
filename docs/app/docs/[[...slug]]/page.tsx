import { docsOgImageUrl } from '@/components/og/docs-og'
import { siteDescription, socialMetadata } from '@/components/site/site-config'
import { DocsStructuredData } from '@/components/site/structured-data'
import { markdownUrl } from '@/llms'
import { source } from '@/source'
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page'
import mdxComponents from 'fumadocs-ui/mdx'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

type Props = PageProps<'/docs/[[...slug]]'>

export function generateStaticParams() {
  return source.generateParams()
}

async function getPage({ params }: Props) {
  const { slug } = await params
  const page = source.getPage(slug)
  if (page === undefined) notFound()
  return page
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const page = await getPage(props)
  const description = page.data.description ?? siteDescription
  return {
    title: page.data.title,
    description: description,
    alternates: { canonical: page.url, types: { 'text/markdown': markdownUrl(page) } },
    ...socialMetadata({
      title: page.data.title,
      description: description,
      path: page.url,
      image: docsOgImageUrl(page.slugs),
      type: 'article',
    }),
  }
}

export default async function Page(props: Props) {
  const page = await getPage(props)
  const { data } = page
  const Content = data.body
  return (
    <DocsPage toc={data.toc}>
      <DocsStructuredData slugs={page.slugs} />
      <DocsTitle>{data.title}</DocsTitle>
      <DocsDescription>{data.description}</DocsDescription>
      <DocsBody>
        <Content components={mdxComponents} />
      </DocsBody>
    </DocsPage>
  )
}
