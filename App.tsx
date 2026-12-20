import { useEffect, useLayoutEffect, useState } from 'react'
import { Linking } from 'nitro-links'
import { View } from 'nitro-ui-renderer'
import { Text } from './Text'

type Outcome = 'pending' | 'sync throw' | 'rejected' | 'resolved' | 'not a promise'

// mustReject: the spec requires a rejection. Otherwise any async result is fine, because Android's Uri.parse accepts the bad IPv6 URL.
type Case = { name: string; mustReject: boolean; start: () => unknown }

const cases: Case[] = [
  { name: 'canOpenURL empty', mustReject: true, start: () => Linking.canOpenURL('') },
  { name: 'openURL empty', mustReject: true, start: () => Linking.openURL('') },
  { name: 'canOpenURL bad ipv6', mustReject: false, start: () => Linking.canOpenURL('http://[::1') },
  { name: 'openURL file', mustReject: true, start: () => Linking.openURL('file:///nitro-ui-missing.txt') },
]

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const [outcomes, setOutcomes] = useState<Outcome[]>(() => cases.map(() => 'pending'))
  const [details, setDetails] = useState<string[]>(() => cases.map(() => ''))

  useEffect(() => {
    let active = true
    const set = (index: number, outcome: Outcome, detail: string) => {
      if (!active) return
      setOutcomes((prev) => prev.map((value, i) => (i === index ? outcome : value)))
      setDetails((prev) => prev.map((value, i) => (i === index ? detail : value)))
    }
    cases.forEach((c, index) => {
      let result: unknown
      try {
        result = c.start()
      } catch (error) {
        set(index, 'sync throw', String(error))
        return
      }
      const thenable = result as { then?: unknown } | null | undefined
      if (!thenable || typeof thenable.then !== 'function') {
        set(index, 'not a promise', String(result))
        return
      }
      ;(result as Promise<unknown>).then(
        (value) => set(index, 'resolved', String(value)),
        (error) => set(index, 'rejected', String(error)),
      )
    })
    return () => {
      active = false
    }
  }, [])

  const done = outcomes.every((o) => o !== 'pending')
  const syncThrows = outcomes.filter((o) => o === 'sync throw' || o === 'not a promise').length
  const badRequired = cases.filter((c, i) => c.mustReject && outcomes[i] !== 'rejected').length
  const summary = !done
    ? 'Summary: waiting'
    : syncThrows > 0
      ? `Summary: ${syncThrows} sync throws`
      : badRequired > 0
        ? `Summary: ${badRequired} required rejections missing`
        : 'Summary: no sync throws'

  return (
    <View layout={{ flex: 1, paddingTop: 80, paddingHorizontal: 20 }} style={{ background: '#ffffff' }}>
      <Text fontSize={20}>Linking probe ready</Text>
      {cases.map((c, index) => (
        <View
          key={c.name}
          layout={{ marginTop: 12, padding: 8 }}
          style={{
            background:
              outcomes[index] === 'pending'
                ? '#e5e7eb'
                : outcomes[index] === 'sync throw' || outcomes[index] === 'not a promise'
                  ? '#fecaca'
                  : '#bbf7d0',
          }}
        >
          <Text>{`${c.name}: ${outcomes[index]}`}</Text>
          <Text fontSize={11}>{details[index]}</Text>
        </View>
      ))}
      <Text fontSize={20} layout={{ marginTop: 20 }}>{summary}</Text>
    </View>
  )
}
