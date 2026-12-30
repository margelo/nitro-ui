import { test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'
import { createHMR } from '../src/client/hmr'
import { resolveOptions } from '../src/resolveOptions'

declare global { var probe: any }

let devJson: any
try { devJson = (await import('../src/devJson' as string)).devJson } catch { devJson = undefined }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function scenario(name: string, files: Record<string, string>, edits: [string, string][]) {
  const dir = await mkdtemp(join(tmpdir(), 'nitro-json-' + name + '-'))
  for (const [f, c] of Object.entries(files)) await writeFile(join(dir, f), c)
  const output = Promise.withResolvers<any>()
  const queue: any[] = []
  let waiter: ((u: any) => void) | undefined
  const obs: any = { name, plugin: devJson !== undefined, steps: [] }
  const engine = await dev({
    input: join(dir, 'entry.ts'),
    plugins: devJson ? [devJson] : [],
    platform: 'neutral',
    resolve: resolveOptions('ios'),
    preserveEntrySignatures: false,
    onLog(level, log) { obs.logs = [...(obs.logs ?? []), level + ':' + log.code] },
    experimental: { devMode: { implement: '', lazy: false } },
  }, { file: 'app.js', sourcemap: 'hidden', format: 'esm', codeSplitting: false }, {
    watch: { skipWrite: true, watcher: { usePolling: true, pollInterval: 50 } },
    onOutput(result) {
      if (result instanceof Error) output.reject(result)
      else output.resolve(result.output[0])
    },
    onHmrUpdates(result) {
      if (result instanceof Error) { const u = { type: 'Error', message: String(result) }; if (waiter) { const w = waiter; waiter = undefined; w(u) } else queue.push(u); return }
      for (const { clientId, update } of result.updates) {
        if (clientId !== 'c-' + name || update.type === 'Noop') continue
        if (waiter) { const w = waiter; waiter = undefined; w(update) } else queue.push(update)
      }
    },
  })
  const next = () => queue.length > 0 ? Promise.resolve(queue.shift()) : Promise.race([new Promise((r) => { waiter = r }), sleep(10000).then(() => ({ type: 'Timeout' }))])
  try {
    await engine.run()
    await engine.registerClient('c-' + name)
    const apply = createHMR('c-' + name)
    const chunk = await output.promise
    obs.bundleMap = chunk.map != null
    globalThis.probe = undefined
    globalThis.eval(chunk.code)
    await engine.notifyPayloadDelivered('app.js')
    obs.before = JSON.stringify(globalThis.probe)
    for (const [file, content] of edits) {
      await sleep(300)
      await writeFile(join(dir, file), content)
      const u: any = await next()
      const step: any = { file, type: u?.type }
      if (u?.type === 'Patch') {
        step.patchMap = u.sourcemap != null
        try { step.applied = apply(u) } catch (e) { step.applyError = String(e) }
        step.after = JSON.stringify(globalThis.probe)
      } else step.detail = JSON.stringify(u).slice(0, 300)
      obs.steps.push(step)
    }
  } catch (e) { obs.error = String(e).slice(0, 400) } finally {
    await engine.close()
    await rm(dir, { recursive: true, force: true })
  }
  console.log('OBS ' + JSON.stringify(obs))
}

const accept = "import.meta.hot.accept((next) => { globalThis.probe = next.snapshot })\n"

test('json probe', async () => {
  await scenario('esm', {
    'entry.ts': "import './dependency'\n",
    'data.json': '{"value":1,"not-valid":2,"default":3}',
    'dependency.ts': "import data, { value } from './data.json'\nexport const snapshot = { value, dv: data.value, nv: data['not-valid'] }\nglobalThis.probe = snapshot\n" + accept,
  }, [['data.json', '{"value":5,"not-valid":6}'], ['data.json', '{"value":7,"not-valid":8}']])
  await scenario('require', {
    'entry.ts': "import './dependency'\n",
    'list.json': '[1,2,3]',
    'obj.json': '{"value":1,"not-valid":2}',
    'dependency.ts': "const list = require('./list.json')\nconst obj = require('./obj.json')\nexport const snapshot = { list, isArray: Array.isArray(list), nv: obj['not-valid'] }\nglobalThis.probe = snapshot\n" + accept,
  }, [['list.json', '[4,5]'], ['obj.json', '{"value":1,"not-valid":9}'], ['list.json', '[6]']])
  await scenario('both', {
    'entry.ts': "import './dependency'\n",
    'data.json': '{"value":1}',
    'dependency.ts': "import data from './data.json'\nconst req = require('./data.json')\nexport const snapshot = { esm: data.value, req: req.value }\nglobalThis.probe = snapshot\n" + accept,
  }, [['data.json', '{"value":2}'], ['data.json', '{"value":3}']])
}, 90000)
