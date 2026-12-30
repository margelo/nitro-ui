import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'
import { devJson } from '../src/devJson'

test('JSON modules keep default and valid named exports in dev builds and HMR patches', async () => {
  const root = await mkdtemp(join(import.meta.dir, 'dev-json-'))
  const entry = join(root, 'index.js')
  const data = join(root, 'data.json')
  await writeFile(entry, "import data, { value } from './data.json'\nconsole.log(data, value)")
  await writeFile(data, '{"value":1,"not-valid":2,"default":3,"class":4,"__proto__":{"polluted":true}}')
  const updated = Promise.withResolvers<any>()
  let output: any
  const engine = await dev({
    input: entry,
    plugins: [devJson],
    platform: 'neutral',
    experimental: { devMode: { implement: '', lazy: false } },
  }, { format: 'esm', codeSplitting: false }, {
    watch: { skipWrite: true },
    onOutput(result) {
      output = result
    },
    onHmrUpdates(result) {
      updated.resolve(result)
    },
  })
  try {
    await engine.run()
    await engine.registerClient('client')
    await engine.notifyPayloadDelivered('index.js')
    const state = await engine.getBundleState()
    expect(state.hasStaleOutput).toBe(false)
    await engine.ensureLatestBuildOutput()
    expect(output.output[0].code).toContain('__proto__')
    await writeFile(data, '[1,2,3]')
    const result: any = await updated.promise
    const patch = result.updates.find(({ update }: any) => update.type === 'Patch')?.update
    expect(patch?.code).toContain('default: () => __rolldown_default__')
    expect(patch?.code).toContain('[1,2,3]')
  } finally {
    await engine.close()
    await rm(root, { recursive: true, force: true })
  }
})
