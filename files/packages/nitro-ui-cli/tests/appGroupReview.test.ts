import { afterEach, expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appConfigSchema, readAppConfig } from '../src/appConfig'
import { addWidgetExtension, infoPlistFiles, nativeTargetNames, prepareAppGroup } from '../src/iosWidgetsProject'

const repo = join(import.meta.dir, '../../..')
const starter = join(repo, 'packages/nitro-ui-cli/ios')
const example = join(repo, 'apps/widgets-example/ios')
const bundleId = 'com.margelo.nitroui.widgetsexample'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function starterApp(root: string) {
  await mkdir(root, { recursive: true })
  await cp(starter, join(root, 'ios'), { recursive: true })
  const pbx = join(root, 'ios/NitroUI.xcodeproj/project.pbxproj')
  await writeFile(pbx, (await readFile(pbx, 'utf8')).replaceAll('__BUNDLE_IDENTIFIER__', bundleId))
  await writeFile(join(root, 'app.json'), JSON.stringify({ name: 'WidgetsExample' }))
  return pbx
}

async function check(root: string) {
  const pbx = await starterApp(root)
  await addWidgetExtension(root)
  const actual = await readFile(pbx, 'utf8')
  const expected = await readFile(join(example, 'NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  await writeFile(join(process.env.EVIDENCE_DIR ?? tmpdir(), `applied-${roots.length}.pbxproj`), actual)
  expect(nativeTargetNames(actual)).toEqual(['NitroUI', 'NitroUIWidgets'])
  expect(actual).toBe(expected)
  expect(await Bun.file(join(root, 'ios/NitroUIWidgets/Widgets.swift')).exists()).toBe(true)
  // second run is a no-op
  await addWidgetExtension(root)
  expect(await readFile(pbx, 'utf8')).toBe(actual)
}

test('add-widgets outside a git repo reproduces the example pbxproj', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nui-aw-'))
  roots.push(root)
  await check(root)
})

test('add-widgets for an app in a subdirectory of a git repo', async () => {
  const top = await mkdtemp(join(tmpdir(), 'nui-awgit-'))
  roots.push(top)
  Bun.spawnSync(['git', 'init', '-q'], { cwd: top })
  await check(join(top, 'apps/myapp'))
})

test('prepareAppGroup writes entitlements and Info.plist keys idempotently', async () => {
  const root = await mkdtemp(join(tmpdir(), 'nui-ag-'))
  roots.push(root)
  await cp(example, join(root, 'ios'), { recursive: true })
  // strip the key the PR already committed, to exercise insertion
  for (const p of ['ios/NitroUI/Info.plist', 'ios/NitroUIWidgets/Info.plist']) {
    const f = join(root, p)
    await writeFile(f, (await readFile(f, 'utf8')).replace('\t<key>NitroUIAppGroup</key>\n\t<string>$(NITRO_APP_GROUP)</string>\n', ''))
  }
  await writeFile(join(root, 'app.json'), JSON.stringify({ name: 'WidgetsExample', ios: { appGroup: 'group.com.example.app' } }))
  const config = await readAppConfig(root)
  const project = await readFile(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  expect(infoPlistFiles(project)).toEqual(['NitroUI/Info.plist', 'NitroUIWidgets/Info.plist'])
  const settings = await prepareAppGroup(root, config)
  await prepareAppGroup(root, config)
  expect(settings).toEqual(['NITRO_APP_GROUP = group.com.example.app', 'CODE_SIGN_ENTITLEMENTS = $(NITRO_PROJECT_ROOT)/.nitro/ios/$(TARGET_NAME).entitlements'])
  for (const t of ['NitroUI', 'NitroUIWidgets']) {
    expect(await readFile(join(root, `.nitro/ios/${t}.entitlements`), 'utf8')).toContain('<string>group.com.example.app</string>')
  }
  for (const p of ['ios/NitroUI/Info.plist', 'ios/NitroUIWidgets/Info.plist']) {
    const plist = await readFile(join(root, p), 'utf8')
    expect(plist.split('<key>NitroUIAppGroup</key>').length).toBe(2)
    expect(plist.trimEnd().endsWith('</dict>\n</plist>')).toBe(true)
    // the committed example plist should equal what prepare generates
    expect(plist).toBe(await readFile(join(example, p.slice(4)), 'utf8'))
  }
})

test('appGroup schema', () => {
  const ok = (g: string) => appConfigSchema.safeParse({ name: 'A', ios: { appGroup: g } }).success
  expect(ok('group.com.example.app')).toBe(true)
  expect(ok('group.example')).toBe(true)
  expect(ok('com.example.app')).toBe(false)
  expect(ok('group.')).toBe(false)
  expect(ok('group.com..app')).toBe(false)
  expect(appConfigSchema.parse({ name: 'A' }).ios.appGroup).toBeUndefined()
})
