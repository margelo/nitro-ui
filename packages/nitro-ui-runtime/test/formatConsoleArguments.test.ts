import { expect, test } from 'bun:test'
import { formatConsoleArguments } from '../src/formatConsoleArguments'

const tooLarge = '[Object too large to log: over 1000000 values]'

/** Each level points at the next one twice, so the leaf has 2^levels paths. */
function sharedLevels(levels: number): object {
  let node: object = { leaf: true }
  for (let level = 0; level < levels; level++) node = { left: node, right: node }
  return node
}

test('formats objects and repeated siblings', () => {
  const shared = { id: 1 }
  expect(formatConsoleArguments(['value', { a: shared, b: shared }])).toBe('value {"a":{"id":1},"b":{"id":1}}')
})

test('marks circular references', () => {
  const node: { self?: unknown } = {}
  node.self = node
  expect(formatConsoleArguments([node])).toBe('{"self":"[Circular]"}')
})

test('logs large data without shared objects in full', () => {
  const rows = Array.from({ length: 20_000 }, (_, id) => ({ id }))
  expect(formatConsoleArguments([rows])).toBe(JSON.stringify(rows))
})

test('logs many rows that share an object in full', () => {
  const owner = { name: 'shared' }
  const rows = Array.from({ length: 20_000 }, (_, id) => ({ id, owner }))
  expect(formatConsoleArguments([rows])).toBe(JSON.stringify(rows))
})

test('logs a graph with a few shared objects in full', () => {
  expect(formatConsoleArguments([sharedLevels(10)])).toBe(JSON.stringify(sharedLevels(10)))
})

test('stops formatting a graph whose shared branches multiply its paths', () => {
  expect(formatConsoleArguments(['state', sharedLevels(20)])).toBe(`state ${tooLarge}`)
  expect(formatConsoleArguments(['state %o', sharedLevels(20)])).toBe(`state ${tooLarge}`)
  // Without the limit this would write 2^60 copies of the leaf and never finish.
  expect(formatConsoleArguments([sharedLevels(60)])).toBe(tooLarge)
})

test('still reports values that cannot be serialized', () => {
  const value = {
    toJSON() {
      throw new Error('No JSON')
    },
  }
  expect(formatConsoleArguments([value])).toBe('[Unserializable value]')
})
