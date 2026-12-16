import { expect, mock, test } from 'bun:test'

let native: ((url: string) => void) | undefined
let pending: string | undefined = 'nitrowidgets://launch'
const calls: string[] = []
const fake = {
  openURL: async () => {},
  setOnURL(cb?: (url: string) => void) {
    calls.push(cb === undefined ? 'unset' : 'set')
    native = cb
    if (cb !== undefined && pending !== undefined) {
      const url = pending
      pending = undefined
      cb(url)
    }
  },
}
mock.module('nitro-core', () => ({ NitroModules: { getHybridClass: () => fake }, iOS: () => () => {}, Android: () => () => {} }))
mock.module('../src/specs/Linking.nitro', () => ({ Linking: fake }))

const { Linking } = await import('../src/index')

test('launch URL goes to the first listener, later URLs to all', () => {
  const a: string[] = []
  const b: string[] = []
  const removeA = Linking.addURLListener((u) => a.push(u))
  expect(a).toEqual(['nitrowidgets://launch'])
  expect(Linking.lastURL).toBe('nitrowidgets://launch')
  const removeB = Linking.addURLListener((u) => b.push(u))
  expect(b).toEqual([])
  native!('nitrowidgets://events/x')
  expect(a).toEqual(['nitrowidgets://launch', 'nitrowidgets://events/x'])
  expect(b).toEqual(['nitrowidgets://events/x'])
  removeA()
  native!('nitrowidgets://events/y')
  expect(a.length).toBe(2)
  expect(b).toEqual(['nitrowidgets://events/x', 'nitrowidgets://events/y'])
  expect(calls).toEqual(['set'])
  removeB()
  expect(calls).toEqual(['set', 'unset'])
  expect(native).toBeUndefined()
  expect(Linking.lastURL).toBe('nitrowidgets://events/y')
  const c: string[] = []
  const removeC = Linking.addURLListener((u) => c.push(u))
  expect(calls).toEqual(['set', 'unset', 'set'])
  native!('nitrowidgets://z')
  expect(c).toEqual(['nitrowidgets://z'])
  removeC()
})
