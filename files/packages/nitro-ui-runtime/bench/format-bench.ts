import { formatConsoleArguments } from '../src/formatConsoleArguments'

function sharedLevels(levels: number): object {
  let node: object = { leaf: true }
  for (let level = 0; level < levels; level++) node = { left: node, right: node }
  return node
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b)
  return s[Math.floor(s.length / 2)]
}

function bench(name: string, make: () => unknown[], warmup: number, reps: number) {
  const args = make()
  let len = 0
  for (let i = 0; i < warmup; i++) len = formatConsoleArguments(args).length
  const times: number[] = []
  let peakRss = 0
  for (let i = 0; i < reps; i++) {
    Bun.gc(true)
    const t0 = Bun.nanoseconds()
    const out = formatConsoleArguments(args)
    const t1 = Bun.nanoseconds()
    len = out.length
    peakRss = Math.max(peakRss, process.memoryUsage().rss)
    times.push((t1 - t0) / 1e6)
  }
  console.log(
    `${name.padEnd(28)} samples=${reps} median=${median(times).toFixed(2)}ms min=${Math.min(...times).toFixed(2)}ms max=${Math.max(...times).toFixed(2)}ms outputChars=${len} rssAfter=${(peakRss / 1048576).toFixed(0)}MB`,
  )
}

const rows = Array.from({ length: 20_000 }, (_, id) => ({ id }))
const owner = { name: 'shared' }
const ownerRows = Array.from({ length: 20_000 }, (_, id) => ({ id, owner }))

bench('rows 20k (unshared)', () => [rows], 5, 30)
bench('rows 20k sharing owner', () => [ownerRows], 5, 30)
bench('sharedLevels(10)', () => [sharedLevels(10)], 5, 30)
bench('sharedLevels(16)', () => [sharedLevels(16)], 2, 10)
bench('sharedLevels(18)', () => [sharedLevels(18)], 1, 7)
bench('sharedLevels(20)', () => [sharedLevels(20)], 1, 5)
bench('sharedLevels(21)', () => [sharedLevels(21)], 0, 3)
bench('sharedLevels(22)', () => [sharedLevels(22)], 0, 3)

console.log(`env: bun=${Bun.version} platform=${process.platform} arch=${process.arch} cpus=${navigator.hardwareConcurrency}`)
