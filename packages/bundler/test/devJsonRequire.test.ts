import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { dev } from 'rolldown/experimental'
import { devJson } from '../src/devJson'

test('require() of JSON returns the value in dev builds and HMR patches', async () => {
  const root = await mkdtemp(join(import.meta.dir, 'dev-json-require-'))
  const entry = join(root, 'index.js')
  const data = join(root, 'list.json')
  await writeFile(entry, "const list = require('./list.json')\nconsole.log(list.length)")
  await writeFile(data, '[1,2,3]')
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
    await engine.ensureLatestBuildOutput()
    expect(output.output[0].code).toContain('module.exports = JSON.parse("[1,2,3]")')
    await writeFile(data, '[4,5]')
    const result = await updated.promise
    const patch = result.updates.find(({ update }: any) => update.type === 'Patch')?.update
    expect(patch?.code).toContain('[4,5]')
  } finally {
    await engine.close()
    await rm(root, { recursive: true, force: true })
  }
})
