import type { Metadata } from 'next'

// The site's name, address and description, shared by the metadata, the
// sitemap and the structured data.

export const siteName = 'React Nitro'

/**
 * The address the site is served from, for canonical links, the sitemap and
 * social images. NEXT_PUBLIC_SITE_URL overrides it, for example once the docs
 * move to their own domain.
 */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://react-nitro-docs.vercel.app').replace(/\/$/, '')

export const repositoryUrl = 'https://github.com/margelo/react-nitro'

export const siteDescription =
  'Build native iOS and Android apps with React and TypeScript. Real UIKit and Android views, with Swift and Kotlin one call away.'

/**
 * A page's Open Graph and Twitter tags. Next replaces a parent's `openGraph`
 * rather than merging it, so every page sets the shared fields again here.
 */
export function socialMetadata({
  title,
  description,
  path,
  image,
  type = 'website',
}: {
  title: string
  description: string
  path: string
  image: string
  type?: 'website' | 'article'
}): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type: type,
      siteName: siteName,
      locale: 'en_US',
      url: path,
      title: title,
      description: description,
      images: { url: image, width: 1200, height: 630, alt: title },
    },
    twitter: { card: 'summary_large_image', title: title, description: description, images: image },
  }
}
