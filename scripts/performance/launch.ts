import { z } from 'zod'

const argsSchema = z.tuple([
  z.string(), z.enum(['com.margelo.nitroui.example.baseline', 'com.margelo.nitroui.example.candidate']),
  z.string(), z.coerce.number().int().positive().optional(), z.enum(['timing', 'counters']).optional(),
])
const [serial, applicationId, output, readPasses = 128, mode = 'timing'] = argsSchema.parse(process.argv.slice(2))
const nonce = crypto.randomUUID()
const base = z.object({ nonce: z.literal(nonce) })
const beforeSchema = base.extend({ requestedAt: z.number() })
const counterSchema = z.object({
  name: z.string(),
  elapsedMs: z.number().positive(),
  countersAvailable: z.literal(true),
  cycles: z.number().int().positive(),
  instructions: z.number().int().positive(),
  timeEnabledNs: z.number().int().positive(),
  timeRunningNs: z.number().int().positive(),
  threadCpuMs: z.number().positive(),
  threadId: z.number().int().positive(),
}).refine((counter) => counter.timeRunningNs <= counter.timeEnabledNs, 'Invalid PMU scheduling times')
// Keep the on-disk representation shared with previously recorded calibration runs.
const recordedWindow = counterSchema.transform((window) => ({
  name: window.name, elapsedMs: window.elapsedMs, tid: window.threadId, threadCpuMs: window.threadCpuMs,
  cycles: window.cycles, instructions: window.instructions, enabledNs: window.timeEnabledNs, runningNs: window.timeRunningNs,
}))
const timingFields = base.extend({
  startedAt: z.number(), endedAt: z.number(), mmkvReadMs: z.number().positive(), renderUpdateMs: z.number().positive(),
})
const timingSchema = z.union([
  timingFields.extend({ mmkvCounters: recordedWindow, renderCounters: recordedWindow }),
  timingFields.extend({ mmkvCounters: z.undefined().optional(), renderCounters: z.undefined().optional() }),
])
const errorSchema = z.object({ message: z.string(), stack: z.string() })
const completedSchema = base.extend({
  tests: z.array(z.object({ status: z.string(), errors: z.array(errorSchema), path: z.array(z.string()), duration: z.number() })),
  fileErrors: z.array(errorSchema),
  fixtureSha256: z.string().regex(/^[a-f0-9]{64}$/),
  staticFrameworkId: z.string().regex(/^[a-f0-9]{64}$/),
  readPasses: z.literal(readPasses),
})
const sessionSchema = z.looseObject({
  sessionId: z.string().uuid(),
  samples: z.array(z.looseObject({ type: z.string(), timestamp: z.number(), metrics: z.record(z.string(), z.number()) })),
})

async function adb(...command: string[]) {
  const proc = Bun.spawn(['adb', '-s', serial, ...command], { stdout: 'pipe', stderr: 'inherit' })
  const stream = new Response(proc.stdout)
  const contents = await stream.text()
  const code = await proc.exited
  if (code !== 0) {
    const diagnostic = contents.trim().slice(0, 500)
    throw new Error(`adb ${command.join(' ')} exited with ${code}: ${diagnostic}`)
  }
  return contents.trim()
}

async function snapshotAtOrAfter(timestamp: number) {
  const receiver = `${applicationId}/com.margelo.nitroui.example.BenchmarkSnapshot`
  const deadline = performance.now() + 15_000
  while (performance.now() < deadline) {
    const response = await adb('shell', 'am', 'broadcast', '--receiver-foreground', '-n', receiver)
    const result = /^Broadcast completed: result=0(?:, data="([A-Za-z0-9+/=]+)")?$/m.exec(response)
    if (result === null) throw new Error(`Android rejected the SDK snapshot request: ${response.slice(0, 300)}`)
    const encoded = result[1]
    if (encoded !== undefined) {
      const bytes = Buffer.from(encoded, 'base64')
      const content = bytes.toString('utf8')
      const json: unknown = JSON.parse(content)
      const sdk = sessionSchema.parse(json)
      const cpu = sdk.samples.findLast((s) => s.type === 'cpu' && s.timestamp >= timestamp)
      if (cpu !== undefined) return { sdk: sdk, cpu: cpu }
    }
    await Bun.sleep(100)
  }
  throw new Error('The SDK did not produce the requested CPU sample')
}

type Snapshot = Awaited<ReturnType<typeof snapshotAtOrAfter>>

