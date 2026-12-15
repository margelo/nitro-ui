import { expect, test } from 'bun:test'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { splitStaticFramework } from '../src/staticFramework'

const entry = resolve(import.meta.dir, 'fixtures/staticFramework/app.ts')

test('PR: plugin-emitted entry chunk', async () => {
  const plugins = { root: resolve(import.meta.dir, 'fixtures/plugins'), entries: ['./entryChunkPlugin.ts'] }
  let outcome: string
  try {
    const split = await splitStaticFramework(entry, { mode: 'production', platform: 'ios', appPlugins: plugins } as any)
    const started = /\}, ("\.\/[^"]+")\)\n\}\)\(\)\n$/.exec(split.app)?.[1]
    outcome = `RESOLVED started=${started}`
  } catch (error) {
    outcome = `REJECTED ${(error as Error).message}`
  }
  console.log('OUTCOME', outcome)
  expect(outcome).toMatch(/^REJECTED The release bundle has more than one entry chunk: app\.js and plugin\.js\./)
})

test('PR: dynamic import app still splits and starts app.js', async () => {
  const dyn = resolve(import.meta.dir, 'fixtures/prDynamic/app.ts')
  const split = await splitStaticFramework(dyn, { mode: 'production', platform: 'ios' })
  const started = /\}, ("\.\/[^"]+")\)\n\}\)\(\)\n$/.exec(split.app)?.[1]
  console.log('DYNAMIC started=', started, 'chunks=', [...split.app.matchAll(/"(\.\/[^"]+\.js)": function/g)].map((m) => m[1]).join(','))
  expect(started).toBe('"./app.js"')
  const ctx: any = {}
  runInNewContext(`${split.framework}\n${split.app}\nglobalThis.result = NitroExample.load()`, ctx)
  expect(await ctx.result).toBe('lazy value')
})
