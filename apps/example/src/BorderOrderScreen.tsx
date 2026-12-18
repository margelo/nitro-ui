import { ScrollView, ScrollViewContent, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { Text } from './Text'

type Corners = { name: string; radius: number; curve: 'circular' | 'continuous' }

const cases: Corners[] = [
  { name: 'Square', radius: 0, curve: 'circular' },
  { name: 'Rounded', radius: 12, curve: 'circular' },
  { name: 'Continuous', radius: 20, curve: 'continuous' },
]

function Box({ radius, curve, clip }: { radius: number; curve: 'circular' | 'continuous'; clip: boolean }) {
  return (
    <View
      layout={{ width: 96, height: 96, margin: 16, borderWidth: 4, overflow: clip ? 'hidden' : 'visible' }}
      style={{ background: '#ffffff', borderColor: '#d62828', cornerRadius: radius, cornerCurve: curve }}
    >
      {/* Opaque child over the top-left corner of the border. It has to cover the stroke. */}
      <View layout={{ position: 'absolute', top: -4, left: -4, width: 40, height: 40 }} style={{ background: '#1d3557', cornerRadius: 20 }} />
    </View>
  )
}

/** The navy badge sits on top of the red border, so no red line should cross it. */
export function BorderOrderScreen() {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView layout={{ flex: 1 }} contentInsetAdjustmentBehavior="never">
      <ScrollViewContent layout={{ paddingTop: insets.top, paddingHorizontal: 16, gap: 8 }}>
        <Text fontSize={20}>Border under children</Text>
        {cases.map(({ name, radius, curve }) => (
          <View key={name}>
            <Text fontSize={14}>{name}</Text>
            <View layout={{ flexDirection: 'row' }}>
              <Box radius={radius} curve={curve} clip={false} />
              <Box radius={radius} curve={curve} clip />
            </View>
          </View>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}
