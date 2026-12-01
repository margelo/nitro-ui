import { useCallback, useRef, useState, type ReactNode } from 'react'
import {
  ScrollView,
  ScrollViewContent,
  Switch,
  TapGestureRecognizer,
  View,
  useSafeAreaInsets,
  type SwitchRef,
} from 'nitro-ui-renderer'
import { Text } from './Text'

function Example({ props, note, children }: { props: string; note: string; children: ReactNode }) {
  return (
    <View layout={{ marginTop: 20 }}>
      <Text fontSize={15}>{props}</Text>
      <Text fontSize={13} color="gray" layout={{ marginTop: 2, marginBottom: 8 }}>{note}</Text>
      {children}
    </View>
  )
}

function useTap(onTap: () => void) {
  return useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return [gesture]
  }, [onTap])
}

export function SwitchScreen() {
  const insets = useSafeAreaInsets()
  const [basic, setBasic] = useState(false)
  const [colored, setColored] = useState(true)
  const [rowTaps, setRowTaps] = useState(0)
  const [refOn, setRefOn] = useState(false)
  const [refReading, setRefReading] = useState('Tap to read the ref')
  const switchRef = useRef<SwitchRef>(null)

  const countRowTap = useCallback(() => { setRowTaps(count => count + 1) }, [])
  const readRef = useCallback(() => {
    const view = switchRef.current
    setRefReading(view === null ? 'Not mounted' : `ref.current.value is ${view.value}`)
  }, [])
  const rowTap = useTap(countRowTap)
  const refTap = useTap(readRef)

  return (
    <ScrollView layout={{ flex: 1 }} contentInsetAdjustmentBehavior="never">
      <ScrollViewContent layout={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}>
        <Text fontSize={13} color="gray">Each example lists the props it passes to Switch.</Text>

        <Example props="value, onValueChange" note={`Controlled by state. It is ${basic ? 'on' : 'off'}.`}>
          <Switch value={basic} onValueChange={setBasic} />
        </Example>

        <Example props="value={true}, no onValueChange" note="The parent never stores the toggle, so the switch moves back.">
          <Switch value={true} />
        </Example>

        <Example props="disabled" note="Dimmed and ignores touches, off and on.">
          <View layout={{ flexDirection: 'row', columnGap: 16 }}>
            <Switch value={false} disabled />
            <Switch value={true} disabled />
          </View>
        </Example>

        <Example props="disabled, inside a tappable row" note="Touches on the disabled switch still reach the row.">
          <View
            gestureRecognizers={rowTap}
            style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 10 }}
            layout={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 }}
          >
            <Text>{`Row taps: ${rowTaps}`}</Text>
            <Switch value={true} disabled />
          </View>
        </Example>

        <Example props="style={{ onTintColor, thumbColor }}" note="Track color while on, and thumb color in both states.">
          <Switch value={colored} onValueChange={setColored} style={{ onTintColor: '#34c759', thumbColor: 'white' }} />
        </Example>

        <Example props="ref" note="The ref exposes the native switch.">
          <View layout={{ flexDirection: 'row', alignItems: 'center', columnGap: 12 }}>
            <Switch ref={switchRef} value={refOn} onValueChange={setRefOn} />
            <Text gestureRecognizers={refTap} color="#2f7cf6" layout={{ paddingVertical: 8 }}>{refReading}</Text>
          </View>
        </Example>
      </ScrollViewContent>
    </ScrollView>
  )
}
