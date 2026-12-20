import {heapStats} from 'bun:jsc'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const variant = process.argv[2]
const N = Number(process.argv[3] ?? 500)
const ROUNDS = Number(process.argv[4] ?? 7)
const here = new URL('.', import.meta.url).pathname
const {fetch} = await import(`./${variant}/fetch.ts`)
const {AbortController} = await import(`./${variant}/AbortController.ts`)

const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0))
async function collect() {
  for (let i = 0; i < 5; i++) { await tick(); Bun.gc(true) }
}
function mem() {
  const h = heapStats()
  const m = process.memoryUsage()
  return {heap: h.heapSize, extra: h.extraMemorySize, rss: m.rss}
}
const MB = (b: number) => (b / 1048576).toFixed(2)

async function phase(controller: any, touch: boolean, n: number) {
  const refs: WeakRef<object>[] = []
  let group: any
  const t0 = performance.now()
  for (let i = 0; i < n; i++) {
    const res = await fetch('https://example.invalid/bytes/65536', {signal: controller.signal})
    group ??= (res as any).cancellation
    if (touch && res.body == null) throw new Error('expected a body stream')
    const buf = await res.arrayBuffer()
    if (buf.byteLength === 0) throw new Error('empty body')
    refs.push(new WeakRef(res))
  }
  return {refs, group, ms: performance.now() - t0}
}
const alive = (refs: WeakRef<object>[]) => refs.filter(r => r.deref() !== undefined).length

async function round(n: number) {
  await collect()
  const m0 = mem()
  const controller = new AbortController()
  const t = await phase(controller, true, n)
  await collect()
  const m1 = mem()
  const touchedAlive = alive(t.refs)
  const pendingAfterTouched = t.group.pending.size
  const u = await phase(controller, false, n)
  await collect()
  const m2 = mem()
  const untouchedAlive = alive(u.refs)
  if (controller.signal.aborted) throw new Error('signal unexpectedly aborted')
  return {
    touchedAlive, untouchedAlive, pendingAfterTouched,
    pendingEnd: t.group.pending.size,
    touchedRetainedMB: (m1.heap + m1.extra - m0.heap - m0.extra) / 1048576,
    untouchedRetainedMB: (m2.heap + m2.extra - m1.heap - m1.extra) / 1048576,
    touchedRssDeltaMB: (m1.rss - m0.rss) / 1048576,
    touchedMs: t.ms, untouchedMs: u.ms,
  }
}

await round(50) // warm-up, discarded
const results = []
for (let r = 0; r < ROUNDS; r++) {
  const res = await round(N)
  results.push(res)
  console.log(`[${variant}] round ${r + 1}/${ROUNDS}: touched alive ${res.touchedAlive}/${N}, untouched alive ${res.untouchedAlive}/${N}, pending abort listeners ${res.pendingAfterTouched}, retained after touched phase ${res.touchedRetainedMB.toFixed(2)} MB (rss delta ${res.touchedRssDeltaMB.toFixed(2)} MB), retained after untouched phase ${res.untouchedRetainedMB.toFixed(2)} MB, touched phase ${res.touchedMs.toFixed(1)} ms, untouched phase ${res.untouchedMs.toFixed(1)} ms`)
}
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
const pick = (k: keyof typeof results[0]) => median(results.map(x => x[k] as number))
const sha = createHash('sha256').update(readFileSync(`${here}${variant}/fetch.ts`)).digest('hex').slice(0, 12)
console.log(`SUMMARY variant=${variant} fetch.ts sha256=${sha} samples=${ROUNDS} rounds x ${N} responses per mode, payload=${Number(process.env.PAYLOAD_BYTES ?? 65536)} B`)
console.log(`  median touched responses alive after GC: ${pick('touchedAlive')}/${N}`)
console.log(`  median untouched responses alive after GC: ${pick('untouchedAlive')}/${N}`)
console.log(`  median pending abort listeners on live signal: ${pick('pendingAfterTouched')}`)
console.log(`  median retained heap+extra after touched phase: ${pick('touchedRetainedMB').toFixed(2)} MB`)
console.log(`  median retained heap+extra after untouched phase: ${pick('untouchedRetainedMB').toFixed(2)} MB`)
console.log(`  median touched phase time: ${pick('touchedMs').toFixed(1)} ms; untouched: ${pick('untouchedMs').toFixed(1)} ms`)
console.log(`  final mem: heap ${MB(mem().heap)} MB, extra ${MB(mem().extra)} MB, rss ${MB(mem().rss)} MB`)
