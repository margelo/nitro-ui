import { useCallback, useState } from 'react'
import { LinearGradient, TapGestureRecognizer, Text, View, useSafeAreaInsets } from 'react-nitro-renderer'

export function LinearGradientScreen() {
  const insets = useSafeAreaInsets()
  const [horizontal, setHorizontal] = useState(true)
  const toggleDirection = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => setHorizontal(value => !value)
    return [gesture]
  }, [])
  const end = horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 }
  const direction = horizontal ? 'Horizontal' : 'Vertical'

  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 20, paddingHorizontal: 20 }}>
      <Text layout={{ marginBottom: 12 }}>Tap the gradient to change its direction.</Text>
      <LinearGradient
        colors={[0xffb347ff, 0xff6b6bff, 0x9360f0ff]}
        locations={[0, 0.35, 1]}
        start={{ x: 0, y: 0 }}
        end={end}
        layout={{ height: 180, borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        style={{ cornerRadius: 24, borderColor: 0x332244ff }}
        gestureRecognizers={toggleDirection}
      >
        <Text>{direction}</Text>
      </LinearGradient>
      <Text layout={{ marginTop: 24, marginBottom: 12 }}>Transparent colors reveal the background.</Text>
      <LinearGradient
        colors={[0x9360f000, 0x9360f0ff]}
        layout={{ height: 100 }}
        style={{ backgroundColor: 0xffd166ff, cornerRadius: 16 }}
      />
    </View>
  )
}
