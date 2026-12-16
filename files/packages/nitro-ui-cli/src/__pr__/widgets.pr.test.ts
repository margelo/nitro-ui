import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { readAppConfig } from '../appConfig'
import { discoverModules, type NativeModule } from '../nativeModules'
import { bundleWidgets, findWidgetNativeDependencies, linkedModuleNames, writeLinkedWidgetModules } from '../widgets'

const repo = resolve(import.meta.dir, '../../../..')
const cli = resolve(repo, 'packages/nitro-ui-cli')
const root = resolve(repo, 'apps/widgets-example')
const probe = join(root, 'probe-widgets')
const agenda = join(root, 'widgets/Agenda.widget.tsx')
const linkedPath = join(root, '.nitro/widgets/linked-modules.json')
const out = join(tmpdir(), 'pr-widgets-out')
let agendaSource = ''
const modules: NativeModule[] = []

beforeAll(async () => {
  agendaSource = await readFile(agenda, 'utf8')
  await mkdir(probe, { recursive: true })
  await mkdir(out, { recursive: true })
  const config = await readAppConfig(root)
  for (const m of await discoverModules(root, config.modules)) {
    const header = join(m.directory, 'nitrogen/generated/apple/c++/include', m.name, `${m.name}Autolinking.hpp`)
    if (await Bun.file(header).exists()) modules.push(m)
  }
  console.log('discovered app modules:', JSON.stringify(modules.map((m) => m.wrapper)))
})

afterAll(async () => {
  await writeFile(agenda, agendaSource)
  await rm(probe, { recursive: true, force: true })
})

async function deps(files: string[], extra: NativeModule[] = []) {
  return findWidgetNativeDependencies({ root: root, frameworkDirectory: cli, files: files, modules: [...modules, ...extra] })
}

function widget(imports: string, body = ''): string {
  return `${imports}
import { defineWidget, Text } from 'nitro-ui-widgets'
${body}
export default defineWidget<null>({
  kind: 'probe',
  displayName: 'Probe',
  description: 'Probe',
  families: ['small'],
  placeholder: null,
  timeline() { return { entries: [{ date: new Date(), data: null }], refresh: 'atEnd' } },
  render() { return <Text>probe</Text> },
})
`
}

async function probeFile(name: string, source: string): Promise<string> {
  const path = join(probe, `${name}.widget.tsx`)
  await writeFile(path, source)
  return path
}

test('baseline Agenda links app-nitrowidgets and nitro-ui-swiftui', async () => {
  const names = linkedModuleNames(await deps([agenda]))
  console.log('baseline linked:', JSON.stringify(names))
  expect(names).toEqual(['app-nitrowidgets', 'nitro-ui-swiftui'])
}, 180000)

test('importing nitro-ui-widgets/fetch adds nitro-networking', async () => {
  const file = await probeFile('Fetch', widget("import 'nitro-ui-widgets/fetch'"))
  const d = await deps([file])
  const names = linkedModuleNames(d)
  console.log('fetch linked:', JSON.stringify(names), JSON.stringify(d.frameworkModules))
  expect(names).toContain('nitro-networking')
  expect(d.frameworkModules.find((m) => m.packageName === 'nitro-networking')).toEqual({ packageName: 'nitro-networking', name: 'NitroUINetworking', namespace: 'networking' })
}, 180000)

test('a widget reaching nitro-ui-dev through a helper fails naming it', async () => {
  await writeFile(join(probe, 'devHelper.ts'), "import * as Dev from '../../../packages/nitro-ui-dev/src/index.ts'\nexport function devCount(): number { return Object.keys(Dev).length }\n")
  const file = await probeFile('Dev', widget("import { devCount } from './devHelper'", 'console.log(devCount())'))
  let message = ''
  try { await deps([file]) } catch (error) { message = String(error) }
  console.log('dev error:', message.split('\n')[0])
  expect(message).toContain('nitro-ui-dev')
  expect(message).toContain("can't run in an app extension")
}, 180000)

test('an app module with nitroUIAppExtension false fails naming it', async () => {
  const linksDir = resolve(repo, 'packages/nitro-links')
  const file = await probeFile('Links', widget("import * as Links from '../../../packages/nitro-links/src/index.ts'", 'console.log(Object.keys(Links).length)'))
  const links: NativeModule = { directory: linksDir, name: 'NitroLinks', wrapper: 'app-nitrolinks', namespace: 'links', androidLibrary: 'NitroLinks' }
  let message = ''
  try { await deps([file], [links]) } catch (error) { message = String(error) }
  console.log('links error:', message.split('\n')[0])
  expect(message).toContain('nitro-links')
  expect(message).toContain("can't run in an app extension")
}, 180000)

test('bundle --widgets without linked-modules.json asks for prepare', async () => {
  await rm(probe, { recursive: true, force: true })
  await rm(linkedPath, { force: true })
  let message = ''
  try { await bundleWidgets({ root: root, xcode: false, release: false, output: join(out, 'a.js') }) } catch (error) { message = String(error) }
  console.log('missing linked error:', message)
  expect(message).toContain('Run nitro-ui prepare before bundling widgets.')
}, 180000)

test('bundle --widgets succeeds when linked modules are current', async () => {
  await writeLinkedWidgetModules(root, await deps([agenda]))
  console.log('linked file:', (await readFile(linkedPath, 'utf8')).trim().replace(/\s+/g, ' '))
  await bundleWidgets({ root: root, xcode: false, release: false, output: join(out, 'b.js') })
  expect(await Bun.file(join(out, 'b.js')).exists()).toBe(true)
}, 180000)

test('bundle --widgets fails when a widget gains the fetch import after prepare', async () => {
  await writeFile(agenda, `import 'nitro-ui-widgets/fetch'\n${agendaSource}`)
  let message = ''
  try { await bundleWidgets({ root: root, xcode: false, release: false, output: join(out, 'c.js') }) } catch (error) { message = String(error) }
  console.log('stale error:', message)
  expect(message).toContain('nitro-networking')
  expect(message).toContain('Run nitro-ui prepare')
  await writeLinkedWidgetModules(root, await deps([agenda]))
  await bundleWidgets({ root: root, xcode: false, release: false, output: join(out, 'd.js') })
  expect(await Bun.file(join(out, 'd.js')).exists()).toBe(true)
  await writeFile(agenda, agendaSource)
}, 180000)
