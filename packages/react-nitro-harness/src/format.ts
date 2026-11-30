import { AsymmetricMatcher } from './asymmetric'

const maxDepth = 6
const maxLineLength = 72

function property(object: object, key: PropertyKey): unknown {
  return Reflect.get(object, key)
}

function className(value: object): string {
  const prototype: unknown = Object.getPrototypeOf(value)
  if (prototype === null) return '[Object: null prototype]'
  const constructor = typeof prototype === 'object' ? property(prototype, 'constructor') : undefined
  return typeof constructor === 'function' && constructor.name !== '' ? constructor.name : 'Object'
}

function formatKey(key: string) {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key)
}

function wrap(open: string, close: string, items: string[], indent: string) {
  if (items.length === 0) return `${open.trim()}${close.trim()}`
  const inline = `${open}${items.join(', ')}${close}`
  if (inline.length <= maxLineLength && inline.includes('\n') === false) return inline
  const inner = `${indent}  `
  return `${open.trimEnd()}\n${items.map((item) => `${inner}${item},`).join('\n')}\n${indent}${close.trimStart()}`
}

function formatValue(value: unknown, indent: string, seen: object[]): string {
  if (value instanceof AsymmetricMatcher) return value.toString()
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value)
    case 'number':
      return Object.is(value, -0) ? '-0' : String(value)
    case 'bigint':
      return `${value}n`
    case 'boolean':
    case 'undefined':
      return String(value)
    case 'symbol':
      return value.toString()
    case 'function':
      return value.name === '' ? '[Function anonymous]' : `[Function ${value.name}]`
    case 'object':
      break
  }
  if (value === null) return 'null'
  if (seen.includes(value)) return '[Circular]'
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()
  if (value instanceof RegExp) return value.toString()
  if (value instanceof Error) return `[${value.name}: ${value.message}]`
  if (seen.length >= maxDepth) return Array.isArray(value) ? '[Array]' : `[${className(value)}]`
  const nested = [...seen, value]
  const inner = `${indent}  `
  if (Array.isArray(value)) {
    const items = value.map((item: unknown) => formatValue(item, inner, nested))
    return wrap('[', ']', items, indent)
  }
  if (value instanceof Map) {
    const items = [...value].map(([key, item]: [unknown, unknown]) => `${formatValue(key, inner, nested)} => ${formatValue(item, inner, nested)}`)
    return wrap('Map { ', ' }', items, indent)
  }
  if (value instanceof Set) {
    const items = [...value].map((item: unknown) => formatValue(item, inner, nested))
    return wrap('Set { ', ' }', items, indent)
  }
  const name = className(value)
  const items = Object.keys(value).map((key) => `${formatKey(key)}: ${formatValue(property(value, key), inner, nested)}`)
  return wrap(name === 'Object' ? '{ ' : `${name} { `, ' }', items, indent)
}

/** Formats a value for assertion messages, like `{ a: 1, b: [2, 3] }`. */
export function format(value: unknown): string {
  return formatValue(value, '', [])
}

/** Formats console arguments: strings as they are, other values with {@linkcode format}. */
export function formatArguments(values: unknown[]): string {
  return values.map((value) => typeof value === 'string' ? value : format(value)).join(' ')
}

/** Shows which lines differ between two formatted values, marking expected lines `-` and received lines `+`. */
export function diffLines(expected: string, received: string): string | undefined {
  const a = expected.split('\n')
  const b = received.split('\n')
  if (a.length === 1 && b.length === 1) return undefined
  // Longest common subsequence table, filled from the end.
  const table = a.map(() => b.map(() => 0))
  const at = (row: number, column: number) => table[row]?.[column] ?? 0
  for (let row = a.length - 1; row >= 0; row--) {
    const cells = table[row]
    if (cells === undefined) continue
    for (let column = b.length - 1; column >= 0; column--) {
      cells[column] = a[row] === b[column] ? at(row + 1, column + 1) + 1 : Math.max(at(row + 1, column), at(row, column + 1))
    }
  }
  const lines: string[] = []
  let row = 0
  let column = 0
  while (row < a.length || column < b.length) {
    const left = a[row]
    const right = b[column]
    if (left !== undefined && left === right) {
      lines.push(`  ${left}`)
      row++
      column++
    } else if (right === undefined || (left !== undefined && at(row + 1, column) >= at(row, column + 1))) {
      lines.push(`- ${left}`)
      row++
    } else {
      lines.push(`+ ${right}`)
      column++
    }
  }
  return lines.join('\n')
}
