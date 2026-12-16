import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { findWidgetNativeDependencies } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function appWithModule(manifest: Record<string, unknown>) {
  const directory = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(directory, { recursive: true })
  const root = await mkdtemp(join(directory, 'probe-'))
  roots.push(root)
  await Bun.write(join(root, 'app.json'), '{ "name": "Probe" }')
  await Bun.write(join(root, 'package.json'), '{ "name": "probe" }')
  const moduleDir = join(root, 'mymod')
  await Bun.write(join(moduleDir, 'package.json'), JSON.stringify(manifest))
  await Bun.write(join(moduleDir, 'index.ts'), `
const store = globalThis as unknown as { __probeCounter?: number }
store.__probeCounter = (store.__probeCounter ?? 0) + Date.now()
export function probeValue(): string {
  store.__probeCounter = (store.__probeCounter ?? 0) + 1
  return String(store.__probeCounter)
}
`.trimStart())
  const widget = join(root, 'widgets/Test.widget.tsx')
  await Bun.write(widget, `
import { probeValue } from '../mymod/index.ts'
import { defineWidget, Text } from 'nitro-ui-widgets'

console.log(probeValue())

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: {},
  timeline() {
    return { entries: [{ date: new Date(), data: { v: probeValue() } }] }
  },
  render(entry) {
    return <Text>{probeValue()}</Text>
  },
})
`.trimStart())
  const module = { directory: moduleDir, name: 'MyMod', wrapper: 'app-mymod', namespace: 'mymod', androidLibrary: 'MyMod' }
  return await findWidgetNativeDependencies({ root: root, frameworkDirectory: resolve(import.meta.dir, '..'), files: [widget], modules: [module] })
}

test('PROBE control: module without nitroUIAppExtension is linked', async () => {
  const deps = await appWithModule({ name: 'my-mod' })
  console.log('PROBE control modules:', JSON.stringify(deps.modules.map((m) => m.wrapper)))
  expect(deps.modules.map((m) => m.wrapper)).toEqual(['app-mymod'])
})

test('PROBE: module with nitroUIAppExtension true is linked, not rejected', async () => {
  let result: string
  try {
    const deps = await appWithModule({ name: 'my-mod', nitroUIAppExtension: true })
    result = `linked ${JSON.stringify(deps.modules.map((m) => m.wrapper))}`
  } catch (error) {
    result = `threw ${error instanceof Error ? error.constructor.name + ': ' + error.message.replace(/\s+/g, ' ').slice(0, 300) : String(error)}`
  }
  console.log('PROBE true result:', result)
  expect(result).toBe('linked ["app-mymod"]')
})
