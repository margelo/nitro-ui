import { expect } from 'nitro-ui-harness'

export async function probe() {
  expect(5).toBeWithin(1, 10)
  // @ts-expect-error wrong argument type
  expect(5).toBeWithin('a', 10)
  // @ts-expect-error undeclared matcher
  expect(5).toBeUndeclaredProbe()
  const p: Promise<void> = expect(Promise.resolve(5)).resolves.toBeWithin(1, 10)
  await p
  const v: void = expect(5).not.toBeWithin(1, 10)
  return v
}
