import { extname } from 'node:path'
import { createHighlighter, type BundledLanguage } from 'shiki'

const languages: Record<string, BundledLanguage> = {
  '.js': 'javascript',
  '.cjs': 'javascript',
  '.mjs': 'javascript',
  '.jsx': 'jsx',
  '.ts': 'typescript',
  '.cts': 'typescript',
  '.mts': 'typescript',
  '.tsx': 'tsx',
}
const themes = { light: 'catppuccin-latte', dark: 'catppuccin-mocha' } as const

// Highlighting from the file start takes hundreds of milliseconds in React's large files. Start
// at the closest outermost declaration instead: comments, strings, and JSX cannot span it. React
// wraps its files in a function, so the outermost level is the smallest declaration indentation.
const declaration = /^(\s*)(export |import |async function |function |class |const |let |var )/

function highlightStart(lines: string[], firstLine: number) {
  const indents = lines.flatMap((line) => declaration.exec(line)?.[1]!.length ?? [])
  const outermost = Math.min(...indents)
  for (let index = firstLine - 1; index > 0; index--) {
    if (declaration.exec(lines[index]!)?.[1]!.length === outermost) return index
  }
  return 0
}

const langs: BundledLanguage[] = ['javascript', 'jsx', 'typescript', 'tsx']
const highlighter = createHighlighter({ langs: langs, themes: Object.values(themes) })
// Shiki compiles grammar rules when they first match, so warm them with typical code.
const sample = `// comment
/* block */
import { value, type Props } from 'module'
export function View<T extends object>(props: { value: T }): JSX.Element {
  const text = \`\${props.value}\`; const pattern = /a+b/g; let count = 1_000n
  if (count > 0 && text !== "x") return <Text style={{ flex: 1 }}>{'hi'}</Text>
  class Model implements Props { private x = 1; async load() { await Promise.resolve([1, 2]) } }
  return null as unknown as JSX.Element
}
`
void highlighter.then((syntax) => {
  for (const lang of langs) syntax.codeToTokensWithThemes(sample, { lang, themes })
})

/** Highlights two lines on each side of `location.line` and trims their shared indentation. */
export async function highlightExcerpt(location: { file: string; code: string; line: number }) {
  const firstLine = Math.max(1, location.line - 2)
  const end = location.line + 2
  // Lines after the excerpt cannot change its highlighting.
  const sourceLines = location.code.split('\n')
  const start = highlightStart(sourceLines, firstLine)
  const syntax = await highlighter
  const lightColor = syntax.getTheme(themes.light).fg
  const darkColor = syntax.getTheme(themes.dark).fg
  const tokens = syntax.codeToTokensWithThemes(sourceLines.slice(start, end).join('\n'), {
    lang: languages[extname(location.file)] ?? 'text',
    themes,
  })
  const excerpt = tokens.slice(firstLine - 1 - start, end - start)
  const text = excerpt.map((line) => line.map((token) => token.content).join(''))
  const indents = text.filter((line) => line.trim() !== '').map((line) => /^\s*/.exec(line)![0].length)
  const indent = indents.length === 0 ? 0 : Math.min(...indents)
  const lines = excerpt.map((line) => {
    let remaining = indent
    return line.map((token) => {
      const trim = Math.min(remaining, token.content.length)
      remaining -= trim
      return {
        text: token.content.slice(trim),
        light: Number.parseInt((token.variants.light?.color ?? lightColor).slice(1), 16),
        dark: Number.parseInt((token.variants.dark?.color ?? darkColor).slice(1), 16),
      }
    }).filter((token) => token.text !== '')
  })
  return {
    firstLine,
    code: lines.map((line) => line.map((token) => token.text).join('')).join('\n'),
    tokens: lines,
  }
}
