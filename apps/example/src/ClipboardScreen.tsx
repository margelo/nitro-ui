import { useEffect, useMemo, useState } from 'react'
import { Clipboard } from 'nitro-ui-core'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, TextInput, useColorScheme } from 'nitro-ui-renderer'
import { Text } from './Text'

export function ClipboardScreen() {
  const colorScheme = useColorScheme()
  const [text, setText] = useState('Hello from NitroUI')
  const [status, setStatus] = useState('Tap an action')

  return (
    <ScrollView>
      <ScrollViewContent layout={{ padding: 24 }}>
        <TextInput
          defaultValue={text}
          placeholder="Text to copy"
          onTextChanged={(change) => setText(change.text)}
          layout={{ padding: 10 }}
          style={{ background: colorScheme === 'dark' ? 0x2c2c2eff : 0xf0f0f0ff, cornerRadius: 6 }}
        />
        <Text fontSize={15} layout={{ marginTop: 12 }}>{status}</Text>
        <Action
          text="Copy"
          onTap={() => {
            Clipboard.setString(text).then(
              () => setStatus(`Copied "${text}"`),
              (error: unknown) => setStatus(`Copy failed: ${String(error)}`),
            )
          }}
        />
        <Action
          text="Check for text"
          onTap={() => {
            Clipboard.hasString().then(
              (hasString) => setStatus(`hasString(): ${hasString}`),
              (error: unknown) => setStatus(`Check failed: ${String(error)}`),
            )
          }}
        />
        <Action
          text="Paste"
          onTap={() => {
            Clipboard.getString().then(
              (value) => setStatus(value === undefined ? 'The clipboard has no text' : `Pasted "${value}"`),
              (error: unknown) => setStatus(`Paste failed: ${String(error)}`),
            )
          }}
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
