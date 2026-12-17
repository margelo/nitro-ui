import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { bundleWidgets, findWidgetNativeDependencies, writeLinkedWidgetModules } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function createApp(imports: string[]) {
  const directory = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(directory, { recursive: true })
  const root = await mkdtemp(join(directory, 'fetch-order-'))
  roots.push(root)
  await Bun.write(join(root, 'app.json'), '{ "name": "WidgetsTest" }')
  await Bun.write(join(root, 'package.json'), '{ "name": "widgets-test" }')
  const widget = join(root, 'widgets/Test.widget.tsx')
  await Bun.write(widget, `
${imports.join('\n')}
import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: {},
  async timeline() {
    const response = await fetch('https://example.com')
    return { entries: [{ date: new Date(), data: { status: response.status } }] }
  },
  render() {
    return <Text>Test</Text>
  },
})
`.trimStart())
  return { root: root, files: [widget] }
}

async function bundled(imports: string[], label: string) {
  const app = await createApp(imports)
  const deps = await findWidgetNativeDependencies({ root: app.root, frameworkDirectory: resolve(import.meta.dir, '..'), files: app.files, modules: [] })
  await writeLinkedWidgetModules(app.root, deps)
  const output = join(app.root, 'widgets.js')
  await bundleWidgets({ root: app.root, xcode: false, release: false, output: output })
  const code = await Bun.file(output).text()
  await Bun.write(join(process.env.EVIDENCE_DIR ?? '/tmp', `${label}.js`), code)
  const stub = code.indexOf('get fetch by default')
  const install = code.search(/globalThis\.fetch\s*=\s*[\w$]+/)
  console.log(`${label}: stub=${stub} install=${install} length=${code.length}`)
  return { stub, install }
}

test('a widget that imports nitro-ui-widgets/fetch installs the real fetch after the stub', async () => {
  const { stub, install } = await bundled(["import 'nitro-ui-widgets/fetch'"], 'with-fetch')
  expect(stub).toBeGreaterThan(-1)
  expect(install).toBeGreaterThan(-1)
  expect(install).toBeGreaterThan(stub)
})

test('a widget without the import keeps only the stub', async () => {
  const { stub, install } = await bundled([], 'without-fetch')
  expect(stub).toBeGreaterThan(-1)
  expect(install).toBe(-1)
})
