import { expect, test } from 'bun:test'
import { chunkAt } from '../src/release'

// Chunk start lines are zero-based and Hermes reports one-based lines, so a
// chunk whose body starts at zero-based line 1 owns one-based lines from 2.
const chunks = [{ line: 1 }, { line: 5 }]

test('maps the first line of a chunk to that chunk', () => {
  expect(chunkAt(chunks, 2)).toBe(chunks[0])
  expect(chunkAt(chunks, 6)).toBe(chunks[1])
})

test('maps the line before a chunk to the previous chunk', () => {
  expect(chunkAt(chunks, 5)).toBe(chunks[0])
})

test('leaves lines before the first chunk unmapped', () => {
  expect(chunkAt(chunks, 1)).toBeUndefined()
})
