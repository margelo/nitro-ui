import { afterEach, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readWidgetDeclarations, widgetsSwiftSource } from '../src/widgets'

const roots: string[] = []
afterEach(async () => {
  for (const r of roots.splice(0)) await rm(r, { recursive: true, force: true })
})

async function read(source: string) {
  const root = await mkdtemp(join(tmpdir(), 'pr-widgets-'))
  roots.push(root)
  const file = join(root, 'W.widget.tsx')
  await Bun.write(file, source)
  return await readWidgetDeclarations([file])
}

const full = `
export default defineWidget({
  kind: 'team', displayName: 'Team', description: 'Scores', families: ['small'],
  backgroundGradient: { colors: ['#FF0000', '#0000FF'], stops: [0, 1], kind: 'radial', direction: 'diagonal' },
  contentMarginsDisabled: true,
  containerBackgroundRemovable: false,
  push: true,
  parameters: [
    { name: 'days', type: 'enumArray', title: 'Days', options: [{ value: 'mon', title: 'Mon' }, { value: 'tue', title: 'Tue' }], default: ['tue'] },
    { name: 'when', type: 'date', title: 'When' },
    { name: 'link', type: 'url', title: 'Link' },
    { name: 'place', type: 'location', title: 'Place' },
    { name: 'mode', type: 'enum', title: 'Mode', options: [{ value: 'a', title: 'A' }, { value: 'b', title: 'B' }], default: 'a' },
  ],
  recommendations: [
    { description: 'Tuesdays', configuration: { days: ['tue', 'mon'], mode: 'b', link: 'https://example.com', when: '2026-01-02T03:04:05Z' } },
  ],
})
`

test('extended declaration generates the expected Swift', async () => {
  const source = widgetsSwiftSource(await read(full))
  await Bun.write(join(process.env.EVIDENCE_DIR ?? '/tmp', 'generated-full.swift'), source)
  expect(source).toContain('@Parameter(title: "Days", default: [.option1])\n  public var days: [TeamWidgetDaysOption]')
  expect(source).toContain('backgroundGradient: NitroWidgetBackgroundGradient(colors: ["#FF0000", "#0000FF"], stops: [0, 1], kind: "radial", direction: "diagonal")')
  expect(source).toContain('containerBackgroundRemovable: false')
  expect(source).toContain(')\n    .contentMarginsDisabled()\n    .nitroWidgetPushHandler()')
  expect(source).toContain('import CoreLocation\n')
  expect(source).toContain('public var when: Date?')
  expect(source).toContain('public var link: URL?')
  expect(source).toContain('public var place: CLPlacemark?')
  expect(source).toContain('public static var nitroRecommendations: [AppIntentRecommendation<Self>]')
  expect(source).toContain('intent.days = [.option1, .option0]')
  expect(source).toContain('intent.mode = .option1')
  expect(source).toContain('intent.link = URL(string: "https://example.com")')
  expect(source).toContain('intent.when = ISO8601DateFormatter().date(from: "2026-01-02T03:04:05Z")')
})

test.each([
  ['enumArray default outside options', "{ name: 'd', type: 'enumArray', title: 'D', options: [{ value: 'a', title: 'A' }], default: ['z'] }", 'default must be an array of option values'],
  ['enum default as array', "{ name: 'd', type: 'enum', title: 'D', options: [{ value: 'a', title: 'A' }], default: ['a'] }", 'default must be one of the option values'],
  ['options on a date', "{ name: 'd', type: 'date', title: 'D', options: [{ value: 'a', title: 'A' }] }", 'only enum and enumArray'],
  ['default on a location', "{ name: 'd', type: 'location', title: 'D', default: 'x' }", 'defaults are not supported for location'],
  ['number default on a url', "{ name: 'd', type: 'url', title: 'D', default: 3 }", 'default must be a string for url'],
])('%s is rejected', async (_, param, message) => {
  const src = `export default defineWidget({ kind: 'k', displayName: 'K', description: 'K', families: ['small'], parameters: [${param}] })`
  await expect(read(src)).rejects.toThrow(message)
})

test('PROBE: a recommendation naming an undeclared parameter is rejected', async () => {
  const src = `export default defineWidget({ kind: 'k', displayName: 'K', description: 'K', families: ['small'],
    parameters: [{ name: 'mode', type: 'enum', title: 'Mode', options: [{ value: 'a', title: 'A' }] }],
    recommendations: [{ description: 'R', configuration: { modee: 'a' } }] })`
  const result = await read(src).then((d) => widgetsSwiftSource(d), (e: unknown) => e)
  if (typeof result === 'string') {
    const m = result.match(/let intent = KWidgetIntent\(\)\n([^]*?)return AppIntentRecommendation/)
    console.log('PROBE undeclared key accepted; recommendation body:', JSON.stringify(m?.[1]))
  }
  expect(result).toBeInstanceOf(Error)
})

test('PROBE: a recommendation with an enum value outside the options is rejected', async () => {
  const src = `export default defineWidget({ kind: 'k', displayName: 'K', description: 'K', families: ['small'],
    parameters: [{ name: 'mode', type: 'enum', title: 'Mode', options: [{ value: 'a', title: 'A' }] }],
    recommendations: [{ description: 'R', configuration: { mode: 'zzz' } }] })`
  const result = await read(src).then((d) => widgetsSwiftSource(d), (e: unknown) => e)
  if (typeof result === 'string') {
    const m = result.match(/let intent = KWidgetIntent\(\)\n([^]*?)return AppIntentRecommendation/)
    console.log('PROBE bad enum value accepted; recommendation body:', JSON.stringify(m?.[1]))
  }
  expect(result).toBeInstanceOf(Error)
})

test('PROBE: recommendations on a widget without parameters are not silently dropped', async () => {
  const src = `export default defineWidget({ kind: 'k', displayName: 'K', description: 'K', families: ['small'],
    recommendations: [{ description: 'R', configuration: {} }] })`
  const result = await read(src).then((d) => widgetsSwiftSource(d), (e: unknown) => e)
  if (typeof result === 'string') console.log('PROBE no-param recommendations: nitroRecommendations present =', result.includes('nitroRecommendations'))
  expect(result instanceof Error || (typeof result === 'string' && result.includes('nitroRecommendations'))).toBe(true)
})
