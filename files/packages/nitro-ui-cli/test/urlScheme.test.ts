import { expect, spyOn, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appConfigSchema } from '../src/appConfig'
import { prepareURLScheme } from '../src/iosWidgetsProject'

const appPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>CFBundleName</key>
\t<string>App</string>
\t<key>UIApplicationSceneManifest</key>
\t<dict>
\t\t<key>UISceneConfigurations</key>
\t\t<dict/>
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

async function fixture(app: string) {
  const root = await mkdtemp(join(tmpdir(), 'scheme-'))
  await mkdir(join(root, 'ios/App.xcodeproj'), { recursive: true })
  await mkdir(join(root, 'ios/App'), { recursive: true })
  await mkdir(join(root, 'ios/Widgets'), { recursive: true })
  await writeFile(join(root, 'ios/App.xcodeproj/project.pbxproj'), '\t\t\t\tINFOPLIST_FILE = App/Info.plist;\n\t\t\t\tINFOPLIST_FILE = "Widgets/Info.plist";\n')
  await writeFile(join(root, 'ios/App/Info.plist'), app)
  await writeFile(join(root, 'ios/Widgets/Info.plist'), widgetPlist)
  return root
}

const config = (scheme?: string) => appConfigSchema.parse({ name: 'App', ios: { project: 'ios/App.xcodeproj' }, ...(scheme === undefined ? {} : { scheme }) })

test('adds the URL type once, skips extensions, and removes it without a scheme', async () => {
  const root = await fixture(appPlist)
  expect(await prepareURLScheme(root, config('myapp'))).toEqual(['NITRO_URL_SCHEME = myapp'])
  const once = await readFile(join(root, 'ios/App/Info.plist'), 'utf8')
  expect(once.split('<key>CFBundleURLTypes</key>').length).toBe(2)
  expect(once).toContain('<string>$(NITRO_URL_SCHEME)</string>')
  expect(once.endsWith('\t</array>\n</dict>\n</plist>\n')).toBe(true)
  await prepareURLScheme(root, config('myapp'))
  expect(await readFile(join(root, 'ios/App/Info.plist'), 'utf8')).toBe(once)
  expect(await readFile(join(root, 'ios/Widgets/Info.plist'), 'utf8')).toBe(widgetPlist)
  expect(await prepareURLScheme(root, config(undefined))).toEqual([])
  expect(await readFile(join(root, 'ios/App/Info.plist'), 'utf8')).toBe(appPlist)
})

test('leaves an existing CFBundleURLTypes alone and warns', async () => {
  const existing = appPlist.replace('</dict>\n</plist>', '\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>legacy</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n</dict>\n</plist>')
  const root = await fixture(existing)
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  await prepareURLScheme(root, config('myapp'))
  expect(await readFile(join(root, 'ios/App/Info.plist'), 'utf8')).toBe(existing)
  expect(warn).toHaveBeenCalledTimes(1)
  warn.mockRestore()
})

test('scheme validation', () => {
  expect(() => config('MyApp')).toThrow()
  expect(config('my-app.x').scheme).toBe('my-app.x')
})
