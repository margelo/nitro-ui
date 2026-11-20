import { createMDX } from 'fumadocs-mdx/next'
import { fileURLToPath } from 'node:url'

const directory = new URL('.', import.meta.url)
const root = fileURLToPath(directory)
const withMDX = createMDX()

export default withMDX({ turbopack: { root: root } })
