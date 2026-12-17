import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TapGestureRecognizer, TextInput, View, useKeyboardInset, useSafeAreaInsets, type TextInputRef } from 'nitro-ui-renderer'
import { Text } from './Text'

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const insets = useSafeAreaInsets()
  const keyboardInset = useKeyboardInset()
  const inputRef = useRef<TextInputRef>(null)
  const [text, setText] = useState('abc')
  const [focused, setFocused] = useState(false)
  const [focusResult, setFocusResult] = useState('Focus not requested')

  // Re-read the real native focus state on keyboard changes and periodically.
  useEffect(() => {
    setFocused(inputRef.current?.isFocused === true)
  }, [keyboardInset])
  useEffect(() => {
    const id = setInterval(() => {
      setFocused(inputRef.current?.isFocused === true)
    }, 100)
    return () => clearInterval(id)
  }, [])

  const focusGesture = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      const input = inputRef.current
      if (input === null) {
        setFocusResult('Focus request: no ref')
        return
      }
      const ok = input.focus()
      setFocusResult(ok ? 'Focus request: ok' : 'Focus request: failed')
      setFocused(input.isFocused === true)
    }
    return [gesture]
  }, [])

  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 20, paddingHorizontal: 20, paddingBottom: insets.bottom + keyboardInset }}>
      <Text layout={{ marginBottom: 12 }}>Return test ready</Text>
      <Text
        layout={{ padding: 12, marginBottom: 12 }}
        style={{ background: '#0090ff', cornerRadius: 6 }}
        color="white"
        gestureRecognizers={focusGesture}
      >Focus single line</Text>
      <TextInput
        ref={inputRef}
        defaultValue="abc"
        placeholder="Single"
        onTextChanged={(change) => setText(change.text)}
        layout={{ padding: 10, marginBottom: 12 }}
        style={{ background: 0xf0f0f0ff, cornerRadius: 6 }}
      />
      <Text>{focusResult}</Text>
      <Text>{focused ? 'Focus state: FOCUSED' : 'Focus state: BLURRED'}</Text>
      <Text>{text === 'abc' ? 'Text unchanged: abc' : `Text changed to ${JSON.stringify(text)}`}</Text>
      <Text>{`Keyboard inset: ${Math.round(keyboardInset)}`}</Text>
    </View>
  )
}
