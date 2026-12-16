import { useLayoutEffect } from 'react'
import { LiquidGlassView, Text, View, useSafeAreaInsets } from 'nitro-ui-renderer'

const RED = '#ff0000'

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 16 }} style={{ background: '#ffffff' }}>
      <Text layout={{ marginBottom: 12 }}>Glass color test ready</Text>
      <Text layout={{ marginBottom: 16 }} style={{ color: RED, fontSize: 20 }}>REFERENCE RED OUTSIDE GLASS</Text>
      <View layout={{ padding: 24 }} style={{ background: '#1e90ff', cornerRadius: 16 }}>
        <View layout={{ height: 40, marginBottom: 8 }} style={{ background: '#ffd700', cornerRadius: 8 }} />
        <LiquidGlassView layout={{ padding: 16 }} style={{ cornerRadius: 20 }}>
          <Text layout={{ marginBottom: 12 }} style={{ color: RED, fontSize: 20 }}>DEFAULT RENDERER RED IN GLASS</Text>
          <Text iosRenderer="core-text" style={{ color: RED, fontSize: 20 }}>CORE TEXT RED IN GLASS</Text>
        </LiquidGlassView>
        <View layout={{ height: 40, marginTop: 8 }} style={{ background: '#32cd32', cornerRadius: 8 }} />
      </View>
    </View>
  )
}
