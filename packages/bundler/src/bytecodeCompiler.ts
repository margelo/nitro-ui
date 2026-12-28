import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import type { OutputChunk } from 'rolldown'

/** A script's bytecode, or the compiler's message when it couldn't compile it. */
export type CompiledScript = { bytecode: Uint8Array } | { error: string }

/** Finds where each module ends in an unminified dev bundle, in run order. */
export function moduleEnds(chunk: Pick<OutputChunk, 'code' | 'moduleIds' | 'modules'>) {
  const ends: number[] = []
  let cursor = 0
  for (const id of chunk.moduleIds) {
    const code = chunk.modules[id]!.code
    if (code === null) continue
    const start = chunk.code.indexOf(code, cursor)
    if (start === -1) throw new Error(`The bundle doesn't contain the code of ${id} after the module before it. A plugin that changes the bundle in renderChunk can cause this.`)
    cursor = start + code.length
    ends.push(cursor)
  }
  // Code after the last module, such as the call that runs a wrapped entry or a plugin's footer, runs with the last module.
  ends[ends.length - 1] = chunk.code.length
  return ends
}

/** Compiles scripts to Hermes bytecode, a few at a time, and keeps each one's result under its ID. */
export class BytecodeCompiler {
  private compiled = new Map<string, Promise<CompiledScript>>()

  private waiting: (() => void)[] = []

  private running = 0

  private directory = mkdtemp(join(tmpdir(), 'nitro-ui-bytecode-'))

  constructor(private hermesc: string) {}

  /** Starts compiling the script unless a script with this ID was added before. */
  add(id: string, code: string) {
    if (!this.compiled.has(id)) this.compiled.set(id, this.compile(id, code))
  }

  get(id: string) {
    return this.compiled.get(id)
  }

  async close() {
    await rm(await this.directory, { recursive: true, force: true })
  }

  private async compile(id: string, code: string): Promise<CompiledScript> {
    // A finished compile hands its slot to the next waiting one.
    if (this.running < availableParallelism()) this.running++
    else await new Promise<void>((resolve) => this.waiting.push(resolve))
    const directory = await this.directory
    const source = join(directory, `${id}.js`)
    const output = join(directory, `${id}.hbc`)
    try {
      await writeFile(source, code)
      // The language flags of a Release build. hermesc optimizes by default, and keeps line information for stack traces.
      const process = Bun.spawn([this.hermesc, '-emit-binary', '-Xes6-block-scoping', '-Xasync-generators', '-w', '-out', output, source], {
        stdout: 'ignore', stderr: 'pipe',
      })
      const message = await new Response(process.stderr).text()
      if (await process.exited !== 0) return { error: message }
      return { bytecode: new Uint8Array(await readFile(output)) }
    } finally {
      await rm(source, { force: true })
      await rm(output, { force: true })
      const next = this.waiting.shift()
      if (next === undefined) this.running--
      else next()
    }
  }
}
