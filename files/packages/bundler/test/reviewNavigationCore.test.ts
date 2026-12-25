import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { splitStaticFramework } from '../src/staticFramework'

const fixtureDir = resolve(import.meta.dir, 'fixtures/staticFramework')

async function writeTree(root: string, files: Record<string, string>) {
  for (const [file, contents] of Object.entries(files)) {
    const path = join(root, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, contents)
  }
}

const pkg = (name: string) => JSON.stringify({ name, exports: './index.js' })
const core = 'export const NavigationContext = { tag: Math.random() }'

function nestedTree(): Record<string, string> {
  return {
    'node_modules/nitro-ui-navigation/package.json': pkg('nitro-ui-navigation'),
    'node_modules/nitro-ui-navigation/index.js': "export { NavigationContext as ContainerContext } from '@react-navigation/core'",
    'node_modules/nitro-ui-navigation/node_modules/@react-navigation/core/package.json': pkg('@react-navigation/core'),
    'node_modules/nitro-ui-navigation/node_modules/@react-navigation/core/index.js': core,
    'node_modules/lib-x/package.json': pkg('lib-x'),
    'node_modules/lib-x/index.js': "import { NavigationContext } from '@react-navigation/core'\nexport const libCtx = NavigationContext",
    'node_modules/lib-x/node_modules/@react-navigation/core/package.json': pkg('@react-navigation/core'),
    'node_modules/lib-x/node_modules/@react-navigation/core/index.js': core,
    'app.js': "import { libCtx } from 'lib-x'\nimport { ContainerContext } from 'nitro-ui-navigation'\nexport function run() { return { hasLib: libCtx !== undefined, hasContainer: ContainerContext !== undefined } }",
  }
}

function hoistedTree(): Record<string, string> {
  return {
    'node_modules/nitro-ui-navigation/package.json': pkg('nitro-ui-navigation'),
    'node_modules/nitro-ui-navigation/index.js': "export { NavigationContext as ContainerContext } from '@react-navigation/core'",
    'node_modules/@react-navigation/core/package.json': pkg('@react-navigation/core'),
    'node_modules/@react-navigation/core/index.js': core,
    'node_modules/lib-x/package.json': pkg('lib-x'),
    'node_modules/lib-x/index.js': "import { NavigationContext } from '@react-navigation/core'\nexport const libCtx = NavigationContext",
    'app.js': "import { libCtx } from 'lib-x'\nimport { ContainerContext } from 'nitro-ui-navigation'\nexport function run() { return { shared: libCtx === ContainerContext } }",
  }
}

async function attempt(label: string, base: string, tree: Record<string, string>) {
  const root = await mkdtemp(base)
  try {
    await writeTree(root, tree)
    const entry = join(root, 'app.js')
    let coreResolvable = true
    try { Bun.resolveSync('@react-navigation/core', root) } catch { coreResolvable = false }
    try {
      const result = await splitStaticFramework(entry, { mode: 'production', platform: 'ios' }, false, true)
      const out = runInNewContext(`${result.framework}\n${result.app}\nJSON.stringify(NitroExample.run())`)
      console.log(`OBS ${label}: coreResolvableFromEntry=${coreResolvable} specifiers=${JSON.stringify(result.frameworkSpecifiers)} BUILD_OK output=${out}`)
    } catch (error) {
      console.log(`OBS ${label}: coreResolvableFromEntry=${coreResolvable} BUILD_FAILED ${String((error as Error).message).split('\n')[0]}`)
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('review: transitive nested @react-navigation/core in app code', async () => {
  await attempt('A-nested-tmp', join(tmpdir(), 'nav-nested-'), nestedTree())
  await attempt('A2-nested-fixture', join(fixtureDir, '.nav-nested-'), nestedTree())
  await attempt('B-hoisted-tmp-control', join(tmpdir(), 'nav-hoisted-'), hoistedTree())
  expect(true).toBe(true)
}, 60000)
