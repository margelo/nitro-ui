import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { bundle, type BundleOptions } from '../../../packages/bundler/src/bundle'

const evidence = process.env.EVIDENCE_DIR ?? tmpdir()
const widgetsRuntime = /nitro-ui-widgets[\\/]src[\\/]jsx-runtime\.ts$/
const reactJsx = /react-jsx-(?:dev-)?runtime\.(?:development|production)\.js$/
const compilerRuntime = /compiler-runtime/

async function modulesFor(name: string, entry: string, options: BundleOptions = {}) {
  const assetCatalog = await mkdtemp(join(tmpdir(), 'nitro-probe-'))
  try {
    const result = await bundle(resolve(import.meta.dir, entry), undefined, { assetCatalog, ...options })
    const modules: string[] = []
    let code = ''
    for (const output of result.output) {
      if (output.type !== 'chunk') continue
      modules.push(...Object.keys(output.modules))
      code += output.code
    }
    await writeFile(join(evidence, `${name}.modules.txt`), modules.join('\n'))
    await writeFile(join(evidence, `${name}.js`), code)
    const summary = {
      widgetsRuntime: modules.some((id) => widgetsRuntime.test(id)),
      reactJsx: modules.some((id) => reactJsx.test(id)),
      compiler: modules.some((id) => compilerRuntime.test(id)),
    }
    console.log(name, JSON.stringify(summary))
    return summary
  } finally {
    await rm(assetCatalog, { recursive: true, force: true })
  }
}

test('control: plain .tsx uses React JSX runtime and React Compiler', async () => {
  const s = await modulesFor('control', 'entryControl.ts')
  expect(s.reactJsx).toBe(true)
  expect(s.compiler).toBe(true)
  expect(s.widgetsRuntime).toBe(false)
})

test('app target: .widget.tsx without pragma uses widgets runtime and no React Compiler', async () => {
  const s = await modulesFor('widget-app-dev', 'entryWidget.ts')
  expect(s.widgetsRuntime).toBe(true)
  expect(s.reactJsx).toBe(false)
  expect(s.compiler).toBe(false)
})

test('app target: .activity.tsx without pragma uses widgets runtime and no React Compiler', async () => {
  const s = await modulesFor('activity-app-dev', 'entryActivity.ts')
  expect(s.widgetsRuntime).toBe(true)
  expect(s.reactJsx).toBe(false)
  expect(s.compiler).toBe(false)
})

test('app target, reactCompiler false: .widget.tsx still uses widgets runtime', async () => {
  const s = await modulesFor('widget-app-nocompiler', 'entryWidget.ts', { reactCompiler: false })
  expect(s.widgetsRuntime).toBe(true)
  expect(s.reactJsx).toBe(false)
})

test('app target, production: .widget.tsx uses widgets runtime and no React Compiler', async () => {
  const s = await modulesFor('widget-app-prod', 'entryWidget.ts', { mode: 'production' })
  expect(s.widgetsRuntime).toBe(true)
  expect(s.reactJsx).toBe(false)
  expect(s.compiler).toBe(false)
})
