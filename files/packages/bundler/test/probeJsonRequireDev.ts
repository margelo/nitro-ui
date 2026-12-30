import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'

const dir = import.meta.dir
const pluginPath = join(dir, '../src/devJson.ts')
const plugins: any[] = existsSync(pluginPath) ? [(await import(pluginPath)).devJson] : []
console.log('PLUGIN_PRESENT', plugins.length > 0)
const root = await mkdtemp(join(dir, 'probe-'))
const input = join(root, 'entry.js')
await writeFile(join(root, 'list.json'), '[1,2,3]')
await writeFile(join(root, 'obj.json'), '{"value":1,"not-valid":2}')
await writeFile(input, "const list = require('./list.json')\nconst obj = require('./obj.json')\nglobalThis.__result = JSON.stringify({ isArray: Array.isArray(list), length: list.length, keys: Object.keys(list), dash: obj['not-valid'] ?? 'MISSING', value: obj.value })\n")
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
  const hooks = { registerGraph() {}, createModuleHotContext() { return {} }, registerModule() {} }
  ;(globalThis as any).__rolldown_runtime__ = hooks
  delete (globalThis as any).__result
  try {
    new Function(code.replace(/^export .*$/gm, ''))()
    console.log('DEV_ENGINE_REQUIRE_RESULT', (globalThis as any).__result)
  } catch (e) {
    console.log('DEV_ENGINE_REQUIRE_RESULT ERROR', String(e).slice(0, 300))
  }
} finally {
  await engine.close()
  await rm(root, { recursive: true, force: true })
}
