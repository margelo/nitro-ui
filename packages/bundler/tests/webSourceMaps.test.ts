import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build } from 'rolldown'
import { SourceMaps } from '../src/sourceMaps'

let directory = ''
let code = ''
let map: { sources: string[]; sourcesContent: string[]; mappings: string; names: string[]; version: number; sourceRoot: string }
let throwLine = 0
let throwColumn = 0

beforeAll(async () => {
  directory = await realpath(await mkdtemp(join(tmpdir(), 'react-nitro-maps-')))
  await writeFile(join(directory, 'Counter.ts'), 'export function Counter(count: number) {\n  if (count === 4) throw new Error("Count hit four")\n  return count\n}\n')
  await writeFile(join(directory, 'Broken.ts'), 'export const value = (1\nexport const other = 2\n')
  const result = await build({ input: join(directory, 'Counter.ts'), write: false, output: { sourcemap: true, format: 'esm' } })
  const chunk = result.output[0]
  if (chunk.map === null) throw new Error('Expected a source map.')
  code = chunk.code
  map = { ...JSON.parse(chunk.map.toString()), sourceRoot: directory }
  const before = code.slice(0, code.indexOf('throw new Error')).split('\n')
  throwLine = before.length
  throwColumn = (before.at(-1)?.length ?? 0) + 1
})

