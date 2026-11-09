import { Lexer } from 'marked'

const lineEndings = /\r\n|\r/g
// References may acquire definitions later in the document. Keep that region
// together until completion, including unresolved bracket syntax.
const referenceSyntax = /\[[^\]]*\](?!\()/

interface ParsedDocument {
  source: string
  blocks: string[]
  stableCount: number
  stableLength: number
}

/** Collects immutable blocks while retaining syntax that still depends on the tail. */
export function createMarkdownParser() {
  let previous: ParsedDocument | undefined

  return function parseMarkdown(markdown: string): ParsedDocument {
    const normalized = markdown.replace(lineEndings, '\n')
    if (previous?.source === normalized) {
      return previous
    }
    let stableCount = 0
    let stableLength = 0
    if (previous !== undefined && normalized.startsWith(previous.source)) {
      stableCount = previous.stableCount
      stableLength = previous.stableLength
    }
    const tail = normalized.slice(stableLength)
    const lexer = new Lexer({ gfm: true })
    const tokens = lexer.blockTokens(tail)
    let blocks: string[]
    if (previous === undefined) {
      blocks = []
    } else {
      blocks = previous.blocks.slice(0, stableCount)
    }
    const definitions = Object.keys(lexer.tokens.links)
    if (definitions.length > 0 || referenceSyntax.test(tail)) {
      blocks.push(tail)
      previous = { source: normalized, blocks: blocks, stableCount: stableCount, stableLength: stableLength }
      return previous
    }
    for (const token of tokens) {
      const previousIndex = blocks.length - 1
      const previousBlock = blocks[previousIndex]
      if (token.type === 'space' && previousBlock !== undefined) {
        blocks[previousIndex] = previousBlock + token.raw
      } else {
        blocks.push(token.raw)
      }
    }
    // Keep two trailing blocks mutable: a partial heading or list marker can
    // still change the block just before it. Reuse only exact source slices.
    let boundary = stableCount
    for (const [index, block] of blocks.entries()) {
      if (index >= blocks.length - 2) {
        break
      }
      if (block.endsWith('\n\n')) {
        boundary = index + 1
      }
    }
    for (const [index, block] of blocks.entries()) {
      if (index < stableCount) {
        continue
      }
      if (index >= boundary || normalized.startsWith(block, stableLength) === false) {
        break
      }
      stableLength += block.length
      stableCount++
    }
    previous = { source: normalized, blocks: blocks, stableCount: stableCount, stableLength: stableLength }
    return previous
  }
}
