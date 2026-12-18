import { useMemo, useState, type ReactNode } from 'react'
import {
  Application,
  Image,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  View,
  useSafeAreaInsets,
  type BoxShadow,
  type CornerRadii,
} from 'nitro-ui-renderer'
import { Text } from './Text'
import landscape from './assets/images/landscape.jpg'

const leaf: CornerRadii = { topLeft: 40, topRight: 4, bottomRight: 40, bottomLeft: 0 }
const tab: CornerRadii = { topLeft: 28, topRight: 28, bottomRight: 6, bottomLeft: 6 }
const shadow: BoxShadow[] = [{ offsetX: 0, offsetY: 6, blurRadius: 14, color: '#00000055' }]

function Example(props: { title: string; children: ReactNode }) {
  return (
    <View layout={{ gap: 4 }}>
      <Text>{props.title}</Text>
      {props.children}
    </View>
  )
}

export function CornerRadiiScreen() {
  const insets = useSafeAreaInsets()
  const [uneven, setUneven] = useState(true)
  const toggle = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => setUneven(current => !current)
    return [gesture]
  }, [])
  const radii = (value: CornerRadii) => (uneven ? value : undefined)

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent
        layout={{ paddingTop: 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 12 }}
      >
        <View
          gestureRecognizers={toggle}
          layout={{ padding: 8, alignItems: 'center' }}
          style={{ background: 0x3d5afeff, cornerRadius: 12 }}
        >
          <Text color="white">{uneven ? 'Tap to use cornerRadius only' : 'Tap to use cornerRadii'}</Text>
        </View>

        <Example title="Fill and border">
          <View
            layout={{ height: 64, borderWidth: 4 }}
            style={{ background: 0xffd166ff, borderColor: 0x264653ff, cornerRadius: 16, cornerRadii: radii(leaf) }}
          />
        </Example>

        <Example title="Gradient and border">
          <View
            layout={{ height: 64, borderWidth: 2 }}
            style={{
              borderColor: 0x332244ff,
              cornerRadius: 16,
              cornerRadii: radii(tab),
              background: { type: 'linear-gradient', colors: [0x9360f0ff, 0xff6b6bff], start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
            }}
          />
        </Example>

        <Example title="overflow: 'hidden' with an image">
          <View
            layout={{ height: 100, overflow: 'hidden', borderWidth: 3 }}
            style={{ borderColor: 0x264653ff, cornerRadius: 16, cornerRadii: radii({ topLeft: 48, bottomRight: 48 }) }}
          >
            <Image image={landscape} resizeMode="cover" layout={{ flex: 1 }} />
          </View>
        </Example>

        <Example title="Circular and continuous curves">
          <View layout={{ flexDirection: 'row', gap: 16 }}>
            <View
              layout={{ flex: 1, height: 72 }}
              style={{ background: 0x2a9d8fff, cornerCurve: 'circular', cornerRadius: 16, cornerRadii: radii({ topLeft: 36, bottomRight: 36 }) }}
            />
            <View
              layout={{ flex: 1, height: 72 }}
              style={{ background: 0x2a9d8fff, cornerCurve: 'continuous', cornerRadius: 16, cornerRadii: radii({ topLeft: 36, bottomRight: 36 }) }}
            />
          </View>
        </Example>

        <Example title="Adjacent radii larger than the side">
          <View
            layout={{ height: 44 }}
            style={{ background: 0xe76f51ff, cornerRadius: 16, cornerRadii: radii({ topLeft: 80, bottomLeft: 80 }) }}
          />
        </Example>

        {Application.supportsShadows && (
          <Example title="Box shadow">
            <View
              layout={{ height: 48, marginBottom: 12 }}
              style={{ background: 'white', cornerRadius: 16, cornerRadii: radii(leaf), boxShadow: shadow }}
            />
          </Example>
        )}
      </ScrollViewContent>
    </ScrollView>
  )
}
