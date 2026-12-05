import { useEffect, useMemo, useState } from 'react'
import { ScrollView, ScrollViewContent, Share, TapGestureRecognizer, TextInput, useColorScheme, type ShareContent } from 'nitro-ui-renderer'
import { Text } from './Text'

export function ShareScreen() {
  const colorScheme = useColorScheme()
  const [text, setText] = useState('Hello from NitroUI')
  const [status, setStatus] = useState('Tap an action')

  const share = (content: ShareContent) => {
    Share.share(content).then(
      (result) => setStatus(`Shared: ${result.completed}, to ${result.activityType ?? 'unknown'}`),
      (error: unknown) => setStatus(`Share failed: ${String(error)}`),
    )
  }

  return (
    <ScrollView>
      <ScrollViewContent layout={{ padding: 24 }}>
        <TextInput
          defaultValue={text}
          placeholder="Text to share"
          onTextChanged={(change) => setText(change.text)}
          layout={{ padding: 10 }}
          style={{ background: colorScheme === 'dark' ? 0x2c2c2eff : 0xf0f0f0ff, cornerRadius: 6 }}
        />
        <Text fontSize={15} layout={{ marginTop: 12 }}>{status}</Text>
        <Action text="Share text" onTap={() => share({ message: text })} />
        <Action
          text="Share link"
          onTap={() => share({ message: text, url: 'https://github.com/margelo/nitro-ui', subject: 'NitroUI' })}
        />
      </ScrollViewContent>
    </ScrollView>
  )
}

function Action({ text, onTap }: { text: string; onTap: () => void }) {
  const gesture = useMemo(() => new TapGestureRecognizer(), [])
  useEffect(() => {
    gesture.onTap = onTap
  }, [gesture, onTap])
  return (
    <Text fontSize={17} color="#007aff" layout={{ marginTop: 20 }} gestureRecognizers={[gesture]}>
      {text}
    </Text>
  )
}
