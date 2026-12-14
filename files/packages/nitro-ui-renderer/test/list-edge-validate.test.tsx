import { expect, test } from 'bun:test'
import type { ListItem } from '../src/components/List/ListDataSource'
import { List, ListDataSource, Text } from './listHarness'

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }

// validateThreshold runs before any hook in List, so calling the component directly reaches it
// without React swallowing the error into onUncaughtError.
function callList(props: Record<string, unknown>): unknown {
  const source = new ListDataSource<Types>()
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(List as any)({ dataSource: source, renderers: renderers, ...props })
    return 'no-throw'
  } catch (error) {
    return error
  }
}

for (const name of ['onStartReachedThreshold', 'onEndReachedThreshold']) {
  for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    test(`probe: ${name}=${bad} throws RangeError`, () => {
      const result = callList({ [name]: bad })
      console.log('PROBE', name, bad, result instanceof Error ? `${result.constructor.name}: ${result.message}` : String(result))
      expect(result).toBeInstanceOf(RangeError)
      expect((result as Error).message).toBe(`List ${name} must be finite and non-negative.`)
    })
  }
  for (const good of [0, 2, undefined]) {
    test(`probe: ${name}=${good} is not rejected by validation`, () => {
      const result = callList({ [name]: good })
      // Past validation, List calls useState outside React, which throws something other than our RangeError.
      const message = result instanceof Error ? result.message : String(result)
      console.log('PROBE ok', name, good, message.slice(0, 80))
      expect(message.includes('must be finite and non-negative')).toBe(false)
    })
  }
}
