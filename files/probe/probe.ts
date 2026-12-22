import { formatConsoleArguments } from '../packages/nitro-ui-runtime/src/formatConsoleArguments'

function sharedLevels(levels: number, leaf: object): object {
  let node: object = leaf
  for (let level = 0; level < levels; level++) node = { left: node, right: node }
  return node
}

function run(name: string, value: unknown) {
  // warmup on a tiny graph
  formatConsoleArguments([sharedLevels(4, { leaf: true })])
  const start = performance.now()
  const out = formatConsoleArguments(['state', value])
  const ms = performance.now() - start
  const rss = Math.round(process.memoryUsage().rss / 1e6)
  console.log(`RESULT ${name}: length=${out.length} chars, time=${ms.toFixed(0)} ms, rss=${rss} MB, prefix=${JSON.stringify(out.slice(0, 60))}`)
}

const which = process.argv[2]
if (which === 'control') run('control sharedLevels(20) small leaf', sharedLevels(20, { leaf: true }))
if (which === 'kb18') run('sharedLevels(18) leaf 1KB string', sharedLevels(18, { text: 'x'.repeat(1024) }))
if (which === 'kb16') run('sharedLevels(16) leaf 4KB string', sharedLevels(16, { text: 'x'.repeat(4096) }))
