import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, TextInput, View, useKeyboardInset, useSafeAreaInsets, type TextInputRef } from 'nitro-ui-renderer'
import { Text } from './Text'

const colors = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419', '#9775fa', '#ff922b', '#20c997', '#f06595', '#74c0fc', '#a9e34b', '#e599f7', '#ffd43b']

function readInset(value: unknown): number {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const v = value as { height?: unknown; bottom?: unknown; value?: unknown }
    if (typeof v.height === 'number') return v.height
    if (typeof v.bottom === 'number') return v.bottom
    if (typeof v.value === 'number') return v.value
  }
  return 0
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const insets = useSafeAreaInsets()
  const keyboardInset = readInset(useKeyboardInset() as unknown)
  const open = keyboardInset > 0
  const [wasOpened, setWasOpened] = useState(false)
  useEffect(() => {
    if (open) setWasOpened(true)
  }, [open])
  const inputRef = useRef<TextInputRef>(null)
  const focusGesture = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      const input = inputRef.current as unknown as { focus?: () => void } | null
      input?.focus?.()
    }
    return [gesture]
  }, [])

  return (
    <View layout={{ flex: 1, paddingTop: insets.top }}>
      <View layout={{ padding: 12 }} style={{ background: '#222222' }}>
        <Text color="white">Keyboard test ready</Text>
        <Text color="white">{open ? 'Keyboard: open' : 'Keyboard: closed'}</Text>
        <Text color="white">{wasOpened ? 'Was opened: yes' : 'Was opened: no'}</Text>
        <Text color="white">{`Inset: ${Math.round(keyboardInset)}`}</Text>
        <Text
          layout={{ padding: 12, marginTop: 8 }}
          style={{ background: '#4dabf7' }}
          color="black"
          gestureRecognizers={focusGesture}
        >Focus field</Text>
      </View>
      <ScrollView layout={{ flex: 1 }} keyboardDismissMode="on-drag">
        <ScrollViewContent layout={{ padding: 16 }}>
          <TextInput
            ref={inputRef}
            layout={{ height: 48, padding: 8, marginBottom: 12 }}
            style={{ background: '#eeeeee' }}
          />
          {colors.map((color, index) => (
            <View key={color} layout={{ height: 160, marginBottom: 8, justifyContent: 'center', padding: 12 }} style={{ background: color }}>
              <Text color="black">{`Block ${index + 1}`}</Text>
            </View>
          ))}
          <View layout={{ height: 80, justifyContent: 'center', padding: 12 }} style={{ background: '#111111' }}>
            <Text color="white">Bottom marker</Text>
          </View>
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
