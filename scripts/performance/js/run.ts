import { appendFile, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { spawn } from 'bun'
import { z } from 'zod'
import { bundle } from '../../../packages/bundler/src/bundle'
import { compilerFlags } from '../../../packages/bundler/src/release'
import { loadAreas } from './cases'

// JS performance tests. Compares the cost of framework JavaScript between two
// checkouts. Both are compiled to native code by Static Hermes with the Release
// flags, because JIT timings from Bun do not predict them. Fails when a case
// uses over 25% more CPU time on the head. The cases live in ./cases.

const head = resolve(import.meta.dir, '../../..')
const { values } = parseArgs({
  options: {
    /** Checkout of the revision to compare against. */
    base: { type: 'string' },
    /** A host shermes that can link executables, from a Hermes build tree. */
    shermes: { type: 'string' },
    full: { type: 'boolean', default: false },
    /** Runs of each binary. The medians are compared. */
    rounds: { type: 'string', default: '9' },
    /** Largest accepted increase of a case, in percent. */
    threshold: { type: 'string', default: '25' },
  },
})
if (values.base === undefined || values.shermes === undefined) {
  throw new Error('Usage: bun scripts/performance/js/run.ts --base <checkout> --shermes <path> [--rounds 9] [--threshold 25]')
}
const base = resolve(values.base)
const shermes = resolve(values.shermes)
const rounds = z.coerce.number().int().positive().parse(values.rounds)
const threshold = z.coerce.number().positive().parse(values.threshold)
const completedCalls = z.number().int().positive()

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

interface CaseBuild {
  /** File name stem, unique per side and case. */
  id: string
  /** Checkout that provides the module under test. */
  checkout: string
  areaName: string
  module: string
  caseName: string
}

/** Compiles one case of the head's suite against one checkout's framework module. */
async function build(target: CaseBuild, directory: string): Promise<string> {
  const entry = join(directory, `${target.id}.entry.js`)
  const bundled = join(directory, `${target.id}.js`)
  const binary = join(directory, target.id)
  const imports = {
    module: join(target.checkout, target.module),
    area: join(import.meta.dir, 'cases', `${target.areaName}.ts`),
    runCase: join(import.meta.dir, 'case.ts'),
  }
  await writeFile(entry, [
    `import * as subject from ${JSON.stringify(imports.module)}`,
    `import area from ${JSON.stringify(imports.area)}`,
    `import { runCase } from ${JSON.stringify(imports.runCase)}`,
    `print(JSON.stringify(runCase(area, ${JSON.stringify(target.caseName)}, subject)))`,
    '',
  ].join('\n'))
  await bundle(entry, bundled, { mode: 'production' })
  await run([shermes, ...compilerFlags, '-w', '-o', binary, bundled], directory)
  return binary
}

/** One run of a compiled case. Returns its CPU time in milliseconds. */
async function measure(binary: string, calls: number, directory: string): Promise<number> {
  const result = await run([binary], directory)
  const parsed: unknown = JSON.parse(result.output)
  // A binary that did less than the whole case must not count as a fast run.
  if (completedCalls.parse(parsed) !== calls) {
    throw new Error(`${binary} did not complete its ${calls} calls`)
  }
  return result.cpuMilliseconds
}

function median(samples: number[]): number {
  const sorted = samples.toSorted((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle]
  const lower = sorted.length % 2 === 0 ? sorted[middle - 1] : upper
  if (upper === undefined || lower === undefined) {
    throw new Error('A case has no samples.')
  }
  return (lower + upper) / 2
}

/** The start of an error, which names the cause without the compiler's source excerpt. */
function summarize(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  const lines = text.split('\n').filter((line) => line.trim() !== '')
  return lines.slice(0, 2).join(' ')
}

const directory = await mkdtemp(join(tmpdir(), 'js-performance-'))
try {
  const areas = await loadAreas()
  const pending = Object.entries(areas).flatMap(([areaName, area]) => area.cases
    .filter((benchmark) => values.full || !benchmark.extended)
    .map((benchmark) => ({
      areaName: areaName,
      module: area.module,
      caseName: benchmark.name,
      calls: benchmark.calls,
    })))
  // Limit concurrent linkers on small CI machines, including when running the full matrix.
  const cases = []
  for (const [index, benchmark] of pending.entries()) {
    const target = { areaName: benchmark.areaName, module: benchmark.module, caseName: benchmark.caseName }
    const headBinary = await build({ ...target, id: `head-${index}`, checkout: head }, directory)
    // A case for code that is new on the head cannot build or run on the base.
    // It is reported as such instead of being dropped from the comparison.
    let baseBinary: string | undefined
    let baseFailure: string | undefined
    try {
      baseBinary = await build({ ...target, id: `base-${index}`, checkout: base }, directory)
      await measure(baseBinary, benchmark.calls, directory)
    } catch (error) {
      baseBinary = undefined
      baseFailure = summarize(error)
    }
    const headSamples: number[] = []
    const baseSamples: number[] = []
    cases.push({
      name: `${benchmark.areaName}: ${benchmark.caseName}`,
      calls: benchmark.calls,
      headBinary: headBinary,
      baseBinary: baseBinary,
      baseFailure: baseFailure,
      headSamples: headSamples,
      baseSamples: baseSamples,
    })
  }
  for (let round = 0; round < rounds; round++) {
    for (const benchmark of cases) {
      const sides = [{ binary: benchmark.headBinary, samples: benchmark.headSamples }]
      if (benchmark.baseBinary !== undefined) {
        sides.push({ binary: benchmark.baseBinary, samples: benchmark.baseSamples })
      }
      // Alternating the order keeps thermal and scheduling drift out of the comparison.
      const order = round % 2 === 0 ? sides.toReversed() : sides
      for (const side of order) {
        const cpuMilliseconds = await measure(side.binary, benchmark.calls, directory)
        side.samples.push(cpuMilliseconds)
      }
    }
  }

  const lines = [
    `| Case | Base | Head | Change |`,
    `| --- | ---: | ---: | ---: |`,
  ]
  const regressions: string[] = []
  const uncompared: string[] = []
  for (const benchmark of cases) {
    const headMedian = median(benchmark.headSamples)
    const headText = `${(headMedian * 1000 / benchmark.calls).toFixed(1)} µs`
    if (benchmark.baseFailure !== undefined) {
      lines.push(`| ${benchmark.name} | cannot run | ${headText} | not compared |`)
      uncompared.push(`${benchmark.name} (${benchmark.baseFailure})`)
      continue
    }
    const baseMedian = median(benchmark.baseSamples)
    const change = (headMedian / baseMedian - 1) * 100
    const sign = change >= 0 ? '+' : ''
    lines.push(`| ${benchmark.name} | ${(baseMedian * 1000 / benchmark.calls).toFixed(1)} µs | ${headText} | ${sign}${change.toFixed(1)}% |`)
    if (change > threshold) {
      regressions.push(`${benchmark.name} is ${change.toFixed(1)}% slower`)
    }
  }
  const verdict = regressions.length === 0
    ? `No compared case is more than ${threshold}% slower than the base.`
    : `Slower than the ${threshold}% limit: ${regressions.join('; ')}.`
  const report = [
    '### JS performance tests',
    '',
    `Framework JavaScript compiled by Static Hermes. CPU time per call, including a share of process startup. Median of ${rounds} alternating runs per revision.`,
    '',
    ...lines,
    '',
    verdict,
    '',
  ]
  if (uncompared.length > 0) {
    report.push(`Not compared, because the base cannot run them: ${uncompared.join('; ')}.`, '')
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.log(`::warning title=JS performance tests::${uncompared.length} case(s) could not run on the base and were not compared.`)
    }
  }
  const text = report.join('\n')
  console.log(text)
  const summary = process.env.GITHUB_STEP_SUMMARY
  if (summary !== undefined) {
    await appendFile(summary, text)
  }
  if (regressions.length > 0) {
    process.exitCode = 1
  }
} finally {
  await rm(directory, { recursive: true, force: true })
}
