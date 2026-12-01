import { describe, expect, test } from 'bun:test'
import { createContext, runInContext } from 'node:vm'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build, type RolldownLog } from 'rolldown'
import { inlinePlatform } from '../src/inlinePlatform'
import { webAssets, type WebAssetFile } from '../src/web/assets'
import { webGuard } from '../src/web/guard'
import { inlineHostComponents } from '../src/web/inlineHostComponents'
import { webPage } from '../src/web/html'
import { scopedScript } from '../src/web/scopedScript'
import { bundleWeb } from '../src/web/release'

const fixtures = resolve(import.meta.dir, 'fixtures/web')

describe('Platform in web bundles', () => {
  test('keeps only the web value and inlines Platform.OS', async () => {
    const result = await build({ input: join(fixtures, 'select.ts'), plugins: [inlinePlatform('web')], external: ['react-nitro-core'], write: false })
    const code = result.output[0].code
    expect(code).toContain('web-value')
    expect(code).not.toContain('ios-value')
    expect(code).not.toContain('android-value')
    expect(code).toContain('"web"')
  })

  test('fails the build when Platform.select has no web value', async () => {
    await expect(build({ input: join(fixtures, 'missing.ts'), plugins: [inlinePlatform('web')], external: ['react-nitro-core'], write: false }))
      .rejects.toThrow('Platform.select needs a web value in a web build.')
  })
})

describe('web guard', () => {
  test('stubs the Nitro runtime for third-party modules and warns', async () => {
    const warnings: RolldownLog[] = []
    const result = await build({
      input: join(fixtures, 'nitroModule.ts'),
      plugins: [webGuard()],
      write: false,
      onLog(level, log) {
        if (level === 'warn') warnings.push(log)
      },
    })
    expect(result.output[0].code).toContain('is a native Nitro module and is not available on the web')
    expect(warnings.some((warning) => warning.message.includes('imports the native Nitro runtime'))).toBe(true)
  })
})

describe('app Nitro modules', () => {
  test('bundle against the stub so they fail only when used', async () => {
    const warnings: RolldownLog[] = []
    const result = await build({
      input: join(fixtures, 'appModule.ts'),
      plugins: [webGuard()],
      write: false,
      onLog(level, log) {
        if (level === 'warn') warnings.push(log)
      },
    })
    expect(result.output[0].code).toContain('getHybridClass')
    expect(warnings.some((warning) => warning.message.includes('Greeter.cjs imports the native Nitro runtime'))).toBe(true)
  })
})

describe('web assets', () => {
  test('turns images and fonts into URL-backed modules', async () => {
    const files = new Map<string, WebAssetFile>()
    const result = await build({
      input: join(fixtures, 'assets.ts'),
      plugins: [webAssets({ files: files, emit: true })],
      external: ['react-nitro-renderer/hybrids', 'react-nitro-renderer/web'],
      write: false,
    })
    const code = result.output.find((output) => output.type === 'chunk')
    const fileNames = [...files.keys()]
    expect(fileNames.some((name) => /^assets\/[0-9a-f]{16}\.svg$/.test(name))).toBe(true)
    expect(fileNames.some((name) => /^assets\/[0-9a-f]{16}@[123]x\.png$/.test(name))).toBe(true)
    expect(fileNames.some((name) => /^assets\/[0-9a-f]{16}\.ttf$/.test(name))).toBe(true)
    expect(code?.type === 'chunk' ? code.code : '').toContain('new ImageLoader(')
    expect(code?.type === 'chunk' ? code.code : '').toContain('Fonts.registerFontURL(')
    const emitted = result.output.filter((output) => output.type === 'asset').map((output) => output.fileName)
    expect(emitted.sort()).toEqual(fileNames.sort())
    for (const file of files.values()) expect(file.contentType).toMatch(/^(image|font)\//)
  })
})

describe('host component inlining', () => {
  test('compiles plain views and text into host elements with build-time CSS', async () => {
    const result = await build({
      input: join(fixtures, 'inline.tsx'),
      plugins: [inlineHostComponents()],
      external: [/^react/],
      transform: { jsx: { runtime: 'automatic' } },
      write: false,
    })
    const code = result.output[0].code
    expect(code).toContain('"padding": "8px 8px 8px 8px"')
    expect(code).toContain('"backgroundColor": "#ffffff"')
    expect(code).toContain('"margin": "2px 0px 0px 0px"')
    expect(code).toContain('"fontSize": 13')
    expect(code).toContain('inlineMergeCss(')
    expect(code).toContain('className: "rn rn-text"')
    expect(code).toContain('"--rn-text-max-height": "2lh"')
    expect(code).toContain('"--rn-max-height": "60px"')
    expect(code).toContain('"--rn-ellipsize": "clip"')
    expect(code.match(/jsx\(View/g)?.length).toBe(1)
  })
})

describe('web page', () => {
  test('escapes the title and loads scripts in order', () => {
    const page = webPage({ title: 'A <b>"test"</b>', scripts: ['/client.js', '/app.js'], preloads: ['./chunk.js'] })
    expect(page).toContain('<title>A &lt;b&gt;&quot;test&quot;&lt;/b&gt;</title>')
    expect(page.indexOf('/client.js')).toBeLessThan(page.indexOf('/app.js'))
    expect(page).toContain('<link rel="modulepreload" href="./chunk.js">')
    expect(page).toContain('viewport-fit=cover')
  })
})

describe('release web build', () => {
  test('builds a minified app with an index page and no native modules', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'react-nitro-web-'))
    const output = join(directory, 'dist')
    try {
      const result = await bundleWeb(join(fixtures, 'app.tsx'), output, { title: 'Fixture' })
      const html = await readFile(join(output, 'index.html'), 'utf8')
      expect(html).toContain(`<script type="module" src="./${result.entry}"></script>`)
      const code = await readFile(join(output, result.entry), 'utf8')
      expect(code).toContain('Web')
      expect(code).not.toContain('nitroLayout')
      expect(code).not.toContain('NitroModulesProxy')
      expect(code).not.toContain('HermesInternal')
      expect(Math.max(...code.split('\n').map((line) => line.length))).toBeGreaterThan(50_000)
      const again = await bundleWeb(join(fixtures, 'app.tsx'), output, { title: 'Fixture' })
      expect(existsSync(join(output, again.entry))).toBe(true)
      expect((await readdir(output)).filter((name) => name.endsWith('.js')).length).toBe(1)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }, 60_000)

  test('refuses to replace a directory it did not create', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'react-nitro-web-'))
    try {
      await writeFile(join(directory, 'important.txt'), 'keep me')
      await expect(bundleWeb(join(fixtures, 'app.tsx'), directory, { title: 'Fixture' })).rejects.toThrow('not empty')
      expect(await readFile(join(directory, 'important.txt'), 'utf8')).toBe('keep me')
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})

describe('web dev scripts', () => {
  test('keep top-level names out of the global object, so browser globals survive', () => {
    const context = createContext({ Text: 'browser Text' })
    runInContext(scopedScript('function Text() {}\nvar Image = 1\nglobalThis.installed = Text.name + Image'), context)
    expect(context).toEqual({ Text: 'browser Text', installed: 'Text1' })
  })

  test('add no lines before the code, so source maps still line up', () => {
    expect(scopedScript('first\nsecond').split('\n').slice(0, 2)).toEqual(['(function () {first', 'second'])
  })
})
