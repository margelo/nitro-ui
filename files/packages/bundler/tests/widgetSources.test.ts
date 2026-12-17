import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { widgetSources, widgetSourcePattern } from '../src/widgetSources'
import { reactCompiler } from '../src/reactCompiler'
import { refreshPlugin } from '../src/refreshPlugin'
import { bundle } from '../src/bundle'

const widgetSource = [
  "import { Text } from 'nitro-ui-widgets'",
  'export function Card(props: { title: string }) {',
  '  return <Text>{props.title}</Text>',
  '}',
  'export default { render: () => <Card title="x" /> }',
  '',
].join('\n')

const context = {
  error(error: unknown) { throw new Error(typeof error === 'string' ? error : JSON.stringify(error)) },
  warn() {},
}

async function run(plugin: any, code: string, id: string): Promise<string> {
  const transform = plugin.transform
  const handler = typeof transform === 'function' ? transform : transform.handler
  const result = await handler.call(context, code, id)
  if (result == null) return code
  return typeof result === 'string' ? result : result.code
}

test('pattern matches widget and activity files only', () => {
  expect(widgetSourcePattern.test('/a/Week.widget.tsx')).toBe(true)
  expect(widgetSourcePattern.test('/a/Timer.activity.tsx')).toBe(true)
  expect(widgetSourcePattern.test('/a/App.tsx')).toBe(false)
})

test('widgetSources adds the pragma on the first line without shifting lines', async () => {
  const out = await run(widgetSources(), widgetSource, '/app/widgets/Card.widget.tsx')
  expect(out.startsWith('/** @jsxImportSource nitro-ui-widgets */ ')).toBe(true)
  expect(out.split('\n').length).toBe(widgetSource.split('\n').length)
  const already = '/** @jsxImportSource nitro-ui-widgets */\n' + widgetSource
  expect(await run(widgetSources(), already, '/app/widgets/Card.widget.tsx')).toBe(already)
})

test('React Compiler build path: widgets runtime, no compiler cache', async () => {
  const id = '/app/widgets/Card.widget.tsx'
  const pre = await run(widgetSources(), widgetSource, id)
  const out = await run(reactCompiler({ development: false }), pre, id)
  console.log('[build widget]', out.split('\n').filter((l) => l.includes('import')).join(' | '))
  expect(out).toContain('nitro-ui-widgets/jsx-runtime')
  expect(out).not.toContain('react/jsx-runtime')
  expect(out).not.toContain('react/compiler-runtime')
})

test('control: the same source as App.tsx gets the React Compiler', async () => {
  const out = await run(reactCompiler({ development: false }), widgetSource, '/app/src/App.tsx')
  console.log('[build app]', out.split('\n').filter((l) => l.includes('import')).join(' | '))
  expect(out).toContain('react/compiler-runtime')
})

test('dev server path (compiler + refresh): widgets dev runtime, no compiler cache', async () => {
  const id = '/app/widgets/Card.widget.tsx'
  const pre = await run(widgetSources(), widgetSource, id)
  const out = await run(reactCompiler({ development: true, refresh: true }), pre, id)
  console.log('[dev widget]', out.split('\n').filter((l) => l.includes('import')).join(' | '))
  expect(out).toContain('nitro-ui-widgets/jsx-dev-runtime')
  expect(out).not.toContain('react/jsx-dev-runtime')
  expect(out).not.toContain('react/compiler-runtime')
})

test('dev server path without the compiler (refreshPlugin): widgets dev runtime', async () => {
  const id = '/app/widgets/Card.widget.tsx'
  const pre = await run(widgetSources(), widgetSource, id)
  const out = await run(refreshPlugin, pre, id)
  console.log('[refresh widget]', out.split('\n').filter((l) => l.includes('import')).join(' | '))
  expect(out).toContain('nitro-ui-widgets/jsx-dev-runtime')
  expect(out).not.toContain('react/jsx-dev-runtime')
})

let dir: string
beforeAll(async () => {
  dir = await mkdtemp(join(import.meta.dir, 'widget-sources-'))
  await mkdir(join(dir, 'widgets'))
  await writeFile(join(dir, 'widgets/Probe.widget.tsx'), [
    'function Box(props: { label: string }) { return null as never }',
    'export default function probe() { return <Box label="WIDGET_PROBE_MARKER" /> }',
    '',
  ].join('\n'))
  await writeFile(join(dir, 'index.ts'), "import probe from './widgets/Probe.widget'\n;(globalThis as any).probe = probe\n")
})
afterAll(async () => { await rm(dir, { recursive: true, force: true }) })

test('full app bundle of a widget import uses the widgets runtime, not React', async () => {
  const output = await bundle(join(dir, 'index.ts'), undefined, { mode: 'development', platform: 'ios' })
  const code = output.output[0]?.code ?? ''
  const regions = code.split('\n').filter((l) => l.startsWith('//#region'))
  console.log('[bundle regions]', regions.join(' | '))
  await writeFile(join(process.env.EVIDENCE_DIR ?? '/tmp', 'widget-bundle.js'), code)
  expect(code).toContain('WIDGET_PROBE_MARKER')
  expect(regions.some((l) => l.includes('nitro-ui-widgets/src/jsx-runtime'))).toBe(true)
  expect(code).not.toContain('react.transitional.element')
  expect(regions.some((l) => l.includes('react'))).toBe(false)
}, 60000)
