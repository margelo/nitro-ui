import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { bundleWidgets, findWidgetNativeDependencies, writeLinkedWidgetModules } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function createApp(appJson: string) {
  const directory = resolve(import.meta.dir, '../../../apps/widgets-example/.nitro')
  await mkdir(directory, { recursive: true })
  const root = await mkdtemp(join(directory, 'scheme-test-'))
  roots.push(root)
  await Bun.write(join(root, 'app.json'), appJson)
  await Bun.write(join(root, 'package.json'), '{ "name": "scheme-test" }')
  const widget = join(root, 'widgets/Test.widget.tsx')
  await Bun.write(widget, `import { defineWidget, Text } from 'nitro-ui-widgets'

export default defineWidget({
  kind: 'test',
  displayName: 'Test',
  description: 'Test',
  families: ['small'],
  placeholder: {},
  timeline() {
    return { entries: [{ date: new Date(), data: {} }] }
  },
  render() {
    return <Text>Test</Text>
  },
})
`)
  return { root: root, files: [widget] }
}

async function deps(app: { root: string; files: string[] }) {
  return await findWidgetNativeDependencies({ root: app.root, frameworkDirectory: resolve(import.meta.dir, '..'), files: app.files, modules: [], envFile: undefined })
}

test('PROBE the generated widget entry passes the scheme and it reaches the bundle', async () => {
  const app = await createApp('{ "name": "SchemeTest", "scheme": "myapp" }')
  const dependencies = await deps(app)
  const entry = await readFile(join(app.root, '.nitro/widgets/index.ts'), 'utf8')
  console.log('PROBE entry:\n' + entry)
  expect(entry).toContain('registerWidgets([widget0], { scheme: "myapp" })')
  await writeLinkedWidgetModules(app.root, dependencies)
  const output = join(app.root, 'widgets.js')
  await bundleWidgets({ root: app.root, xcode: false, release: false, output: output, envFile: undefined })
  const code = await Bun.file(output).text()
  expect(code).toContain('"myapp"')
}, 60000)

test('PROBE without a scheme the entry keeps the old call', async () => {
  const app = await createApp('{ "name": "SchemeTest" }')
  await deps(app)
  const entry = await readFile(join(app.root, '.nitro/widgets/index.ts'), 'utf8')
  expect(entry).toContain('registerWidgets([widget0])\n')
}, 60000)
