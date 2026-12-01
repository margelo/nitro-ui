import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { SourceMap, type SourceMapPayload } from 'node:module'
import { relative, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import type { BundleError } from 'rolldown'
import { highlightExcerpt } from './excerpt'

type RawMap = Omit<SourceMapPayload, 'file' | 'sourceRoot' | 'sources'> & Partial<Pick<SourceMapPayload, 'file' | 'sourceRoot'>> & {
  sources: (string | null)[]
}
type Location = { file: string; code?: string | null; line: number; column: number }

const base64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const maxMaps = 256
const maxEditorLocations = 512
const maxServed = 16
const maxLocationLength = 2048

// Bun skips one-field, sourceless segments when finding an entry.
function isUnmapped(mappings: string, line: number, column: number) {
  let start = 0
  for (let i = 0; i < line; i++) {
    const end = mappings.indexOf(';', start)
    if (end === -1) return true
    start = end + 1
  }
  const end = mappings.indexOf(';', start)
  const segments = mappings.slice(start, end === -1 ? undefined : end).split(',')
  let generatedColumn = 0
  let mapped = false
  let exact = false

  for (const segment of segments) {
    if (segment === '') continue
    let value = 0
    let shift = 0
    let index = 0
    let digit: number
    do {
      digit = base64.indexOf(segment[index++]!)
      value += (digit & 31) * 2 ** shift
      shift += 5
    } while (digit >= 32)
    generatedColumn += value % 2 === 0 ? value / 2 : -(value - 1) / 2
    if (generatedColumn > column || (exact === true && generatedColumn === column)) break
    mapped = index < segment.length
    exact = generatedColumn === column
  }
  return mapped === false
}

export class SourceMaps {
  private maps = new Map<string, SourceMap | Location>()

  private editorLocations = new Map<string, string>()

  private served = new Map<string, string>()

  constructor(private root: string) {}

  editorFile(id: string) {
    return this.editorLocations.get(id)
  }

  /** Registers the map and names the code by it, so engines report its frames under that name. */
  add(code: string, map: RawMap | string) {
    return `${code}\n//# sourceURL=${this.store(code, map)}`
  }

  /** Registers the map for a script that browsers name by the path it is served at, such as `/app.js?platform=web&build=…`. */
  serve(path: string, code: string, map: RawMap | string) {
    this.served.delete(path)
    this.served.set(path, this.store(code, map))
    if (this.served.size > maxServed) this.served.delete(this.served.keys().next().value!)
  }

  private store(code: string, map: RawMap | string) {
    const raw = typeof map === 'string' ? map : JSON.stringify(map)
    const hash = createHash('sha256').update(code).update('\0').update(raw).digest('hex')
    const url = `nitro:///${hash}.js`
    if (this.maps.has(url)) {
      const sourceMap = this.maps.get(url)!
      this.maps.delete(url)
      this.maps.set(url, sourceMap)
    } else {
      const data: RawMap = typeof map === 'string' ? JSON.parse(map) : map
      // @types/node types `sources` as `string[]`, but source maps allow `null`: https://github.com/DefinitelyTyped/DefinitelyTyped/pull/76226
      const payload = { ...data, file: data.file ?? '', sourceRoot: data.sourceRoot ?? '' } as SourceMapPayload
      this.register(new SourceMap(payload), url)
    }
    return url
  }

  private register(map: SourceMap | Location, url = `nitro:///${randomUUID()}.js`) {
    this.maps.set(url, map)
    if (this.maps.size <= maxMaps) return url
    // A served script stays loaded in browsers, so its map outlives patches and build errors.
    const pinned = new Set(this.served.values())
    for (const key of this.maps.keys()) {
      if (pinned.has(key)) continue
      this.maps.delete(key)
      break
    }
    return url
  }

  private mapURL(url: string) {
    if (url.startsWith('nitro:///')) return url
    if (URL.canParse(url) === false) return
    const { pathname, search } = new URL(url)
    return this.served.get(`${pathname}${search}`)
  }

  private original(url: string, line: number, column: number): Location | undefined {
    const key = this.mapURL(url)
    if (key == null) return
    const map = this.maps.get(key)
    if (map == null) return
    if (!(map instanceof SourceMap)) return map
    const position = map.findEntry(line - 1, column - 1)
    if (!('originalSource' in position) || isUnmapped(map.payload.mappings, line - 1, column - 1)) return
    return {
      file: resolve(map.payload.sourceRoot, position.originalSource),
      code: map.payload.sourcesContent[map.payload.sources.indexOf(position.originalSource)],
      line: position.originalLine + 1,
      column: position.originalColumn + 1,
    }
  }

  async buildError(error: BundleError) {
    const diagnostic = error.errors?.find((error) => error.loc?.file != null)
    if (diagnostic?.loc?.file == null) return stripVTControlCharacters(error.message)
    const { file, line, column } = diagnostic.loc
    const message = stripVTControlCharacters(diagnostic.message)
    const source = await readFile(file, 'utf8').catch(() => undefined)
    if (source == null) return message
    const url = this.register({ file: resolve(file), code: source, line, column: column + 1 })
    return `${message.split('\n')[0]}\n    at compile (${url}:1:1)`
  }

  async symbolicate(message: string) {
    const locations: { file: string; code: string; line: number; column: number; editorLocation: string }[] = []
    const mapLocation = (url: string, line: number, column: number) => {
      if (line < 1 || column < 1) return
      const original = this.original(url, line, column)
      if (original == null) return
      const file = relative(this.root, original.file)
      const editorFile = `${original.file}:${original.line}:${original.column}`
      const editorLocation = createHash('sha256').update(editorFile).digest('hex')
      this.editorLocations.delete(editorLocation)
      this.editorLocations.set(editorLocation, editorFile)
      if (this.editorLocations.size > maxEditorLocations) this.editorLocations.delete(this.editorLocations.keys().next().value!)
      if (original.code != null) locations.push({ file, code: original.code, line: original.line, column: original.column, editorLocation })
      return `${file}:${original.line}:${original.column}`
    }
    // Locations end at whitespace, parentheses or JSON's escaped newline. Each candidate is matched only up to the
    // next scheme and at most a location's length, so large logged values cost linear time.
    const mapped = message.split(/(\s+|[()]|\\n)/).map((token) => {
      const starts = Array.from(token.matchAll(/nitro:\/\/\/|https?:\/\//g), (match) => match.index)
      if (starts.length === 0) return token
      let output = ''
      let cursor = 0
      starts.forEach((start, index) => {
        if (start < cursor) return
        const end = Math.min(starts[index + 1] ?? token.length, start + maxLocationLength)
        const match = /^(nitro:\/\/\/[^\s)]+?\.js|https?:\/\/\S+?):(\d+):(\d+)/.exec(token.slice(start, end))
        if (match == null) return
        const location = mapLocation(match[1]!, Number(match[2]), Number(match[3]))
        if (location === undefined) return
        output += token.slice(cursor, start) + location
        cursor = start + match[0].length
      })
      return output + token.slice(cursor)
    }).join('')
    const frames = mapped.split('\n').flatMap((line) => {
      if (line.length > maxLocationLength) return []
      // V8 and Hermes write `at name (file:line:column)`. Safari and Firefox write `name@file:line:column`, where
      // only Safari's `global code`, `module code` and `eval code` names contain spaces.
      const match = /^\s*at (?:(.*?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line) ?? /^\s*([^@\s]*|(?:global|module|eval) code)@(.+):(\d+):(\d+)$/.exec(line)
      if (match == null) return []
      const [, name, file, row, column] = match
      const location = locations.find((location) => location.file === file && location.line === Number(row) && location.column === Number(column))
      const internal = location == null || file!.startsWith('../') || file!.includes('node_modules/')
      return [{
        name: name || '(anonymous)',
        file: file!.includes('/Containers/') ? file!.split('/').pop()! : file!.replace(/^.*node_modules\//, ''),
        line: Number(row), column: Number(column), internal,
        editorLocation: location?.editorLocation ?? null,
      }]
    })
    const location = locations.find(({ file }) => file.startsWith('../') === false && file.includes('node_modules/') === false)
      ?? locations[0]
    if (location == null) return { message: mapped, frames, source: null }

    const excerpt = await highlightExcerpt(location)
    return {
      message: mapped,
      frames,
      source: {
        fileName: location.file,
        line: location.line,
        column: location.column,
        editorLocation: location.editorLocation,
        ...excerpt,
      },
    }
  }
}
