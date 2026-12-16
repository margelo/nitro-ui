import { expect, test } from 'bun:test'
import { cp, mkdtemp, readFile, writeFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { addWidgetExtension, prepareAppGroup, nativeTargetNames } from '../src/iosWidgetsProject'
import { readAppConfig } from '../src/appConfig'

const repo = resolve(import.meta.dir, '../../..')
const bundleId = 'com.margelo.nitroui.widgetsexample'

async function fixture(withGit: boolean, appGroup?: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'nitro-addwidgets-'))
  const app: Record<string, unknown> = { name: 'WidgetsExample' }
  if (appGroup) app.ios = { appGroup }
  await writeFile(join(root, 'app.json'), JSON.stringify(app))
  await cp(join(repo, 'packages/nitro-ui-cli/ios'), join(root, 'ios'), { recursive: true })
  const pbx = join(root, 'ios/NitroUI.xcodeproj/project.pbxproj')
  await writeFile(pbx, (await readFile(pbx, 'utf8')).replaceAll('__BUNDLE_IDENTIFIER__', bundleId))
  if (withGit) {
    const p = Bun.spawnSync(['git', 'init', '-q', root])
    if (p.exitCode !== 0) throw new Error('git init failed')
  }
  return root
}

function firstDiff(a: string, b: string): string {
  const al = a.split('\n'), bl = b.split('\n')
  for (let i = 0; i < Math.max(al.length, bl.length); i++) {
    if (al[i] !== bl[i]) return `line ${i + 1}: actual=${JSON.stringify(al[i])} expected=${JSON.stringify(bl[i])} (actual ${al.length} lines, expected ${bl.length})`
  }
  return 'identical'
}

test('add-widgets outside a git repo reproduces the example project exactly', async () => {
  const root = await fixture(false)
  await addWidgetExtension(root)
  const actual = await readFile(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  const expected = await readFile(join(repo, 'apps/widgets-example/ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  console.log('NON-GIT diff:', firstDiff(actual, expected))
  console.log('NON-GIT widget dir:', (await readdir(join(root, 'ios/NitroUIWidgets'))).sort().join(','))
  expect(nativeTargetNames(actual)).toEqual(['NitroUI', 'NitroUIWidgets'])
  expect(actual === expected).toBe(true)
  // second run is a no-op
  await addWidgetExtension(root)
  expect(await readFile(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')).toBe(actual)
}, 60000)

test('add-widgets when the app root is a git repository', async () => {
  const root = await fixture(true)
  let error: unknown
  try { await addWidgetExtension(root) } catch (e) { error = e }
  const actual = await readFile(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  console.log('GIT-REPO error:', error instanceof Error ? error.message.slice(0, 400) : 'none')
  console.log('GIT-REPO targets after:', nativeTargetNames(actual).join(','))
  expect(error).toBeUndefined()
  expect(nativeTargetNames(actual)).toEqual(['NitroUI', 'NitroUIWidgets'])
}, 60000)

test('prepareAppGroup writes entitlements per target and is idempotent', async () => {
  const group = 'group.com.example.myapp'
  const root = await fixture(false, group)
  await addWidgetExtension(root)
  const config = await readAppConfig(root)
  const settings = await prepareAppGroup(root, config)
  console.log('SETTINGS:', JSON.stringify(settings))
  const files = (await readdir(join(root, '.nitro/ios'))).sort()
  console.log('ENTITLEMENTS:', files.join(','))
  expect(files).toEqual(['NitroUI.entitlements', 'NitroUIWidgets.entitlements'])
  for (const f of files) expect(await readFile(join(root, '.nitro/ios', f), 'utf8')).toContain(`<string>${group}</string>`)
  const plists = ['ios/NitroUI/Info.plist', 'ios/NitroUIWidgets/Info.plist']
  const first = await Promise.all(plists.map((p) => readFile(join(root, p), 'utf8')))
  for (const p of first) expect(p.split('<key>NitroUIAppGroup</key>').length - 1).toBe(1)
  await prepareAppGroup(root, config)
  const second = await Promise.all(plists.map((p) => readFile(join(root, p), 'utf8')))
  expect(second).toEqual(first)
  const widgetPlist = second[1] ?? ''
  const examplePlist = await readFile(join(repo, 'apps/widgets-example/ios/NitroUIWidgets/Info.plist'), 'utf8')
  console.log('WIDGET PLIST vs example:', firstDiff(widgetPlist, examplePlist))
  expect(settings).toContain(`NITRO_APP_GROUP = ${group}`)
}, 60000)
