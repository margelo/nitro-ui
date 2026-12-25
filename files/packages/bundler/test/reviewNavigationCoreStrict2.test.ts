import { expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { splitStaticFramework } from '../src/staticFramework'

async function writeTree(root: string, files: Record<string, string>) {
  for (const [file, contents] of Object.entries(files)) {
    const path = join(root, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, contents)
  }
}

const pkg = (name: string) => JSON.stringify({ name, exports: './index.js' })
const core = 'export const NavigationContext = { tag: 1 }'
const routers = 'export function StackRouter() { return { type: "stack" } }'

function nestedCore(): Record<string, string> {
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

function nestedRouters(): Record<string, string> {
  return {
    'node_modules/nitro-ui-navigation/package.json': pkg('nitro-ui-navigation'),
    'node_modules/nitro-ui-navigation/index.js': 'export const Nav = 1',
    'node_modules/lib-r/package.json': pkg('lib-r'),
    'node_modules/lib-r/index.js': "import { StackRouter } from '@react-navigation/routers'\nexport const router = StackRouter()",
    'node_modules/lib-r/node_modules/@react-navigation/routers/package.json': pkg('@react-navigation/routers'),
    'node_modules/lib-r/node_modules/@react-navigation/routers/index.js': routers,
    'app.js': "import { router } from 'lib-r'\nimport { Nav } from 'nitro-ui-navigation'\nexport function run() { return { type: router.type, nav: Nav } }",
  }
}

function hoistedDirect(): Record<string, string> {
  return {
    'node_modules/nitro-ui-navigation/package.json': pkg('nitro-ui-navigation'),
    'node_modules/nitro-ui-navigation/index.js': "export { NavigationContext as ContainerContext } from '@react-navigation/core'",
    'node_modules/@react-navigation/core/package.json': pkg('@react-navigation/core'),
    'node_modules/@react-navigation/core/index.js': core,
    'app.js': "import { NavigationContext } from '@react-navigation/core'\nimport { ContainerContext } from 'nitro-ui-navigation'\nexport function run() { return { shared: NavigationContext === ContainerContext } }",
  }
}

interface Outcome { built: boolean; error: string; output: unknown }

async function observe(label: string, tree: Record<string, string>): Promise<Outcome> {
  const root = await mkdtemp(join(tmpdir(), `reviewstrict2-${label}-`))
  try {
    await writeTree(root, tree)
    const entry = join(root, 'app.js')
    let result
    try {
      result = await splitStaticFramework(entry, { mode: 'production', platform: 'ios' }, false, true)
    } catch (error) {
      const message = String((error as Error)?.message ?? error).replace(/\s+/g, ' ').slice(0, 220)
      console.log(`OBS ${label}: BUILD_FAILED ${message}`)
      return { built: false, error: message, output: undefined }
    }
    const json = runInNewContext(`${result.framework}\n${result.app}\nJSON.stringify(NitroExample.run())`) as string
    console.log(`OBS ${label}: specifiers=${JSON.stringify(result.frameworkSpecifiers)} BUILD_OK output=${json}`)
    return { built: true, error: '', output: JSON.parse(json) }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('A: app with a dependency that nests its own @react-navigation/core builds and runs', async () => {
  const outcome = await observe('A-nested-core', nestedCore())
  expect(outcome.error).toBe('')
  expect(outcome.built).toBe(true)
  expect(outcome.output).toEqual({ hasLib: true, hasContainer: true })
}, 120000)

test('R: app with a dependency that nests its own @react-navigation/routers builds and runs', async () => {
  const outcome = await observe('R-nested-routers', nestedRouters())
  expect(outcome.error).toBe('')
  expect(outcome.built).toBe(true)
  expect(outcome.output).toEqual({ type: 'stack', nav: 1 })
}, 120000)

test('B control: hoisted core imported directly builds', async () => {
  const outcome = await observe('B-hoisted-direct-control', hoistedDirect())
  expect(outcome.error).toBe('')
  expect(outcome.built).toBe(true)
  expect(typeof (outcome.output as { shared: unknown }).shared).toBe('boolean')
}, 120000)
