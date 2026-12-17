import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { NavigationContainer, createBottomTabNavigator } from 'nitro-ui-navigation'
import { TapGestureRecognizer, TextInput, View, useKeyboardInset, type TextInputRef } from 'nitro-ui-renderer'
import { Text } from './Text'

const Tab = createBottomTabNavigator<{ Alpha: undefined; Beta: undefined }>()
let hiddenInput: TextInputRef | null = null

function AlphaScreen() {
  return (
    <View layout={{ flex: 1, padding: 24, paddingTop: 80 }} style={{ background: 0xffd6d6ff }}>
      <Text>Form ready</Text>
      <TextInput
        ref={(r) => { hiddenInput = r ?? null }}
        defaultValue="covered"
        layout={{ padding: 10, marginTop: 8 }}
        style={{ background: 0xffffffff, cornerRadius: 6 }}
      />
    </View>
  )
}

function BetaScreen() {
  const inset = useKeyboardInset()
  const insetRef = useRef(inset)
  insetRef.current = inset
  const [result, setResult] = useState('Not tried')
  const [settled, setSettled] = useState('Not settled')
  const [done, setDone] = useState(false)
  const gesture = useMemo(() => {
    const g = new TapGestureRecognizer()
    g.onTap = () => {
      const input = hiddenInput
      if (input === null) {
        setResult('No input ref')
        setDone(true)
        return
      }
      const focused = input.focus()
      setResult(`focus() returned ${String(focused)}; isFocused ${String(input.isFocused)}`)
      setTimeout(() => {
        const kb = insetRef.current > 0 ? 'shown' : 'hidden'
        setSettled(`Settled: isFocused ${String(input.isFocused)}; keyboard ${kb}`)
        setDone(true)
      }, 1500)
    }
    return g
  }, [])
  return (
    <View layout={{ flex: 1, padding: 24, paddingTop: 80 }} style={{ background: 0xd6e4ffff }}>
      <Text layout={{ padding: 12 }} style={{ background: 0xffffffff, cornerRadius: 6 }} gestureRecognizers={[gesture]}>Focus covered input</Text>
      <Text layout={{ marginTop: 12 }}>{result}</Text>
      <Text layout={{ marginTop: 12 }}>{settled}</Text>
      <Text layout={{ marginTop: 12 }}>{`Keyboard inset: ${inset}`}</Text>
      {done && <Text layout={{ marginTop: 12 }}>Check complete</Text>}
    </View>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  return (
    <NavigationContainer>
      <Tab.Navigator>
        <Tab.Screen name="Alpha" component={AlphaScreen} options={{ title: 'Alpha' }} />
        <Tab.Screen name="Beta" component={BetaScreen} options={{ title: 'Beta' }} />
      </Tab.Navigator>
    </NavigationContainer>
  )
}
