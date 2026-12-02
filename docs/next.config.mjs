import { createMDX } from 'fumadocs-mdx/next'
import { fileURLToPath } from 'node:url'

const directory = new URL('.', import.meta.url)
const root = fileURLToPath(directory)
const withMDX = createMDX()

export default withMDX({
  turbopack: { root: root },
  async redirects() {
    return [
      { source: '/docs/text-input', destination: '/docs/components/text-input', permanent: true },
      { source: '/docs/images', destination: '/docs/components/image', permanent: true },
      { source: '/docs/lists', destination: '/docs/components/list', permanent: true },
      { source: '/docs/components', destination: '/docs/components/view', permanent: true },
    ]
  },
})