afterAll(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('symbolicating web stack traces', () => {
  test('maps frames of the bundle that the browser names by its URL', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    const result = await maps.symbolicate(`Error: Count hit four\n    at Counter (http://localhost:8081/app.js?platform=web:${throwLine}:${throwColumn})`)
    expect(result.message).toBe('Error: Count hit four\n    at Counter (Counter.ts:2:20)')
    expect(result.frames).toEqual([{ name: 'Counter', file: 'Counter.ts', line: 2, column: 20, internal: false, editorLocation: expect.any(String) }])
    expect(result.source).toMatchObject({ fileName: 'Counter.ts', line: 2, column: 20, firstLine: 1 })
    expect(result.source?.code).toContain('throw new Error("Count hit four")')
  })

  test('maps hot updates through the name they are evaluated under', async () => {
    const maps = new SourceMaps(directory)
    const named = maps.add(code, map)
    const url = /\/\/# sourceURL=(nitro:\/\/\/\w+\.js)$/.exec(named)?.[1]
    expect(url).toBeDefined()
    const result = await maps.symbolicate(`Error: Count hit four\n    at Counter (${url}:${throwLine}:${throwColumn})`)
    expect(result.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2, internal: false })
  })

  test('maps and lists frames written as Safari and Firefox write them', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    const result = await maps.symbolicate(`Error: Count hit four\nCounter@http://localhost:8081/app.js?platform=web:${throwLine}:${throwColumn}\n@http://localhost:8081/client.js?platform=web:3:4`)
    expect(result.message.split('\n')[1]).toBe('Counter@Counter.ts:2:20')
    expect(result.source).toMatchObject({ fileName: 'Counter.ts', line: 2 })
    expect(result.frames).toEqual([
      { name: 'Counter', file: 'Counter.ts', line: 2, column: 20, internal: false, editorLocation: expect.any(String) },
      { name: '(anonymous)', file: 'http://localhost:8081/client.js?platform=web', line: 3, column: 4, internal: true, editorLocation: null },
    ])
  })

  test('maps each build through its own name, so an older page keeps its source', async () => {
    const maps = new SourceMaps(directory)
    const older = /sourceURL=(\S+)$/.exec(maps.add(code, map))?.[1]
    const shifted = `\n\n${code}`
    const newer = /sourceURL=(\S+)$/.exec(maps.add(shifted, { ...map, mappings: `;;${map.mappings}` }))?.[1]
    expect(older).not.toBe(newer)
    const first = await maps.symbolicate(`Error\n    at Counter (${older}:${throwLine}:${throwColumn})`)
    const second = await maps.symbolicate(`Error\n    at Counter (${newer}:${throwLine + 2}:${throwColumn})`)
    expect(first.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2 })
    expect(second.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2 })
  })

  test('keeps the served map while patches and build errors fill the cache', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    for (let index = 0; index < 300; index++) maps.add(`${code}\n// patch ${index}`, map)
    const result = await maps.symbolicate(`Error\n    at Counter (http://localhost:8081/app.js?platform=web:${throwLine}:${throwColumn})`)
    expect(result.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2 })
  })

  test('maps each served build through its own map, for browsers that name scripts by URL', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web&build=old', code, map)
    maps.serve('/app.js?platform=web&build=new', `\n\n${code}`, { ...map, mappings: `;;${map.mappings}` })
    const older = await maps.symbolicate(`Counter@http://localhost:8081/app.js?platform=web&build=old:${throwLine}:${throwColumn}`)
    const newer = await maps.symbolicate(`Counter@http://localhost:8081/app.js?platform=web&build=new:${throwLine + 2}:${throwColumn}`)
    expect(older.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2, column: 20 })
    expect(newer.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2, column: 20 })
  })

  test('maps frames inside a logged component stack, where JSON escapes the newlines', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    const result = await maps.symbolicate(`Error: boom\n{"componentStack":"\\nCounter@http://localhost:8081/app.js?platform=web:${throwLine}:${throwColumn}\\nApp@http://localhost:8081/app.js?platform=web:1:1"}`)
    expect(result.message).toContain('\\nCounter@Counter.ts:2:20\\n')
  })

  test('maps a frame that shares a token with a URL or a long value, as logged JSON does', async () => {
    const maps = new SourceMaps(directory)
    const url = /sourceURL=(\S+)$/.exec(maps.add(code, map))?.[1]
    const result = await maps.symbolicate(`{"url":"http://localhost:8081/","big":"${'x'.repeat(3000)}","where":"${url}:${throwLine}:${throwColumn}"}`)
    expect(result.message.endsWith('"where":"Counter.ts:2:20"}')).toBe(true)
    expect(result.message).toContain('"url":"http://localhost:8081/"')
  })

  test('lists Safari global code and Firefox evaluated frames', async () => {
    const maps = new SourceMaps(directory)
    const result = await maps.symbolicate('TypeError: x\nglobal code@http://localhost:8081/app.js:9:1\nf@http://localhost:8081/client.js line 79 > eval:3:5')
    expect(result.frames.map((frame) => frame.name)).toEqual(['global code', 'f'])
    expect(result.frames[1]).toMatchObject({ file: 'http://localhost:8081/client.js line 79 > eval', line: 3, column: 5 })
  })

  test('does not read message lines that contain @ as frames', async () => {
    const maps = new SourceMaps(directory)
    const result = await maps.symbolicate('Resolving node_modules/@scope/pkg/index.js:12:3\nContact ada@example.com:1:2 for access')
    expect(result.frames).toEqual([])
  })

  test('stays fast on large logged values', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    const value = JSON.stringify(Array.from({ length: 20_000 }, (_, index) => ({ email: `user${index}@example.com`, image: `https://cdn.example.com/${index}.png` })))
    const started = performance.now()
    const result = await maps.symbolicate(`Warning: response ${value}\n    at Counter (http://localhost:8081/app.js?platform=web:${throwLine}:${throwColumn})`)
    expect(performance.now() - started).toBeLessThan(1000)
    expect(result.frames[0]).toMatchObject({ file: 'Counter.ts', line: 2 })
  })

  test('leaves frames of scripts it has no map for unchanged', async () => {
    const maps = new SourceMaps(directory)
    maps.serve('/app.js?platform=web', code, map)
    const message = 'Error: boom\n    at connect (http://localhost:8081/client.js?platform=web:12:3)'
    const result = await maps.symbolicate(message)
    expect(result.message).toBe(message)
    expect(result.source).toBeNull()
    expect(result.frames).toEqual([{ name: 'connect', file: 'http://localhost:8081/client.js?platform=web', line: 12, column: 3, internal: true, editorLocation: null }])
  })

  test('points build errors at the line that failed to parse', async () => {
    const maps = new SourceMaps(directory)
    const failure = await build({ input: join(directory, 'Broken.ts'), write: false }).then(() => undefined, (error: unknown) => error)
    if (failure instanceof Error === false) throw new Error('Expected the build to fail.')
    const message = await maps.buildError(failure)
    expect(message).toMatch(/^\S.*\n {4}at compile \(nitro:\/\/\/[\w-]+\.js:1:1\)$/)
    const result = await maps.symbolicate(message)
    expect(result.source).toMatchObject({ fileName: 'Broken.ts', line: 2 })
    expect(result.frames).toEqual([{ name: 'compile', file: 'Broken.ts', line: 2, column: expect.any(Number), internal: false, editorLocation: expect.any(String) }])
  })
})
