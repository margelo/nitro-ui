import { existsSync } from 'node:fs'
import { hermescPath as hermesc } from '../packages/nitro-hermes/src/index.ts'

const url = 'nitro:///0123456789abcdef.js'
const code = `function boom() { throw new Error('probe') }\nglobalThis.boom = boom\n//# sourceURL=${url}`
const compilerPath = new URL('../packages/bundler/src/bytecodeCompiler.ts', import.meta.url).pathname
let bytes: Uint8Array
if (existsSync(compilerPath)) {
  const { BytecodeCompiler } = await import(compilerPath)
  const compiler = new BytecodeCompiler(hermesc)
  compiler.add('0123456789abcdef', code)
  const result = await compiler.get('0123456789abcdef')
  await compiler.close()
  if ('error' in result) { console.log('COMPILE_ERROR', result.error); process.exit(1) }
  bytes = result.bytecode
  console.log('PATH=BytecodeCompiler')
} else {
  const dir = `/tmp/probe-base-${process.pid}`
  await Bun.write(`${dir}/0123456789abcdef.js`, code)
  const p = Bun.spawn([hermesc, '-emit-binary', '-Xes6-block-scoping', '-Xasync-generators', '-w', '-out', `${dir}/out.hbc`, `${dir}/0123456789abcdef.js`], { stderr: 'pipe' })
  console.log('hermesc stderr:', await new Response(p.stderr).text(), 'exit', await p.exited)
  bytes = new Uint8Array(await Bun.file(`${dir}/out.hbc`).arrayBuffer())
  console.log('PATH=raw hermesc (base control)')
}
await Bun.write(`${process.env.EVIDENCE_DIR ?? '/tmp'}/probe.hbc`, bytes)
const text = Buffer.from(bytes).toString('latin1')
console.log('BYTES', bytes.length)
console.log('CONTAINS_SOURCE_URL', text.includes(url))
console.log('JS_STRINGS', JSON.stringify(text.match(/[\x20-\x7e]{3,}\.js/g)))
