import { defineConfig, defineDocs } from 'fumadocs-mdx/config'
import { nitroDark, nitroLight } from './code-theme'

export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    postprocess: {
      // Each page as Markdown, for llms.txt and the .md routes.
      includeProcessedMarkdown: {
        // Plain headings, without fumadocs' `[#id]` suffix.
        headingIds: false,
        // Figures are self-closing components that only work on the site, so
        // the Markdown leaves them out. Elements with children keep them.
        // TODO: Return false from `filterElement` instead once fumadocs-core is
        // 16.15.12 or later. 16.14 ignores `filterElement`, fixed in
        // https://github.com/fuma-nama/fumadocs/pull/3558.
        stringify(node) {
          if (node.type !== 'mdxJsxFlowElement' && node.type !== 'mdxJsxTextElement') return undefined
          if (node.children.length === 0) node.data = { ...node.data, _stringify: { text: '' } }
          return undefined
        },
      },
    },
  },
})
export default defineConfig({
  mdxOptions: {
    // Code blocks in the landing page's colours instead of GitHub's.
    rehypeCodeOptions: { themes: { light: nitroLight, dark: nitroDark } },
  },
})
