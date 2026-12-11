// Runs one bundled variant in a fresh Bun process and prints per-sample ns/iteration as JSON.
const [bundlePath, variant] = process.argv.slice(2)
if (bundlePath === undefined || variant === undefined) throw new Error('usage: bun run.ts <bundle.mjs> <variant>')
const mod: Record<string, (i: number) => unknown> = await import(bundlePath)

const ITER = Number(process.env.ITER ?? 1000)
const SAMPLES = Number(process.env.SAMPLES ?? 20)
const WARMUP = Number(process.env.WARMUP ?? 3000)
const WORKLOADS = ['staticInit', 'themeFirstResolve', 'themeSteady', 'staticSteady']

function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'undefined'
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'
  const rec = v as Record<string, unknown>
  const keys = Object.keys(rec).filter((k) => rec[k] !== undefined).sort()
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stable(rec[k])).join(',') + '}'
}

let sink = 0
const samples: Record<string, number[]> = {}
for (const name of WORKLOADS) {
  const fn = mod[name]
  if (typeof fn !== 'function') throw new Error(`missing workload ${name}`)
  for (let i = 0; i < WARMUP; i++) {
    if (fn(i) !== undefined) sink++
  }
  const list: number[] = []
  for (let s = 0; s < SAMPLES; s++) {
    const t0 = Bun.nanoseconds()
    for (let i = 0; i < ITER; i++) {
      if (fn(i) !== undefined) sink++
    }
    list.push((Bun.nanoseconds() - t0) / ITER)
  }
  samples[name] = list
}
const snap = stable((mod.snapshot as unknown as () => unknown)())
console.log(JSON.stringify({ variant: variant, iter: ITER, samplesPerWorkload: SAMPLES, warmup: WARMUP, sink: sink, samples: samples, snapshot: snap }))
