import { test, expect, mock } from 'bun:test'

let store: Record<string, unknown> = {}
mock.module('nitro-ui-widgets', () => ({
  Widgets: {
    getData: (k: string) => (k in store ? store[k] : null),
    setData: (k: string, v: unknown) => { store[k] = v },
  },
}))
const { focuses, nextFocus, storedFocus } = await import('../apps/widgets-example/widgets/focus')

test('cycle from a stored focus advances', () => {
  store = { agenda: { focus: 'Ship widgets' } }
  const seq = [nextFocus(), nextFocus(), nextFocus()]
  console.log('stored cycle:', JSON.stringify(seq))
  expect(seq).toEqual(['Write docs', 'Review PRs', 'Ship widgets'])
})

test('fresh install: first app tap changes the shown focus', () => {
  store = {}
  // App.tsx: useState(() => storedFocus() ?? defaultFocus), defaultFocus = focuses[0]
  const shown = storedFocus() ?? focuses[0]
  const afterTap = nextFocus()
  console.log(`fresh install: shown=${JSON.stringify(shown)} afterFirstTap=${JSON.stringify(afterTap)}`)
  expect(afterTap).not.toBe(shown)
})
