import type { MetadataRoute } from 'next'
import { siteUrl } from '@/components/site/site-config'
import { source } from '@/source'

// Every public page: the landing page and each docs page. Playgrounds stay out.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/`, changeFrequency: 'weekly', priority: 1 },
    ...source.getPages().map((page) => ({
      url: `${siteUrl}${page.url}`,
      changeFrequency: 'weekly' as const,
      priority: page.slugs.length === 0 ? 0.9 : 0.7,
    })),
  ]
}
