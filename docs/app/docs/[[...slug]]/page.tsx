import { docsOgImageUrl } from '@/components/og/docs-og'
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
  const image = docsOgImageUrl(page.slugs)
  return {
    title: page.data.title,
    description: page.data.description,
    openGraph: { images: image },
    twitter: { card: 'summary_large_image', images: image },
  }
}

export default async function Page(props: Props) {
  const { data } = await getPage(props)
  const Content = data.body
  return (
    <DocsPage toc={data.toc}>
      <DocsTitle>{data.title}</DocsTitle>
      <DocsDescription>{data.description}</DocsDescription>
      <DocsBody>
        <Content components={mdxComponents} />
      </DocsBody>
    </DocsPage>
  )
}