function measure(before: Snapshot, after: Snapshot, timings: z.infer<typeof timingSchema>) {
  if (before.sdk.sessionId !== after.sdk.sessionId || before.cpu.timestamp > timings.startedAt || timings.startedAt > timings.endedAt) {
    throw new Error('The SDK snapshots do not bracket this workload in one session')
  }
  const memory = after.sdk.samples.find((s) => s.type === 'memory' && s.timestamp === after.cpu.timestamp)
  const processPssBytes = z.number().positive().parse(memory?.metrics.processPssBytes)
  const start = z.number().nonnegative().parse(before.cpu.metrics.cpuTotalTimeMs)
  const end = z.number().positive().parse(after.cpu.metrics.cpuTotalTimeMs)
  const processCpuMs = end - start
  if (processCpuMs <= 0) throw new Error('SDK process CPU counter did not advance')
  const mmkv = timings.mmkvCounters
  const render = timings.renderCounters
  const metrics = {
    mmkvReadMs: timings.mmkvReadMs,
    renderUpdateMs: timings.renderUpdateMs,
    processCpuMs: processCpuMs,
    processPssBytes: processPssBytes,
  }
  const window = { startedAt: timings.startedAt, endedAt: timings.endedAt, sdkStartedAt: before.cpu.timestamp, sdkEndedAt: after.cpu.timestamp }
  const readings = { metrics: metrics, window: window, sdk: after.sdk }
  if (mmkv === undefined || render === undefined) {
    if (mode === 'counters') throw new Error('The selected fixture did not return PerformanceAnalytics thread counters')
    return readings
  }
  if (mmkv.name !== 'mmkv' || render.name !== 'render') throw new Error('Unexpected PerformanceAnalytics window names')
  return {
    ...readings,
    counters: { mmkv: mmkv, render: render },
    metrics: {
      ...metrics,
      mmkvCycles: mmkv.cycles,
      mmkvInstructions: mmkv.instructions,
      mmkvThreadCpuMs: mmkv.threadCpuMs,
      renderCycles: render.cycles,
      renderInstructions: render.instructions,
      renderThreadCpuMs: render.threadCpuMs,
    },
  }
}

let before: Snapshot | undefined
let readings: ReturnType<typeof measure> | undefined
const completion = Promise.withResolvers<z.infer<typeof completedSchema> | Error>()
const receiver = Bun.serve({
  hostname: '127.0.0.1', port: 0, idleTimeout: 60,
  async fetch(request) {
    const url = new URL(request.url)
    if (url.pathname === '/config' && request.method === 'GET') return new Response(`${nonce} ${readPasses} ${mode}`)
    if (request.method !== 'POST') return new Response(null, { status: 405 })
    if (url.pathname === '/api/v1/sessions') return new Response(null, { status: 201 })
    try {
      const json: unknown = await request.json()
      switch (url.pathname) {
        case '/before': {
          const start = beforeSchema.parse(json)
          before = await snapshotAtOrAfter(start.requestedAt)
          break
        }
        case '/result': {
          if (before === undefined) throw new Error('Missing initial SDK sample')
          const timings = timingSchema.parse(json)
          const after = await snapshotAtOrAfter(timings.endedAt)
          readings = measure(before, after, timings)
          break
        }
        case '/complete': {
          const report = completedSchema.parse(json)
          completion.resolve(report)
          break
        }
        case '/failure': {
          const failure = base.extend({ error: errorSchema }).parse(json)
          throw new Error(failure.error.stack)
        }
        default:
          return new Response(null, { status: 404 })
      }
      return new Response('OK')
    } catch (error) {
      const cause = error instanceof Error ? error : new Error(String(error))
      completion.resolve(cause)
      return new Response(cause.message, { status: 500 })
    }
  },
})

const devicePort = 'tcp:9875'
const deadline = setTimeout(() => completion.resolve(new Error('Release benchmark timed out')), 120_000)
try {
  await adb('reverse', devicePort, `tcp:${receiver.port}`)
  const component = `${applicationId}/com.margelo.nitroui.example.MainActivity`
  await adb('shell', 'am', 'start', '-W', '-S', '-n', component)
  const report = await completion.promise
  if (report instanceof Error) throw report
  if (report.tests.length !== 1 || report.tests[0]?.status !== 'passed' || report.fileErrors.length !== 0) {
    throw new Error(`Harness failed: ${JSON.stringify(report)}`)
  }
  if (readings === undefined) throw new Error('The release benchmark finished without SDK readings')
  const serialized = JSON.stringify({ ...report, ...readings })
  await Bun.write(output, serialized)
} finally {
  clearTimeout(deadline)
  await receiver.stop()
  await adb('reverse', '--remove', devicePort)
}
