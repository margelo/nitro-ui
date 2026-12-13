import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { View, type ViewDefinitionMap } from 'nitro-ui-renderer'

export function prepareURLAppend(readEveryTime: boolean) {
  const keys = Array.from({ length: 128 }, (_, index) => 'q' + index)
  const base = 'https://example.test/items'
  const urls = Array.from({ length: 12 }, () => new URL(base + '#results'))
  let characters = 0
  return {
    run() {
      for (const url of urls) {
        const params = url.searchParams
        for (const key of keys) {
          params.append(key, 'a b')
          if (readEveryTime) characters += url.href.length
        }
        if (!readEveryTime) characters += url.href.length
      }
    },
    verify() {
      let expected = 0
      let query = ''
      for (const key of keys) {
        query += (query.length === 0 ? '?' : '&') + key + '=a+b'
        if (readEveryTime) expected += (base + query + '#results').length
      }
      if (!readEveryTime) expected = (base + query + '#results').length
      expect(characters).toBe(expected * urls.length)
      for (const url of urls) {
        expect(url.href).toBe(base + query + '#results')
        const live = url.searchParams
        live.set('q0', 'updated')
        expect(url.search.startsWith('?q0=updated&')).toBe(true)
        live.append('ignored', 'value')
        url.search = '?reset=yes'
        expect(live.get('reset')).toBe('yes')
        expect(live.has('ignored')).toBe(false)
      }
    },
  }
}

export function prepareURLRecord() {
  const entries: Record<string, string> = {}
  const pairs: string[] = []
  for (let index = 0; index < 512; index++) {
    entries['key' + index] = String(index)
    pairs.push('key' + index + '=' + index)
  }
  const results: URLSearchParams[] = []
  return {
    run() {
      for (let index = 0; index < 24; index++) results.push(new URLSearchParams(entries))
    },
    verify() {
      const expected = pairs.join('&')
      for (const result of results) {
        expect(result.size).toBe(512)
        expect(result.toString()).toBe(expected)
      }
    },
  }
}

export async function prepareScaleFrames() {
  const refs = Array.from({ length: 64 }, () => createRef<ViewDefinitionMap['View']['view']>())
  await render(<View>{refs.map((ref, index) => <View ref={ref} key={index} layout={{ height: 4 }} />)}</View>)
  const views = refs.map((ref, index) => {
    if (ref.current === null) throw new Error('Missing scale target')
    ref.current.setTranslation(index, index, 0)
    return ref.current
  })
  return {
    run() {
      for (let tick = 0; tick < 64; tick++) {
        const x = tick % 2 === 0 ? 1 : 1.25
        for (const view of views) view.setScale(x, 1.5, 1)
      }
    },
    verify() {
      for (const [index, view] of views.entries()) {
        expect(view.scale.x).toBe(1.25)
        expect(view.scale.y).toBe(1.5)
        expect(view.translation.x).toBe(index)
        expect(view.translation.y).toBe(index)
        view.setScale(0, 1, 1)
        expect(Math.round(view.scale.x * 100000)).toBe(1)
        view.setScale(-1, 1, 1)
        expect(view.translation.x).toBe(index)
        expect(view.translation.y).toBe(index)
        view.setScale(1, 1, 1)
        view.setRotation(30)
        view.setScale(2, 2, 1)
        expect(Math.round(view.rotation)).toBe(30)
      }
    },
  }
}
