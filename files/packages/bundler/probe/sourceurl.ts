import { existsSync } from 'node:fs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const evidence = process.env.EVIDENCE_DIR ?? tmpdir()
if (!existsSync(join(import.meta.dir, '../src/bytecodeCompiler.ts'))) {
  console.log('RESULT no bytecodeCompiler.ts in this checkout')
  process.exit(0)
}
const { BytecodeCompiler } = await import('../src/bytecodeCompiler')
const { hermescPath } = await import('nitro-hermes')
console.log('HERMESC', hermescPath, existsSync(hermescPath))
const id = 'abcdef0123456789'
const code = "function boom() {\n  throw new Error('x')\n}\nglobalThis.probe = boom\n//# sourceURL=nitro:///" + id + '.js'
const compiler = new BytecodeCompiler(hermescPath)
compiler.add(id, code)
const result = await compiler.get(id)!
if ('error' in result) {
  console.log('COMPILE_ERROR', result.error)
  process.exit(1)
}
const text = new TextDecoder('latin1').decode(result.bytecode)
const magic = new DataView(result.bytecode.buffer, result.bytecode.byteOffset).getBigUint64(0, true).toString(16)
const names = text.match(/[\x20-\x7e]*abcdef0123456789\.js/g)
await Bun.write(join(evidence, 'bytecode.hbc'), result.bytecode)
await compiler.close()
// Same flags as BytecodeCompiler, but dump the debug filename table.
const dir = await mkdtemp(join(tmpdir(), 'probe-'))
const source = join(dir, id + '.js')
await writeFile(source, code)
const dump = Bun.spawnSync([hermescPath, '-dump-bytecode', '-Xes6-block-scoping', '-Xasync-generators', '-w', source])
const dumpText = dump.stdout.toString() + dump.stderr.toString()
await Bun.write(join(evidence, 'dump.txt'), dumpText)
const filenameLines = dumpText.split('\n').filter((line) => line.includes(id) || /filename/i.test(line)).slice(0, 12)
console.log('MAGIC', magic)
console.log('EMBEDDED_NAMES', JSON.stringify(names))
console.log('HAS_NITRO_URL', text.includes('nitro:///' + id + '.js'))
console.log('HAS_TEMP_PATH', /nitro-ui-bytecode-/.test(text))
console.log('DUMP_FILENAME_LINES', JSON.stringify(filenameLines))
