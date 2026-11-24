import { expect, test } from 'bun:test'
import { highlightExcerpt } from '../src/excerpt'

test('trims shared indentation', async () => {
  const code = '      function demo() {\n        // a comment\n        console.warn("demo")\n        return 1\n      }'
  const excerpt = await highlightExcerpt({ file: 'App.tsx', code, line: 3 })
  expect(excerpt.firstLine).toBe(1)
  expect(excerpt.code).toBe('function demo() {\n  // a comment\n  console.warn("demo")\n  return 1\n}')
  expect(excerpt.tokens.map((line) => line.map((token) => token.text).join('')).join('\n')).toBe(excerpt.code)
})

test('starts highlighting before a comment that spans the excerpt start', async () => {
  const code = [
    'const a = 1',
    'function b() {',
    '  /*',
    '    const nested = 1',
    '    still comment',
    '  */',
    '  // line comment',
    '  return 1',
    '}',
  ].join('\n')
  const { firstLine, tokens } = await highlightExcerpt({ file: 'App.ts', code, line: 7 })
  const tokenWith = (text: string) => tokens.flat().find((token) => token.text.includes(text))!
  expect(firstLine).toBe(5)
  expect(tokenWith('still').light).toBe(tokenWith('line comment').light)
  expect(tokenWith('still').dark).toBe(tokenWith('line comment').dark)
  expect(tokenWith('still').light).not.toBe(tokenWith('return').light)
})

test('uses theme text colors for source without syntax highlighting', async () => {
  const { tokens } = await highlightExcerpt({ file: 'config.json', code: 'plain text', line: 1 })
  expect(tokens[0]?.[0]?.light).toBe(0x4c4f69)
  expect(tokens[0]?.[0]?.dark).toBe(0xcdd6f4)
})
