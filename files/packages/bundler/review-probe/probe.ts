import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { BytecodeCompiler } from '../src/bytecodeCompiler'
import { SourceMaps } from '../src/sourceMaps'

const evidence = process.env.EVIDENCE_DIR ?? '/tmp/evidence'
await mkdir(evidence, { recursive: true })
const { hermescPath } = await import('nitro-hermes')
const code = "var helper = function helper() {\n  throw new Error('boom from helper')\n}\n" + "function callIt() {\n  helper()\n}\ncallIt()\n"
const firstEnd = code.indexOf('function callIt')
const map = { version: 3, names: [], sources: ['/app/x.ts'], sourcesContent: [code], mappings: '' }
const maps = new SourceMaps('/app')
const scripts = maps.addScripts('ios', code, map as any, [firstEnd, code.length], 'compiler')
const compiler = new BytecodeCompiler(hermescPath)
const files: string[] = []
for (const script of scripts) {
  compiler.add(script.id, script.code)
  const compiled = await compiler.get(script.id)!
  if ('error' in compiled) { console.log('COMPILE_ERROR', compiled.error); process.exit(1) }
  const bytes = Buffer.from(compiled.bytecode)
  const file = join(evidence, `${script.id}.hbc`)
  await writeFile(file, bytes)
  await writeFile(join(evidence, `${script.id}.js`), script.code)
  files.push(file)
  console.log(`SCRIPT ${script.id} hbcBytes=${bytes.length} containsNitroURL=${bytes.includes('nitro:///' + script.id + '.js')} containsTempDir=${bytes.includes('nitro-ui-bytecode-')} tail=${JSON.stringify(script.code.slice(-40))}`)
}
await compiler.close()
await writeFile(join(evidence, 'files.txt'), files.join('\n'))
console.log('HERMESC', hermescPath)
