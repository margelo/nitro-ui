import { appendFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { spawn } from 'bun'
import { z } from 'zod'
import { bundle } from '../../../packages/bundler/src/bundle'
import { compilerFlags } from '../../../packages/bundler/src/release'
import { listBenchmarkCases } from './benchmark'

// Compares the JavaScript cost of ListDataSource between two checkouts. Both are
// compiled to native code by Static Hermes with the Release flags, because JIT
// timings from Bun do not predict them. Fails when a case uses over 25% more CPU time.

const head = resolve(import.meta.dir, '../../..')
const { values } = parseArgs({
  options: {
    /** Checkout of the revision to compare against. */
    base: { type: 'string' },
    /** A host shermes that can link executables, from a Hermes build tree. */
    shermes: { type: 'string' },
    /** Runs of each binary. The medians are compared. */
    rounds: { type: 'string', default: '9' },
    /** Largest accepted slowdown of a case, in percent. */
    threshold: { type: 'string', default: '25' },
  },
})
if (values.base === undefined || values.shermes === undefined) {
  throw new Error('Usage: bun scripts/performance/list-js/guard.ts --base <checkout> --shermes <path> [--rounds 9] [--threshold 25]')
}
const base = resolve(values.base)
const shermes = resolve(values.shermes)
const rounds = z.coerce.number().int().positive().parse(values.rounds)
const threshold = z.coerce.number().positive().parse(values.threshold)
const availability = z.boolean()

async function run(command: string[], directory: string) {
  const child = spawn(command, { cwd: directory, stdout: 'pipe', stderr: 'inherit' })
  const output = await new Response(child.stdout).text()
  const status = await child.exited
  if (status !== 0) {
    throw new Error(`${command[0]} exited with status ${status}`)
  }
  const usage = child.resourceUsage()
  if (usage === undefined) {
    throw new Error(`${command[0]} reported no resource usage`)
  }
  // CPU time, unlike elapsed time, does not grow while other jobs hold the cores.
  return { output: output, cpuMilliseconds: Number(usage.cpuTime.user) / 1000 }
}

/** Builds one case of the head's benchmark against one checkout's ListDataSource. */
async function build(side: string, checkout: string, index: number, name: string, directory: string): Promise<string> {
  const source = join(checkout, 'packages/nitro-ui-renderer/src/components/List/ListDataSource.ts')
  const benchmark = join(import.meta.dir, 'benchmark.ts')
  const entry = join(directory, `${side}-${index}.entry.js`)
  const bundled = join(directory, `${side}-${index}.js`)
  const binary = join(directory, `${side}-${index}`)
  await writeFile(entry, [
    `import * as source from ${JSON.stringify(source)}`,
    `import { runListBenchmarkCase } from ${JSON.stringify(benchmark)}`,
    `print(JSON.stringify(runListBenchmarkCase(source, ${JSON.stringify(name)})))`,
    '',
  ].join('\n'))
  await bundle(entry, bundled, { mode: 'production' })
  await run([shermes, ...compilerFlags, '-w', '-o', binary, bundled], directory)
  return binary
}

function median(samples: number[]): number {
  const sorted = samples.toSorted((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle]
  const lower = sorted.length % 2 === 0 ? sorted[middle - 1] : upper
  if (upper === undefined || lower === undefined) {
    throw new Error('A benchmark case has no samples.')
  }
  return (lower + upper) / 2
}

/** Median CPU milliseconds of a binary, or undefined when its revision lacks the case. */
type Measure = () => Promise<number | undefined>

function measured(binary: string, directory: string): { run: Measure; median: () => number | undefined } {
  const samples: number[] = []
  let available = true
  return {
    run: async () => {
      const result = await run([binary], directory)
      const parsed: unknown = JSON.parse(result.output)
      available = availability.parse(parsed)
      samples.push(result.cpuMilliseconds)
      return result.cpuMilliseconds
    },
    median: () => (available ? median(samples) : undefined),
  }
}

const directory = await mkdtemp(join(tmpdir(), 'list-js-'))
try {
  const cases = await Promise.all(listBenchmarkCases.map(async (benchmark, index) => {
    const [baseBinary, headBinary] = await Promise.all([
      build('base', base, index, benchmark.name, directory),
      build('head', head, index, benchmark.name, directory),
    ])
    return {
      name: benchmark.name,
      calls: benchmark.calls,
      base: measured(baseBinary, directory),
      head: measured(headBinary, directory),
    }
  }))
  for (let round = 0; round < rounds; round++) {
    for (const benchmark of cases) {
      // Alternating the order keeps thermal and scheduling drift out of the comparison.
      const order = round % 2 === 0 ? [benchmark.base, benchmark.head] : [benchmark.head, benchmark.base]
      for (const side of order) {
        await side.run()
      }
    }
  }

  const lines = [
    `| Case | Base | Head | Change |`,
    `| --- | ---: | ---: | ---: |`,
  ]
  const regressions: string[] = []
  for (const benchmark of cases) {
    const headMedian = benchmark.head.median()
    const baseMedian = benchmark.base.median()
    if (headMedian === undefined) {
      throw new Error(`The head cannot run "${benchmark.name}".`)
    }
    const headText = `${(headMedian * 1000 / benchmark.calls).toFixed(1)} µs`
    if (baseMedian === undefined) {
      // The base revision predates this case, so there is nothing to compare.
      lines.push(`| ${benchmark.name} | not available | ${headText} | |`)
      continue
    }
    const change = (headMedian / baseMedian - 1) * 100
    const sign = change >= 0 ? '+' : ''
    lines.push(`| ${benchmark.name} | ${(baseMedian * 1000 / benchmark.calls).toFixed(1)} µs | ${headText} | ${sign}${change.toFixed(1)}% |`)
    if (change > threshold) {
      regressions.push(`${benchmark.name} is ${change.toFixed(1)}% slower`)
    }
  }
  const verdict = regressions.length === 0
    ? `No case is more than ${threshold}% slower than the base.`
    : `Slower than the ${threshold}% limit: ${regressions.join('; ')}.`
  const report = [
    '### List JavaScript cost under Static Hermes',
    '',
    `CPU time per call, including a share of process startup. Median of ${rounds} alternating runs per revision.`,
    '',
    ...lines,
    '',
    verdict,
    '',
  ].join('\n')
  console.log(report)
  const summary = process.env.GITHUB_STEP_SUMMARY
  if (summary !== undefined) {
    await appendFile(summary, report)
  }
  if (regressions.length > 0) {
    process.exitCode = 1
  }
} finally {
  await rm(directory, { recursive: true, force: true })
}
