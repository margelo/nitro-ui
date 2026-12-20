import { expect, test } from 'bun:test'
import { SourceMaps } from '../src/sourceMaps'

const map = { version: 3, names: [], sources: ['/app/App.ts'], sourcesContent: ['throw new Error()'], mappings: 'AAAA' }
const url = (code: string) => code.split('sourceURL=')[1]!
async function file(maps: SourceMaps, u: string) {
  return (await maps.symbolicate(`Error\n    at app (${u}:1:1)`)).source?.fileName ?? null
}
const size = (maps: SourceMaps) => (maps as any).maps.size as number

test('edge: ios and android bundles both retained, cap holds, FIFO for the rest', async () => {
  const maps = new SourceMaps('/app')
  const ios = maps.add('// ios bundle', map); (maps as any).retain('ios', ios)
  const android = maps.add('// android bundle', map); (maps as any).retain('android', android)
  const patches: string[] = []
  for (let i = 0; i < 1000; i++) patches.push(url(maps.add(`// p ${i}`, map)))
  expect(await file(maps, url(ios))).toBe('App.ts')
  expect(await file(maps, url(android))).toBe('App.ts')
  expect(size(maps)).toBe(256)
  let mapped = 0
  for (const p of patches) if ((await file(maps, p)) === 'App.ts') mapped++
  expect(mapped).toBe(254)
  // the surviving ones are the newest
  expect(await file(maps, patches[999]!)).toBe('App.ts')
  expect(await file(maps, patches[1000 - 254]!)).toBe('App.ts')
  expect(await file(maps, patches[1000 - 255]!)).toBeNull()
  console.log('EDGE size', size(maps), 'mappedPatches', mapped)
})

test('edge: retaining an evicted bundle or unmarked code keeps the previous retention', async () => {
  const maps = new SourceMaps('/app')
  const a = maps.add('// bundle A', map); (maps as any).retain('ios', a)
  const b = maps.add('// bundle B', map)
  for (let i = 0; i < 300; i++) maps.add(`// p ${i}`, map)
  expect(await file(maps, url(b))).toBeNull()
  ;(maps as any).retain('ios', b)
  ;(maps as any).retain('ios', 'plain code without marker')
  for (let i = 0; i < 300; i++) maps.add(`// q ${i}`, map)
  expect(await file(maps, url(a))).toBe('App.ts')
})

test('edge: rebuild with identical code keeps retained bundle', async () => {
  const maps = new SourceMaps('/app')
  const a = maps.add('// bundle A', map); (maps as any).retain('ios', a)
  for (let i = 0; i < 100; i++) maps.add(`// p ${i}`, map)
  const again = maps.add('// bundle A', map)
  expect(again).toBe(a)
  ;(maps as any).retain('ios', again)
  for (let i = 0; i < 600; i++) maps.add(`// q ${i}`, map)
  expect(await file(maps, url(a))).toBe('App.ts')
})

test('edge: two devices on one platform with different bundles (per-platform semantics)', async () => {
  const maps = new SourceMaps('/app')
  const deviceOne = maps.add('// bundle A', map); (maps as any).retain('ios', deviceOne)
  const deviceTwo = maps.add('// bundle B', map); (maps as any).retain('ios', deviceTwo)
  for (let i = 0; i < 300; i++) maps.add(`// p ${i}`, map)
  const first = await file(maps, url(deviceOne))
  const second = await file(maps, url(deviceTwo))
  console.log('EDGE same-platform deviceOne', first, 'deviceTwo', second)
  expect(second).toBe('App.ts')
  expect(first).toBeNull()
})
