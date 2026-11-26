import { useRef, useState } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, TextInput, View, useKeyboardInset, useSafeAreaInsets, type TextInputRef, type TextRange } from 'react-nitro-renderer'

export function TextInputScreen() {
  const insets = useSafeAreaInsets()
  const keyboardInset = useKeyboardInset()
  const bottomPadding = insets.bottom + keyboardInset
  const [name, setName] = useState('HANNO')
  const [message, setMessage] = useState('First line\nSecond line')
  const [status, setStatus] = useState('Ready')
  const [selection, setSelection] = useState<TextRange | undefined>()
  const messageRef = useRef<TextInputRef>(null)

  let selectionText: string
  if (selection === undefined) {
    selectionText = 'Selection unavailable'
  } else {
    selectionText = `Selection: ${selection.start}-${selection.end}`
  }

  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingBottom: bottomPadding }}>
      <ScrollView>
        <ScrollViewContent layout={{ padding: 16 }}>
          <View layout={{ flexDirection: 'row', marginBottom: 12 }}>
            <Text
              layout={{ padding: 10, marginRight: 12 }}
              gestureRecognizers={() => {
                const gesture = new TapGestureRecognizer()
                gesture.onTap = () => {
                  const input = messageRef.current
                  if (input !== null) {
                    const focused = input.focus()
                    setStatus(focused ? 'Message focused' : 'Focus unavailable')
                  }
                }
                return [gesture]
              }}
            >Focus message</Text>
            <Text
              layout={{ padding: 10 }}
              gestureRecognizers={() => {
                const gesture = new TapGestureRecognizer()
                gesture.onTap = () => {
                  const input = messageRef.current
                  if (input !== null) {
                    const blurred = input.blur()
                    setStatus(blurred ? 'Message blurred' : 'Blur unavailable')
                  }
                }
                return [gesture]
              }}
            >Dismiss keyboard</Text>
          </View>
          <Text>{status}</Text>
          <Text layout={{ marginTop: 12 }}>Single-line input with uppercase transform</Text>
          <TextInput
            defaultValue="HANNO"
            onBeforeTextChange={(edit) => {
              return edit.proposedText.toUpperCase()
            }}
            onTextChanged={(change) => {
              setName(change.text)
            }}
            placeholder="Name"
            layout={{ padding: 10, marginTop: 8, marginBottom: 8 }}
            style={{ background: 0xf0f0f0ff, cornerRadius: 6 }}
          />
          <Text>{`Name: ${name}`}</Text>
          <Text layout={{ marginTop: 16 }}>Input wraps its content</Text>
          <View layout={{ flexDirection: 'row', marginTop: 8, marginBottom: 8 }}>
            <TextInput
              defaultValue="Hello"
              layout={{ flexShrink: 1, padding: 10 }}
              style={{ background: 0xf0f0f0ff, cornerRadius: 6 }}
            />
          </View>
          <Text layout={{ marginTop: 16 }}>Multiline input</Text>
          <TextInput
            ref={messageRef}
            multiline
            defaultValue={"First line\nSecond line"}
            placeholder="Message"
            onTextChanged={(change) => {
              setMessage(change.text)
            }}
            onSelectionChanged={(change) => {
              setSelection(change.selectedTextRange)
            }}
            layout={{ height: 100, padding: 10, marginTop: 8, marginBottom: 8 }}
            style={{ background: 0xf0f0f0ff, cornerRadius: 6 }}
          />
          <Text>{`Message: ${message}`}</Text>
          <Text>{selectionText}</Text>
          <Text layout={{ marginTop: 16 }}>Input that rejects edits</Text>
          <TextInput
            defaultValue="locked"
            onBeforeTextChange={(edit) => {
              return edit.text
            }}
            layout={{ padding: 10, marginTop: 8 }}
            style={{ background: 0xf0f0f0ff, cornerRadius: 6 }}
          />
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
