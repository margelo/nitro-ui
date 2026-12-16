import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { TapGestureRecognizer, TextInput, View, type TextInputRef } from 'nitro-ui-renderer'
import { NavigationContainer, createStackNavigator, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

type Routes = { Home: undefined; Sheet: undefined }
const Stack = createStackNavigator<Routes>()

function Button({ text, onTap }: { text: string; onTap: () => void }) {
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return [gesture]
  }, [onTap])
  return (
    <Text
      color="white"
      layout={{ paddingHorizontal: 16, paddingVertical: 12 }}
      style={{ background: '#1d4ed8', cornerRadius: 6 }}
      gestureRecognizers={gestures}
    >
      {text}
    </Text>
  )
}

function Home() {
  const navigation = useNavigation<StackNavigationProp<Routes>>()
  return (
    <View layout={{ flex: 1, padding: 24, paddingTop: 120, gap: 16 }} style={{ background: '#dbeafe' }}>
      <Text color="black">Autofocus sheet test ready</Text>
      <Button text="Open sheet" onTap={() => navigation.push('Sheet')} />
    </View>
  )
}

function Sheet() {
  const ref = useRef<TextInputRef>(null)
  const [status, setStatus] = useState('Sheet input focused: pending')
  useEffect(() => {
    let seen = false
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = () => {
      if (!active) return
      const focused = ref.current?.isFocused === true
      if (focused) seen = true
      setStatus(focused ? 'Sheet input focused: yes' : seen ? 'Sheet input focused: lost' : 'Sheet input focused: no')
      timer = setTimeout(poll, 250)
    }
    timer = setTimeout(poll, 250)
    return () => {
      active = false
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [])
  return (
    <View layout={{ flex: 1, padding: 24, gap: 16 }} style={{ background: '#fde68a' }}>
      <Text color="black">Sheet screen ready</Text>
      <Text color="black">{status}</Text>
      <TextInput
        autoFocus
        ref={ref}
        placeholder="Sheet field"
        layout={{ height: 48, paddingHorizontal: 8 }}
        style={{ background: '#ffffff' }}
      />
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Home">
        <Stack.Screen name="Home" component={Home} options={{ title: 'Home' }} />
        <Stack.Screen
          name="Sheet"
          component={Sheet}
          options={{ title: 'Sheet', presentation: 'modal', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
