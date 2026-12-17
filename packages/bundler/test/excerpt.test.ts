import { expect, test } from 'bun:test'
import { highlightExcerpt } from '../src/excerpt'

const code = ['const value = 1', 'function check() {', '  if (value === undefined) {', "    return 'missing'", '  }', '}'].join('\n')

for (const file of ['error.js', 'error.cjs', 'error.mjs', 'error.ts', 'error.cts', 'error.mts']) {
  test(`highlights the excerpt of a ${file.slice(file.indexOf('.'))} file`, async () => {
    const excerpt = await highlightExcerpt({ file: file, code: code, line: 3 })
    const colors = new Set(excerpt.tokens.flat().map(token => token.light))
    expect(colors.size).toBeGreaterThan(1)
  })
}
