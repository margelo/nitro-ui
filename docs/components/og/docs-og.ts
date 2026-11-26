import { source } from '@/source'
import type { OgContent } from './og-image'

// Which docs page an image is for, and what it says.

/** The section a page sits in, from the first part of its path. */
function sectionFor(slugs: string[]) {
  const first = slugs[0]
  if (first === 'components') return 'Components'
  if (first === 'navigation') return 'Navigation'
  return 'Docs'
}

/** A page's image URL: its path under /og/docs, ending in image.png. */
export function docsOgImageUrl(slugs: string[]) {
  return `/og/docs/${[...slugs, 'image.png'].join('/')}`
}

/** Every page's image path segments, for building the images statically. */
export function docsOgParams() {
  return source.getPages().map((page) => ({ slug: [...page.slugs, 'image.png'] }))
}

/** The content for the page an image path points at, or null when there is none. */
export function docsOgContent(slug: string[]): OgContent | null {
  if (slug.at(-1) !== 'image.png') return null
  const slugs = slug.slice(0, -1)
  const page = source.getPage(slugs)
  if (page === undefined) return null
  return { section: sectionFor(slugs), title: page.data.title, description: page.data.description }
}

/** Pages with a short, a nested and a long title, so the playground tries each design on all three. */
export const ogSamples = [['first-screen'], ['components', 'text-input'], ['navigation', 'shared-element-transitions']]
