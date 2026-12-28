import { expect, test } from 'bun:test'
import { fn, spyOn, type Mock } from '../src/mock'

test('keeps results in call order when an implementation calls its own mock', () => {
  const mock: Mock<[number], string> = fn((depth: number): string => {
    if (depth === 0) return 'inner'
    return `outer:${mock(depth - 1)}:${mock(depth - 1)}`
  })
  expect(mock(1)).toBe('outer:inner:inner')
  expect(mock.mock.calls).toEqual([[1], [0], [0]])
  expect(mock.mock.results).toEqual([
    { type: 'return', value: 'outer:inner:inner' },
    { type: 'return', value: 'inner' },
    { type: 'return', value: 'inner' },
  ])
})

test('keeps thrown results at their own call position', () => {
  const failure = new Error('inner failure')
  const mock: Mock<[number], string> = fn((depth: number): string => {
    if (depth === 0) throw failure
    try {
      mock(0)
    } catch (error) {
      if (error !== failure) throw error
    }
    return 'outer'
  })
  expect(mock(1)).toBe('outer')
  expect(mock.mock.calls).toEqual([[1], [0]])
  expect(mock.mock.results).toEqual([
    { type: 'return', value: 'outer' },
    { type: 'throw', value: failure },
  ])
})

test('does not add an outcome to the cleared history when an active call returns', () => {
  const mock = fn(() => 'next')
  mock.mockImplementationOnce(() => {
    mock.mockClear()
    return 'discarded'
  })
  expect(mock()).toBe('discarded')
  expect(mock.mock.calls).toEqual([])
  expect(mock.mock.results).toEqual([])
  expect(mock()).toBe('next')
  expect(mock.mock.calls).toEqual([[]])
  expect(mock.mock.results).toEqual([{ type: 'return', value: 'next' }])
})

test('records only the new calls when an active call clears its history and calls again', () => {
  const mock = fn(() => 'inner')
  mock.mockImplementationOnce(() => {
    mock.mockClear()
    return `outer:${mock()}`
  })
  expect(mock()).toBe('outer:inner')
  expect(mock.mock.calls).toEqual([[]])
  expect(mock.mock.results).toEqual([{ type: 'return', value: 'inner' }])
})

test('does not reintroduce a thrown result after a reset inside the call', () => {
  const failure = new Error('discarded')
  const mock = fn(() => 'initial')
  mock.mockImplementationOnce(() => {
    mock.mockReset()
    throw failure
  })
  expect(() => mock()).toThrow(failure)
  expect(mock.mock.calls).toEqual([])
  expect(mock.mock.results).toEqual([])
  expect(mock()).toBe('initial')
  expect(mock.mock.results).toEqual([{ type: 'return', value: 'initial' }])
})

test('keeps nested thrown outcomes in call order when both calls throw', () => {
  const innerFailure = new Error('inner failure')
  const outerFailure = new Error('outer failure')
  const mock: Mock<[boolean], never> = fn((outer: boolean): never => {
    if (!outer) throw innerFailure
    try {
      return mock(false)
    } catch (error) {
      if (error !== innerFailure) throw error
      throw outerFailure
    }
  })
  expect(() => mock(true)).toThrow(outerFailure)
  expect(mock.mock.calls).toEqual([[true], [false]])
  expect(mock.mock.results).toEqual([
    { type: 'throw', value: outerFailure },
    { type: 'throw', value: innerFailure },
  ])
})

test('does not repopulate a spy history after restoring during a call', () => {
  const object = {
    method(): string {
      spy.mockRestore()
      return 'original'
    },
  }
  const original = object.method
  const spy = spyOn(object, 'method')
  expect(object.method()).toBe('original')
  expect(object.method).toBe(original)
  expect(spy.mock.calls).toEqual([])
  expect(spy.mock.results).toEqual([])
})

test('continues to expose completed outcomes without an in-progress placeholder', () => {
  const mock: Mock<[boolean], string> = fn((outer: boolean): string => {
    if (!outer) return 'inner'
    expect(mock.mock.results).toEqual([])
    expect(mock(false)).toBe('inner')
    expect(mock.mock.results).toEqual([{ type: 'return', value: 'inner' }])
    return 'outer'
  })
  expect(mock(true)).toBe('outer')
})

test('keeps ordinary return and throw outcomes and queued implementations in order', () => {
  const failure = new Error('failure')
  const mock = fn((value: number) => value)
  mock.mockReturnValueOnce(7)
  mock.mockImplementationOnce(() => { throw failure })
  expect(mock(1)).toBe(7)
  expect(() => mock(2)).toThrow(failure)
  expect(mock(3)).toBe(3)
  expect(mock.mock.calls).toEqual([[1], [2], [3]])
  expect(mock.mock.results).toEqual([
    { type: 'return', value: 7 },
    { type: 'throw', value: failure },
    { type: 'return', value: 3 },
  ])
  expect(mock.mock.lastCall).toEqual([3])
})
