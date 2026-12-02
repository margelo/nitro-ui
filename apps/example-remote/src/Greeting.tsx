import { Image, TapGestureRecognizer, Text, View, useColorScheme } from 'nitro-ui-renderer'
import { useMemo, useState } from 'react'
import abel from './assets/Abel-Regular.ttf'
import landscape from './assets/landscape.png'

/** Uses the host's React state, renderer views, gestures and appearance, and the remote's own image and font. */
export default function Greeting() {
  const [taps, setTaps] = useState(0)
  const colorScheme = useColorScheme()
  const textColor = colorScheme === 'dark' ? 'white' : 'black'
  const tap = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => setTaps((count) => count + 1)
    return gesture
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
      <Image image={landscape} resizeMode="contain" layout={{ width: 160, aspectRatio: 1.6, marginBottom: 16 }} />
      <View
        style={{ background: 0x5b5bd6ff, cornerRadius: 16 }}
        layout={{ paddingHorizontal: 24, paddingVertical: 16, marginBottom: 16 }}
        gestureRecognizers={[tap]}
      >
        <Text fontSize={18} color="white">Tap me</Text>
      </View>
      <Text fontSize={22} color={textColor}>Hello from a remote bundle</Text>
      <Text font={abel} fontSize={22} color={textColor} layout={{ marginTop: 8 }}>In the remote's own font</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 8 }}>{`Tapped ${taps} times`}</Text>
    </View>
  )
}
