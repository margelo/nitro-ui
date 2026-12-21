import { readFileSync, writeFileSync } from 'node:fs'
const [src, withoutOut, withOut] = process.argv.slice(2)
const text = readFileSync(src!, 'utf8')
const stripped = text.split('\n').filter((l) => !l.startsWith('  if (!value.includes(')).join('\n')
const a = "function normalizeLines(value: string): string {\n"
const b = "function escapeParameter(value: string): string {\n"
if (!stripped.includes(a) || !stripped.includes(b)) throw new Error('anchors missing')
const withText = stripped
  .replace(a, a + "  if (!value.includes('\\r') && !value.includes('\\n')) return value\n")
  .replace(b, b + "  if (!value.includes('\"') && !value.includes('\\r') && !value.includes('\\n')) return value\n")
writeFileSync(withoutOut!, stripped)
writeFileSync(withOut!, withText)
console.log('ORIGINAL_HAS_EARLY_RETURNS=' + (text !== stripped) + ' WITH_EQUALS_ORIGINAL=' + (withText === text) + ' STRIPPED_LINES=' + (text.split('\n').length - stripped.split('\n').length))
