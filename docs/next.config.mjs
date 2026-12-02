import { createMDX } from 'fumadocs-mdx/next'
import { fileURLToPath } from 'node:url'

const directory = new URL('.', import.meta.url)
const root = fileURLToPath(directory)
const withMDX = createMDX()

export default withMDX({
  turbopack: { root: root },
  async headers() {
    return [{ source: '/docs/:path*', headers: [{ key: 'Vary', value: 'Accept' }] }]
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'nitro-ui-docs\\.vercel\\.app' }],
        destination: 'https://nitro-ui.com/:path*',
        permanent: true,
      },
      { source: '/docs/text-input', destination: '/docs/components/text-input', permanent: true },
      { source: '/docs/images', destination: '/docs/components/image', permanent: true },
      { source: '/docs/lists', destination: '/docs/components/list', permanent: true },
      { source: '/docs/components', destination: '/docs/components/view', permanent: true },
    ]
  },
  async rewrites() {
    // beforeFiles so that the Markdown wins over the prerendered docs pages.
    // The .md rules come first, as rewrites apply in order.
    return {
      beforeFiles: [
        { source: '/docs.md', destination: '/llms.mdx/docs' },
        { source: '/docs/:path*.md', destination: '/llms.mdx/docs/:path*' },
        {
          source: '/docs/:path*',
          has: [{ type: 'header', key: 'accept', value: '.*text/markdown.*' }],
          destination: '/llms.mdx/docs/:path*',
        },
      ],
    }
  },
})
