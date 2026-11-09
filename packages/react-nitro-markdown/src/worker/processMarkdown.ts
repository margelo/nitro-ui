import { createMarkdownParser } from './splitMarkdown'

function createMarkdownProcessor() {
  const parse = createMarkdownParser()
  return function processMarkdown(markdown: string, streaming: boolean): string[] {
    const document = parse(markdown)
    const count = streaming ? document.stableCount : document.blocks.length
    return document.blocks.slice(0, count)
  }
}

Object.defineProperty(globalThis, 'createMarkdownProcessor', { value: createMarkdownProcessor })
