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

async function buildAndRun(label: string, tree: Record<string, string>): Promise<{ error?: string; output?: unknown; specifiers?: string[] }> {
  const root = await mkdtemp(join(tmpdir(), `review3-${label}-`))
  try {
    await writeTree(root, tree)
    const entry = join(root, 'app.js')
    let result
    try {
      result = await splitStaticFramework(entry, { mode: 'production', platform: 'ios' }, false, true)
    } catch (error) {
      const message = String((error as Error).message).replace(/\s+/g, ' ').slice(0, 300)
      console.log(`OBS ${label}: BUILD_FAILED ${message}`)
      return { error: message }
    }
    const json = runInNewContext(`${result.framework}\n${result.app}\nJSON.stringify(NitroExample.run())`) as string
    console.log(`OBS ${label}: specifiers=${JSON.stringify(result.frameworkSpecifiers)} BUILD_OK output=${json}`)
    return { output: JSON.parse(json), specifiers: result.frameworkSpecifiers }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('A: OTA build succeeds when only a dependency imports a nested @react-navigation/core', async () => {
  const r = await buildAndRun('A-nested-core', nestedCore())
  expect(r.error).toBeUndefined()
  expect(r.output).toEqual({ hasLib: true, hasContainer: true })
}, 120000)

test('R: OTA build succeeds when only a dependency imports a nested @react-navigation/routers', async () => {
  const r = await buildAndRun('R-nested-routers', nestedRouters())
  expect(r.error).toBeUndefined()
  expect(r.output).toEqual({ type: 'stack', nav: 1 })
}, 120000)

test('B control: hoisted core imported directly builds and runs', async () => {
  const r = await buildAndRun('B-hoisted-direct-control', hoistedDirect())
  expect(r.error).toBeUndefined()
  expect(typeof (r.output as { shared: boolean }).shared).toBe('boolean')
}, 120000)
