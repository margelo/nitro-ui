import { defineConfig, defineDocs } from 'fumadocs-mdx/config'
import { nitroDark, nitroLight } from './code-theme'

export const docs = defineDocs({ dir: 'content/docs' })
export default defineConfig({
  mdxOptions: {
    // Code blocks in the landing page's colours instead of GitHub's.
    rehypeCodeOptions: { themes: { light: nitroLight, dark: nitroDark } },
  },
})
