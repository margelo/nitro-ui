import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundle, type BundleOptions } from '../src/bundle'
import { splitStaticFramework } from '../src/staticFramework'

const root = resolve(import.meta.dir, 'fixtures/androidResources')
const entry = resolve(root, 'app.ts')
type Emit = { files: string[]; order?: 'pre' | 'post'; hook?: 'buildStart' | 'generateBundle' }

async function temp() { return mkdtemp(join(tmpdir(), 'nitro-res-')) }
function files(dir: string) { return Array.from(new Bun.Glob('**/*').scanSync({ cwd: dir, dot: true })).sort() }
function options(emit: Emit, extra: BundleOptions): BundleOptions {
  return { reactCompiler: false, ...extra, appPlugins: { root: root, entries: [['./emitter.ts', emit]] } }
}
function names(result: { output: { fileName: string }[] }) { return result.output.map(o => o.fileName) }

test('android: writes resources, removes stale files, drops them from output; next build clears them', async () => {
  const dir = await temp()
  try {
    await mkdir(join(dir, 'drawable-anydpi'), { recursive: true })
    await writeFile(join(dir, 'drawable-anydpi/stale.xml'), 'old')
    const emitted = ['android/res/drawable-anydpi/spinner.xml', 'android/res/font/my_font.ttf', 'android/res/drawable-xxhdpi/frame.9.png']
    const result = await bundle(entry, undefined, options({ files: emitted }, { platform: 'android', androidAssetsDirectory: dir }))
    console.log('android output:', names(result).join(','), '| assets dir:', files(dir).join(','))
    expect(names(result).filter(n => n.startsWith('android/'))).toEqual([])
    expect(files(dir)).toEqual(['drawable-anydpi/spinner.xml', 'drawable-xxhdpi/frame.9.png', 'font/my_font.ttf'].sort())
    expect(await readFile(join(dir, 'drawable-anydpi/spinner.xml'), 'utf8')).toBe('<!-- android/res/drawable-anydpi/spinner.xml -->')
    expect([...await readFile(join(dir, 'drawable-xxhdpi/frame.9.png'))]).toEqual([0x89, 0x50, 0x4e, 0x47])
    await bundle(entry, undefined, options({ files: [] }, { platform: 'android', androidAssetsDirectory: dir }))
    console.log('assets dir after rebuild without emits:', JSON.stringify(files(dir)))
    expect(files(dir)).toEqual([])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

for (const variant of [{ order: 'post' as const }, { order: 'pre' as const }, { hook: 'buildStart' as const }]) {
  test(`android: resource emitted from ${JSON.stringify(variant)} is written`, async () => {
    const dir = await temp()
    try {
      const result = await bundle(entry, undefined, options({ files: ['android/res/drawable-anydpi/late.xml'], ...variant }, { platform: 'android', androidAssetsDirectory: dir }))
      console.log(JSON.stringify(variant), 'output:', names(result).join(','), '| assets dir:', files(dir).join(','))
      expect(names(result).filter(n => n.startsWith('android/'))).toEqual([])
      expect(files(dir)).toEqual(['drawable-anydpi/late.xml'])
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
}

test('android with write:true: nothing is written next to main.js', async () => {
  const out = await temp()
  const dir = await temp()
  try {
    await bundle(entry, join(out, 'main.js'), options({ files: ['android/res/drawable-anydpi/spinner.xml'] }, { platform: 'android', androidAssetsDirectory: dir }))
    console.log('next to main.js:', files(out).join(','), '| assets dir:', files(dir).join(','))
    expect(files(out)).toEqual(['main.js'])
    expect(files(dir)).toEqual(['drawable-anydpi/spinner.xml'])
  } finally { await rm(out, { recursive: true, force: true }); await rm(dir, { recursive: true, force: true }) }
})

test('ios with asset catalog: resources dropped', async () => {
  const catalog = await temp()
  try {
    const result = await bundle(entry, undefined, options({ files: ['android/res/drawable-anydpi/spinner.xml'] }, { platform: 'ios', assetCatalog: catalog }))
    console.log('ios output:', names(result).join(','), '| catalog:', files(catalog).join(','))
    expect(names(result).filter(n => n.startsWith('android/'))).toEqual([])
    expect(files(catalog)).toEqual(['Contents.json'])
  } finally { await rm(catalog, { recursive: true, force: true }) }
})

test('no platform, write:true: only main.js written', async () => {
  const out = await temp()
  try {
    await bundle(entry, join(out, 'main.js'), options({ files: ['android/res/drawable-anydpi/spinner.xml'] }, {}))
    console.log('no-platform out dir:', files(out).join(','))
    expect(files(out)).toEqual(['main.js'])
  } finally { await rm(out, { recursive: true, force: true }) }
})

test('android static framework split writes resources', async () => {
  const dir = await temp()
  try {
    const split = await splitStaticFramework(entry, options({ files: ['android/res/drawable-anydpi/spinner.xml'] }, { platform: 'android', androidAssetsDirectory: dir }))
    console.log('static framework assets dir:', files(dir).join(','))
    expect(split.app).toContain('android-resources-app')
    expect(files(dir)).toEqual(['drawable-anydpi/spinner.xml'])
  } finally { await rm(dir, { recursive: true, force: true }) }
})

test('valid qualifiers and same name in different folders are accepted', async () => {
  const dir = await temp()
  try {
    const emitted = ['android/res/drawable-en-rUS/a.xml', 'android/res/drawable-b+sr+Latn/a.xml', 'android/res/drawable-night-v31/a.xml', 'android/res/drawable-hdpi/a.png', 'android/res/font/a.ttf']
    await bundle(entry, undefined, options({ files: emitted }, { platform: 'android', androidAssetsDirectory: dir }))
    console.log('valid qualifiers dir:', files(dir).join(','))
    expect(files(dir)).toEqual(emitted.map(f => f.slice('android/res/'.length)).sort())
  } finally { await rm(dir, { recursive: true, force: true }) }
})

const rejected: [string, string[], string][] = [
  ['drawable without qualifier', ['android/res/drawable/x.xml'], 'drawable-anydpi or drawable-nodpi'],
  ['values folder', ['android/res/values/x.xml'], 'android/res/values/x.xml'],
  ['uppercase name', ['android/res/drawable-anydpi/Spinner.xml'], 'android/res/drawable-anydpi/Spinner.xml'],
  ['subfolder', ['android/res/drawable-anydpi/sub/a.xml'], 'android/res/drawable-anydpi/sub/a.xml'],
  ['png font', ['android/res/font/x.png'], 'android/res/font/x.png'],
  ['9.png font', ['android/res/font/x.9.png'], 'android/res/font/x.9.png'],
  ['double extension', ['android/res/drawable-anydpi/a.xml.xml'], 'android/res/drawable-anydpi/a.xml.xml'],
  ['java keyword', ['android/res/drawable-anydpi/switch.xml'], 'switch is a Java keyword'],
  ['nitro_ prefix', ['android/res/drawable-anydpi/nitro_x.xml'], 'start with nitro_'],
  ['duplicate extensions', ['android/res/drawable-anydpi/a.xml', 'android/res/drawable-anydpi/a.png'], "Can't add both android/res/drawable-anydpi/a.xml and android/res/drawable-anydpi/a.png"],
  ['duplicate folder case', ['android/res/drawable-anydpi/a.xml', 'android/res/drawable-ANYDPI/a.xml'], "Can't add both"],
]
for (const [label, emitted, message] of rejected) {
  test(`android rejects ${label}`, async () => {
    const dir = await temp()
    try {
      let error: unknown
      try { await bundle(entry, undefined, options({ files: emitted }, { platform: 'android', androidAssetsDirectory: dir })) } catch (e) { error = e }
      const text = error instanceof Error ? error.message : String(error)
      console.log(`[${label}] ->`, text.split('\n').find(l => l.includes("Can't")) ?? text.slice(0, 200))
      expect(error).toBeDefined()
      expect(text).toContain(message)
    } finally { await rm(dir, { recursive: true, force: true }) }
  })
}

test('ios build also rejects an invalid android/res path', async () => {
  let error: unknown
  try { await bundle(entry, undefined, options({ files: ['android/res/values/x.xml'] }, { platform: 'ios' })) } catch (e) { error = e }
  console.log('ios invalid path ->', error instanceof Error ? error.message.slice(0, 200) : 'no error')
  expect(error).toBeDefined()
})
