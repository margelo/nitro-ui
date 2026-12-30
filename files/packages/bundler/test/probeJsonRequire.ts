import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'rolldown'
import { dev } from 'rolldown/experimental'

const dir = import.meta.dir
const pluginPath = join(dir, '../src/devJson.ts')
const plugins: any[] = existsSync(pluginPath) ? [(await import(pluginPath)).devJson] : []
console.log('PLUGIN_PRESENT', plugins.length > 0)
const root = await mkdtemp(join(dir, 'probe-'))
const input = join(root, 'entry.js')
await writeFile(join(root, 'app.json'), '{}')
await writeFile(join(root, 'list.json'), '[1,2,3]')
await writeFile(join(root, 'obj.json'), '{"value":1,"not-valid":2}')
await writeFile(input, "const list = require('./list.json')\nconst obj = require('./obj.json')\nglobalThis.__result = JSON.stringify({ isArray: Array.isArray(list), length: list.length, keys: Object.keys(list), dash: obj['not-valid'], value: obj.value })\n")

function evalCode(label: string, code: string) {
  try {
    delete (globalThis as any).__result
    new Function(code)()
    console.log(label, (globalThis as any).__result)
  } catch (e) {
    console.log(label, 'ERROR', String(e).slice(0, 200))
  }
}

try {
  const rel = await build({ input, platform: 'neutral', write: false, output: { format: 'iife' } })
  evalCode('BUILD_NO_PLUGIN', rel.output[0].code)
  const wp = await build({ input, plugins, platform: 'neutral', write: false, output: { format: 'iife' } })
  evalCode('BUILD_WITH_DEVJSON_IF_PRESENT', wp.output[0].code)
  await Bun.write(join(process.env.EVIDENCE_DIR ?? '/tmp', 'build_with_plugin.js'), wp.output[0].code)
  try {
    const { bundle } = await import('../src/bundle')
    const real: any = await bundle(input, undefined, { mode: 'production', platform: 'ios', reactCompiler: false })
    evalCode('REAL_RELEASE_BUNDLE', real.output[0].code)
  } catch (e) {
    console.log('REAL_RELEASE_BUNDLE', 'SETUP_ERROR', String(e).slice(0, 200))
  }
  let output: any
  const engine = await dev({
    input,
    plugins,
    platform: 'neutral',
    experimental: { devMode: { implement: '', lazy: false } },
  } as any, { format: 'esm', codeSplitting: false } as any, {
    watch: { skipWrite: true },
    onOutput(result: any) { output = result },
  } as any)
  try {
    await engine.run()
    await engine.ensureLatestBuildOutput()
    const code: string = output?.output?.[0]?.code ?? ''
    await Bun.write(join(process.env.EVIDENCE_DIR ?? '/tmp', 'dev_output.js'), code)
    const i = code.indexOf('list.json')
    console.log('DEV_SNIPPET', JSON.stringify(code.slice(Math.max(0, i - 200), i + 600)))
    const req = code.match(/const list = [^\n]*/)
    console.log('DEV_REQUIRE_LINE', req?.[0])
    evalCode('DEV_ENGINE_EVAL', code.replace(/^export .*$/gm, ''))
  } finally {
    await engine.close()
  }
} finally {
  await rm(root, { recursive: true, force: true })
}
