import type { Serialized } from '../protocol'

export interface SerializeOptions {
  depth?: number
  maxKeys?: number
  maxString?: number
}

function className(value: object): string {
  try {
    const proto: unknown = Object.getPrototypeOf(value)
    if (proto === null) return 'Object'
    if (typeof proto === 'object') {
      const constructor: unknown = Reflect.get(proto, 'constructor')
      if (typeof constructor === 'function' && constructor.name !== '') return constructor.name
    }
  } catch {}
  return Object.prototype.toString.call(value).slice(8, -1)
}

function read(target: object, key: string): unknown {
  try {
    return Reflect.get(target, key)
  } catch (error) {
    return `[Thrown: ${error instanceof Error ? error.message : String(error)}]`
  }
}

function sizeOf(value: object): number | undefined {
  if (Array.isArray(value)) return value.length
  if (value instanceof Map || value instanceof Set) return value.size
  return undefined
}

/** Converts any value into a bounded, JSON-safe preview. Never throws. */
export function serialize(value: unknown, options: SerializeOptions = {}): Serialized {
  const maxDepth = options.depth ?? 4
  const maxKeys = options.maxKeys ?? 100
  const maxString = options.maxString ?? 20_000
  // Only ancestors count as cycles; the same object in two branches is shown twice.
  const ancestors = new Set<object>()

  function visit(input: unknown, depth: number): Serialized {
    switch (typeof input) {
      case 'undefined':
        return { t: 'undefined' }
      case 'boolean':
        return { t: 'boolean', v: input }
      case 'number':
        if (Number.isNaN(input)) return { t: 'number', v: 'NaN' }
        if (input === Infinity) return { t: 'number', v: 'Infinity' }
        if (input === -Infinity) return { t: 'number', v: '-Infinity' }
        if (Object.is(input, -0)) return { t: 'number', v: '-0' }
        return { t: 'number', v: input }
      case 'string':
        if (input.length > maxString) return { t: 'string', v: input.slice(0, maxString), truncated: input.length }
        return { t: 'string', v: input }
      case 'bigint':
        return { t: 'bigint', v: input.toString() }
      case 'symbol':
        return { t: 'symbol', v: input.toString() }
      case 'function':
        return { t: 'function', name: input.name === '' ? 'anonymous' : input.name }
    }
    if (input === null) return { t: 'null' }
    if (typeof input !== 'object') return { t: 'unserializable', v: String(input) }

    if (input instanceof Error) {
      const props: [string, Serialized][] = []
      if (depth < maxDepth) {
        for (const key of Object.keys(input)) {
          if (key !== 'message' && key !== 'stack') props.push([key, visit(read(input, key), depth + 1)])
        }
        if (input.cause !== undefined && !Object.keys(input).includes('cause')) props.push(['cause', visit(input.cause, depth + 1)])
      }
      return {
        t: 'error',
        name: input.name,
        message: input.message,
        stack: input.stack,
        props: props.length > 0 ? props : undefined,
      }
    }
    if (input instanceof Date) return { t: 'date', v: Number.isNaN(input.getTime()) ? 'Invalid Date' : input.toISOString() }
    if (input instanceof RegExp) return { t: 'regexp', v: input.toString() }
    if (input instanceof ArrayBuffer) return { t: 'buffer', cls: 'ArrayBuffer', size: input.byteLength }
    if (ArrayBuffer.isView(input)) return { t: 'buffer', cls: className(input), size: input.byteLength }

    const cls = Array.isArray(input) ? 'Array' : className(input)
    if (ancestors.has(input)) return { t: 'circular', cls: cls }
    if (depth >= maxDepth) return { t: 'depth', cls: cls, size: sizeOf(input) }
    ancestors.add(input)
    try {
      if (Array.isArray(input)) {
        const items = input.slice(0, maxKeys).map((item: unknown) => visit(item, depth + 1))
        return { t: 'array', size: input.length, items: items }
      }
      if (input instanceof Map) {
        const entries: [Serialized, Serialized][] = []
        for (const [key, item] of input) {
          if (entries.length >= maxKeys) break
          entries.push([visit(key, depth + 1), visit(item, depth + 1)])
        }
        return { t: 'map', size: input.size, entries: entries }
      }
      if (input instanceof Set) {
        const items: Serialized[] = []
        for (const item of input) {
          if (items.length >= maxKeys) break
          items.push(visit(item, depth + 1))
        }
        return { t: 'set', size: input.size, items: items }
      }
      const keys = Object.keys(input)
      const entries: [string, Serialized][] = keys.slice(0, maxKeys).map((key) => [key, visit(read(input, key), depth + 1)])
      return { t: 'object', cls: cls, entries: entries, more: keys.length > maxKeys ? keys.length - maxKeys : undefined }
    } catch (error) {
      return { t: 'unserializable', v: String(error) }
    } finally {
      ancestors.delete(input)
    }
  }

  return visit(value, 0)
}
