import { afterEach, expect, spyOn, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appConfigSchema } from '../src/appConfig'
import { prepareAppGroup, prepareURLScheme } from '../src/iosWidgetsProject'

const roots: string[] = []
afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
})

const appPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>CFBundleName</key>
\t<string>App</string>
\t<key>UIApplicationSceneManifest</key>
\t<dict>
\t\t<key>UIApplicationSupportsMultipleScenes</key>
\t\t<false/>
\t</dict>
</dict>
</plist>
`
const widgetPlist = `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
\t<key>NSExtension</key>
\t<dict>
\t\t<key>NSExtensionPointIdentifier</key>
\t\t<string>com.apple.widgetkit-extension</string>
\t</dict>
</dict>
</plist>
`

async function fixture(app = appPlist) {
  const root = await mkdtemp(join(tmpdir(), 'nitro-ui-scheme-'))
  roots.push(root)
  await mkdir(join(root, 'ios/NitroUI.xcodeproj'), { recursive: true })
  await mkdir(join(root, 'ios/NitroUI'), { recursive: true })
  await mkdir(join(root, 'ios/NitroUIWidgets'), { recursive: true })
  await writeFile(join(root, 'ios/NitroUI.xcodeproj/project.pbxproj'), `\t\t\t\tINFOPLIST_FILE = NitroUI/Info.plist;\n\t\t\t\tINFOPLIST_FILE = NitroUIWidgets/Info.plist;\n\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = com.example.app;\n`)
  await writeFile(join(root, 'ios/NitroUI/Info.plist'), app)
  await writeFile(join(root, 'ios/NitroUIWidgets/Info.plist'), widgetPlist)
  return { root, app: join(root, 'ios/NitroUI/Info.plist'), widget: join(root, 'ios/NitroUIWidgets/Info.plist') }
}

function count(text: string, needle: string) {
  return text.split(needle).length - 1
}

test('scheme registers once in the app plist, skips the extension, and is idempotent', async () => {
  const f = await fixture()
  const config = appConfigSchema.parse({ name: 'App', scheme: 'myapp' })
  expect(await prepareURLScheme(f.root, config)).toEqual(['NITRO_URL_SCHEME = myapp'])
  const once = await readFile(f.app, 'utf8')
  console.log('APP PLIST AFTER\n' + once)
  expect(count(once, '<key>CFBundleURLTypes</key>')).toBe(1)
  expect(once).toContain('<string>$(NITRO_URL_SCHEME)</string>')
  // Inserted in the top-level dict, after the nested scene manifest dict closes.
  expect(once.indexOf('<key>CFBundleURLTypes</key>')).toBeGreaterThan(once.indexOf('\t</dict>'))
  expect(once.trimEnd().endsWith('</dict>\n</plist>')).toBe(true)
  expect(await readFile(f.widget, 'utf8')).toBe(widgetPlist)
  await prepareURLScheme(f.root, config)
  expect(await readFile(f.app, 'utf8')).toBe(once)
})

test('unsetting scheme removes the managed block and restores the plist', async () => {
  const f = await fixture()
  await prepareURLScheme(f.root, appConfigSchema.parse({ name: 'App', scheme: 'myapp' }))
  expect(await prepareURLScheme(f.root, appConfigSchema.parse({ name: 'App' }))).toEqual([])
  expect(await readFile(f.app, 'utf8')).toBe(appPlist)
})

test('app group and scheme together, then removing scheme keeps the app group key', async () => {
  const f = await fixture()
  const config = appConfigSchema.parse({ name: 'App', scheme: 'myapp', ios: { appGroup: 'group.com.example.app' } })
  await prepareAppGroup(f.root, config)
  await prepareURLScheme(f.root, config)
  const both = await readFile(f.app, 'utf8')
  expect(both).toContain('<key>NitroUIAppGroup</key>')
  expect(count(both, '<key>CFBundleURLTypes</key>')).toBe(1)
  await prepareURLScheme(f.root, appConfigSchema.parse({ name: 'App', ios: { appGroup: 'group.com.example.app' } }))
  const after = await readFile(f.app, 'utf8')
  expect(after).toContain('<key>NitroUIAppGroup</key>')
  expect(after).not.toContain('CFBundleURLTypes')
})

test('existing URL types are left alone; warns only if the scheme is missing', async () => {
  const existing = (scheme: string) => appPlist.replace('</dict>\n</plist>', `\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${scheme}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n</dict>\n</plist>`)
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const other = await fixture(existing('other'))
    await prepareURLScheme(other.root, appConfigSchema.parse({ name: 'App', scheme: 'myapp' }))
    expect(await readFile(other.app, 'utf8')).toBe(existing('other'))
    expect(warn).toHaveBeenCalledTimes(1)
    console.log('WARN', String(warn.mock.calls[0]?.[0]))
    const same = await fixture(existing('myapp'))
    await prepareURLScheme(same.root, appConfigSchema.parse({ name: 'App', scheme: 'myapp' }))
    expect(await readFile(same.app, 'utf8')).toBe(existing('myapp'))
    expect(warn).toHaveBeenCalledTimes(1)
  } finally {
    warn.mockRestore()
  }
})

test('app.json scheme validation', () => {
  expect(() => appConfigSchema.parse({ name: 'App', scheme: 'MyApp' })).toThrow('scheme must be lowercase')
  expect(() => appConfigSchema.parse({ name: 'App', scheme: '1app' })).toThrow()
  expect(appConfigSchema.parse({ name: 'App', scheme: 'my-app.dev+x' }).scheme).toBe('my-app.dev+x')
})
