import { useEffect, useState } from 'react'
import { Linking } from 'nitro-links'
import { View } from 'nitro-ui-renderer'
import { Text } from './Text'

const cases: { name: string; start: () => Promise<unknown> }[] = [
  { name: 'canOpenURL empty', start: () => Linking.canOpenURL('') },
  { name: 'openURL empty', start: () => Linking.openURL('') },
  { name: 'openURL file', start: () => Linking.openURL('file:///nitro-ui-missing.txt') },
]

export function App({ onReady }: { onReady: () => void }) {
  const [outcomes, setOutcomes] = useState<string[]>(() => cases.map(() => 'pending'))

  useEffect(() => {
    onReady()
    const set = (index: number, outcome: string) => {
      setOutcomes((prev) => prev.map((value, i) => (i === index ? outcome : value)))
    }
    cases.forEach((c, index) => {
      let result: Promise<unknown>
      try {
        result = c.start()
      } catch (error) {
        set(index, 'sync throw')
        return
      }
      result.then(
        () => set(index, 'resolved'),
        () => set(index, 'rejected'),
      )
    })
  }, [onReady])

  const rejected = outcomes.filter((o) => o === 'rejected').length
  const done = outcomes.every((o) => o !== 'pending')
  const summary = done ? (rejected === cases.length ? 'All 3 rejected' : `Only ${rejected} rejected`) : 'Waiting'

  return (
    <View layout={{ flex: 1, paddingTop: 80, paddingHorizontal: 20 }}>
      <Text fontSize={20}>Linking probe ready</Text>
      {cases.map((c, index) => (
        <Text key={c.name} layout={{ marginTop: 12 }}>{`${c.name}: ${outcomes[index]}`}</Text>
      ))}
      <Text fontSize={20} layout={{ marginTop: 20 }}>{summary}</Text>
    </View>
  )
}
