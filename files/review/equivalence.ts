const [withoutPath, withPath] = process.argv.slice(2)
const A = await import(withoutPath!)
const B = await import(withPath!)
const alphabet = ['a', '\r', '\n', '"', ' ', '\u0085', '\t', '\0', '\uD800', 'é', '%']
const strings: string[] = ['']
let layer = ['']
for (let len = 1; len <= 4; len++) {
  const next: string[] = []
  for (const p of layer) for (const c of alphabet) next.push(p + c)
  strings.push(...next)
  layer = next
}
strings.push('a'.repeat(5000) + '\n', '\r'.repeat(100), 'x\r\n\r\ny"z')
let compared = 0
let mismatches = 0
function cmp(body: unknown) {
  const x = A.normalizeRequestBody(body)
  const y = B.normalizeRequestBody(body)
  compared++
  if (JSON.stringify(x) !== JSON.stringify(y)) { mismatches++; if (mismatches < 5) console.log('MISMATCH', JSON.stringify(x), JSON.stringify(y)) }
}
for (const s of strings) {
  cmp({ getParts: () => [{ fieldName: s, string: s }, { fieldName: 'f', uri: 'file:///x', name: s, type: 'text/plain' }] })
  const entries: [string, unknown][] = [[s, s], ['n', { uri: 'file:///y', fileName: s }]]
  cmp({ append() {}, forEach(cb: (v: unknown, n: string) => void) { for (const [n, v] of entries) cb(v, n) } })
}
console.log('EQUIVALENCE strings=' + strings.length + ' compared=' + compared + ' mismatches=' + mismatches)
