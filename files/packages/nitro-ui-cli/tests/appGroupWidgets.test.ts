import { afterEach, expect, test } from 'bun:test'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { addWidgetExtension, nativeTargetNames, prepareAppGroup } from '../src/iosWidgetsProject'
import { appConfigSchema, readAppConfig } from '../src/appConfig'

const repo = resolve(import.meta.dir, '../../..')
const template = join(repo, 'packages/nitro-ui-cli/ios')
const examplePbx = join(repo, 'apps/widgets-example/ios/NitroUI.xcodeproj/project.pbxproj')
const evidence = process.env.EVIDENCE_DIR ?? tmpdir()

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

async function starter(git: boolean, appJson: object = { name: 'Starter' }): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-widgets-'))
  roots.push(root)
  await cp(template, join(root, 'ios'), { recursive: true })
  await writeFile(join(root, 'app.json'), JSON.stringify(appJson))
  if (git) {
    const result = Bun.spawnSync(['git', 'init', '-q'], { cwd: root })
    if (result.exitCode !== 0) throw new Error('git init failed: ' + result.stderr.toString())
  }
  return root
}

const pbx = (root: string) => join(root, 'ios/NitroUI.xcodeproj/project.pbxproj')
const normalize = (s: string) => s.replace(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, 'PRODUCT_BUNDLE_IDENTIFIER = X;')

function firstDiff(a: string, b: string): string {
  const al = a.split('\n'), bl = b.split('\n')
  const n = Math.max(al.length, bl.length)
  for (let i = 0; i < n; i++) {
    if (al[i] !== bl[i]) return `line ${i + 1}: actual=${JSON.stringify(al[i])} expected=${JSON.stringify(bl[i])} (actual ${al.length} lines, expected ${bl.length})`
  }
  return 'identical'
}

test('add-widgets on a non-git starter reproduces the widgets example pbxproj', async () => {
  const root = await starter(false)
  const before = await readFile(pbx(root), 'utf8')
  const appId = /PRODUCT_BUNDLE_IDENTIFIER = "?([^";\n]+)"?;/.exec(before)?.[1]
  console.log('template app id:', appId)
  await addWidgetExtension(root)
  const after = await readFile(pbx(root), 'utf8')
  const expected = await readFile(examplePbx, 'utf8')
  await mkdir(evidence, { recursive: true })
  await writeFile(join(evidence, 'added.pbxproj'), after)
  console.log('first diff vs example (bundle ids normalized):', firstDiff(normalize(after), normalize(expected)))
  expect(nativeTargetNames(after)).toEqual(['NitroUI', 'NitroUIWidgets'])
  expect(after).toContain(`PRODUCT_BUNDLE_IDENTIFIER = ${appId}.widgets;`)
  expect(await Bun.file(join(root, 'ios/NitroUIWidgets/Widgets.swift')).exists()).toBe(true)
  expect(await Bun.file(join(root, 'ios/NitroUIWidgets/Info.plist')).exists()).toBe(true)
  expect(normalize(after)).toBe(normalize(expected))
})

test('add-widgets on a starter whose root is a git repository', async () => {
  const root = await starter(true)
  let error: unknown
  try {
    await addWidgetExtension(root)
  } catch (e) {
    error = e
  }
  console.log('git-repo add-widgets error:', error instanceof Error ? error.message.split('\n')[0] : String(error))
  expect(error).toBeUndefined()
  expect(nativeTargetNames(await readFile(pbx(root), 'utf8'))).toContain('NitroUIWidgets')
})

test('add-widgets twice is a no-op the second time', async () => {
  const root = await starter(false)
  await addWidgetExtension(root)
  const once = await readFile(pbx(root), 'utf8')
  await addWidgetExtension(root)
  expect(await readFile(pbx(root), 'utf8')).toBe(once)
})

test('prepareAppGroup writes per-target entitlements, xcconfig lines and one Info.plist key per plist', async () => {
  const group = 'group.com.example.app'
  const root = await starter(false, { name: 'Starter', ios: { appGroup: group } })
  await addWidgetExtension(root)
  const config = await readAppConfig(root)
  const lines = await prepareAppGroup(root, config)
  await prepareAppGroup(root, config)
  expect(lines).toEqual([`NITRO_APP_GROUP = ${group}`, 'CODE_SIGN_ENTITLEMENTS = $(NITRO_PROJECT_ROOT)/.nitro/ios/$(TARGET_NAME).entitlements'])
  for (const target of ['NitroUI', 'NitroUIWidgets']) {
    const ent = await readFile(join(root, `.nitro/ios/${target}.entitlements`), 'utf8')
    expect(ent).toContain(`<string>${group}</string>`)
  }
  for (const plist of ['ios/NitroUI/Info.plist', 'ios/NitroUIWidgets/Info.plist']) {
    const text = await readFile(join(root, plist), 'utf8')
    const count = text.split('<key>NitroUIAppGroup</key>').length - 1
    console.log(plist, 'NitroUIAppGroup count:', count)
    expect(count).toBe(1)
    expect(text.trimEnd().endsWith('</dict>\n</plist>')).toBe(true)
  }
})

test('prepareAppGroup refuses a project that already sets CODE_SIGN_ENTITLEMENTS', async () => {
  const root = await starter(false, { name: 'Starter', ios: { appGroup: 'group.com.example.app' } })
  const text = await readFile(pbx(root), 'utf8')
  await writeFile(pbx(root), text.replace('PRODUCT_NAME = ', 'CODE_SIGN_ENTITLEMENTS = Foo.entitlements;\n\t\t\t\tPRODUCT_NAME = '))
  await expect(prepareAppGroup(root, await readAppConfig(root))).rejects.toThrow('already sets CODE_SIGN_ENTITLEMENTS')
})

test('appGroup schema', () => {
  const ok = (g: string) => appConfigSchema.safeParse({ name: 'A', ios: { appGroup: g } }).success
  expect(ok('group.com.example.app')).toBe(true)
  expect(ok('com.example.app')).toBe(false)
  expect(ok('group.single')).toBe(false)
  expect(ok('group.com.ex ample')).toBe(false)
})
