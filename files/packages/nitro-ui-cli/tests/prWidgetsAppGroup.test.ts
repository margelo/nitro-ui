import { afterEach, expect, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initializeIOS } from '../src/initializeIOS'
import { addWidgetExtension, infoPlistFiles, nativeTargetNames, prepareAppGroup } from '../src/iosWidgetsProject'
import { appConfigSchema, readAppConfig } from '../src/appConfig'

const dirs: string[] = []
afterEach(async () => {
  for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true })
})

const example = join(import.meta.dir, '../../../apps/widgets-example')
const group = 'group.com.margelo.nitroui.widgetsexample'

function git(cwd: string, ...args: string[]) {
  const r = Bun.spawnSync(['git', '-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'init.defaultBranch=main', ...args], { cwd, stderr: 'pipe', stdout: 'pipe' })
  if (r.exitCode !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr.toString()}`)
}

async function starter(options: { subdir?: string; git?: boolean } = {}) {
  const base = await mkdtemp(join(tmpdir(), 'nitro-ui-pr-'))
  dirs.push(base)
  const root = options.subdir ? join(base, options.subdir) : base
  await mkdir(root, { recursive: true })
  await writeFile(join(root, 'app.json'), JSON.stringify({ name: 'WidgetsExample', ios: { appGroup: group } }))
  await initializeIOS({ root, bundleIdentifier: 'com.margelo.nitroui.widgetsexample', displayName: 'WidgetsExample' })
  if (options.git) {
    git(base, 'init', '-q')
    git(base, 'add', '-A')
    git(base, 'commit', '-q', '-m', 'init')
  }
  return root
}

const pbx = (root: string) => join(root, 'ios/NitroUI.xcodeproj/project.pbxproj')

test('add-widgets on a fresh starter (no git) reproduces the example project exactly', async () => {
  const root = await starter()
  await addWidgetExtension(root)
  const actual = await readFile(pbx(root), 'utf8')
  const expected = await readFile(join(example, 'ios/NitroUI.xcodeproj/project.pbxproj'), 'utf8')
  expect(nativeTargetNames(actual)).toEqual(['NitroUI', 'NitroUIWidgets'])
  expect(actual).toBe(expected)
  expect(await Bun.file(join(root, 'ios/NitroUIWidgets/Widgets.swift')).exists()).toBe(true)
  expect(await Bun.file(join(root, 'ios/NitroUIWidgets/Info.plist')).exists()).toBe(true)
})

test('add-widgets works when the app root is a git repository root', async () => {
  const root = await starter({ git: true })
  await addWidgetExtension(root)
  expect(nativeTargetNames(await readFile(pbx(root), 'utf8'))).toEqual(['NitroUI', 'NitroUIWidgets'])
})

test('add-widgets works when the app lives in a subdirectory of a monorepo', async () => {
  const root = await starter({ subdir: 'apps/MyApp', git: true })
  await addWidgetExtension(root)
  expect(nativeTargetNames(await readFile(pbx(root), 'utf8'))).toEqual(['NitroUI', 'NitroUIWidgets'])
})

test('add-widgets twice leaves the project unchanged', async () => {
  const root = await starter()
  await addWidgetExtension(root)
  const once = await readFile(pbx(root), 'utf8')
  await addWidgetExtension(root)
  expect(await readFile(pbx(root), 'utf8')).toBe(once)
})

test('prepareAppGroup writes entitlements and Info.plist keys, idempotently', async () => {
  const root = await starter()
  await addWidgetExtension(root)
  const config = await readAppConfig(root)
  const project = await readFile(pbx(root), 'utf8')
  expect(infoPlistFiles(project)).toEqual(['NitroUI/Info.plist', 'NitroUIWidgets/Info.plist'])
  const lines = await prepareAppGroup(root, config)
  expect(lines).toEqual([`NITRO_APP_GROUP = ${group}`, 'CODE_SIGN_ENTITLEMENTS = $(NITRO_PROJECT_ROOT)/.nitro/ios/$(TARGET_NAME).entitlements'])
  for (const target of ['NitroUI', 'NitroUIWidgets']) {
    const ent = await readFile(join(root, `.nitro/ios/${target}.entitlements`), 'utf8')
    expect(ent).toContain(`<string>${group}</string>`)
  }
  await prepareAppGroup(root, config)
  for (const plist of ['NitroUI/Info.plist', 'NitroUIWidgets/Info.plist']) {
    const text = await readFile(join(root, 'ios', plist), 'utf8')
    expect(text.split('<key>NitroUIAppGroup</key>').length - 1).toBe(1)
    expect(text.indexOf('<key>NitroUIAppGroup</key>')).toBeLessThan(text.lastIndexOf('</dict>'))
  }
  expect(await readFile(join(root, 'ios/NitroUIWidgets/Info.plist'), 'utf8')).toBe(await readFile(join(example, 'ios/NitroUIWidgets/Info.plist'), 'utf8'))
})

test('prepareAppGroup rejects a project that already sets CODE_SIGN_ENTITLEMENTS', async () => {
  const root = await starter()
  const project = await readFile(pbx(root), 'utf8')
  await writeFile(pbx(root), project.replace('CODE_SIGN_STYLE = Automatic;', 'CODE_SIGN_STYLE = Automatic;\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = NitroUI/NitroUI.entitlements;'))
  await expect(prepareAppGroup(root, await readAppConfig(root))).rejects.toThrow('already sets CODE_SIGN_ENTITLEMENTS')
})

test('prepareAppGroup does nothing without ios.appGroup', async () => {
  const root = await starter()
  await writeFile(join(root, 'app.json'), JSON.stringify({ name: 'WidgetsExample' }))
  expect(await prepareAppGroup(root, await readAppConfig(root))).toEqual([])
  expect(await Bun.file(join(root, '.nitro/ios/NitroUI.entitlements')).exists()).toBe(false)
})

test('ios.appGroup validation', () => {
  const ok = (g: string) => appConfigSchema.safeParse({ name: 'A', ios: { appGroup: g } }).success
  expect(ok('group.com.example.app')).toBe(true)
  expect(ok('com.example.app')).toBe(false)
  expect(ok('group.app')).toBe(false)
  expect(ok('group.com.example.app\n')).toBe(false)
})
