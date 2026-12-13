import { expect, test } from 'bun:test'
import { ListDataSource, type ListItem } from '../src/components/List/ListDataSource'

type Types = { row: number }
function row(key: string, height = 30): ListItem<Types> {
  return { type: 'row', key: key, data: 1, height: height }
}

test('reusing a prefix rejects duplicates and invalid dimensions without committing', () => {
  const source = new ListDataSource<Types>()
  source.replaceData([row('a'), row('b')])
  const original = source.getSnapshot()
  expect(() => source.replaceData([row('a'), row('c'), row('a')])).toThrow('duplicate')
  expect(() => source.replaceData([row('a', -1), row('b')])).toThrow(RangeError)
  expect(source.getSnapshot()).toBe(original)
})

test('trimming and appending preserve matching rows and reconfigure new dimensions', () => {
  const source = new ListDataSource<Types>({ isContentEqualByType: { row: (a, b) => a.data === b.data } })
  source.replaceData([row('a'), row('b'), row('c')])
  const original = source.getSnapshot().entries
  source.replaceData([row('a'), row('b', 60)])
  const trimmed = source.getSnapshot().entries
  expect(trimmed[0]?.version).toBe(original[0]?.version)
  expect(trimmed[1]?.version).not.toBe(original[1]?.version)
  source.replaceData([row('a'), row('b', 60), row('d')])
  expect(source.getSnapshot().entries.slice(0, 2)).toEqual(trimmed.slice())
})
