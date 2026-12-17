import type { MetadataRoute } from 'next'
import { siteUrl } from '@/components/site/site-config'

// Let search engines crawl the playground pages to read their noindex tags.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: '/api/' },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}
