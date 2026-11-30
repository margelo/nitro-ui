import type { MetadataRoute } from 'next'
import { siteUrl } from '@/components/site/site-config'

// Crawl everything except the temporary design playgrounds and the search API.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/playground/', '/api/'] },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
