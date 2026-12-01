import { useCallback, useState } from 'react'
import {
  GestureRecognizerState,
  PanGestureRecognizer,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  View,
  type ViewSpec,
} from 'nitro-ui-renderer'
import { Text } from './Text'

const rows = Array.from({ length: 30 }, (_, index) => index + 1)

/** A pan inside a scroll view, with `simultaneousWithScrolling` switchable to compare both behaviors. */
export function GesturesScreen() {
  const [simultaneous, setSimultaneous] = useState(true)
  const [status, setStatus] = useState('Drag the box')

  const attachPan = useCallback((view: ViewSpec) => {
    const pan = new PanGestureRecognizer()
    pan.simultaneousWithScrolling = simultaneous
    pan.onPan = (recognizer) => {
      const { x } = recognizer.translation(view)
      const state = recognizer.state
      const finished = state === GestureRecognizerState.Ended || state === GestureRecognizerState.Cancelled
      view.setTranslation(finished ? 0 : x, 0, 0)
      setStatus(`${GestureRecognizerState[state] ?? 'Unknown'}, x: ${Math.round(x)}`)
    }
    return [pan]
  }, [simultaneous])

  const attachToggle = useCallback(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => setSimultaneous((value) => !value)
    return [tap]
  }, [])

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 20, gap: 12 }}>
        <Text
          layout={{ paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' }}
          style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 8 }}
          gestureRecognizers={attachToggle}
        >
          {`simultaneousWithScrolling: ${simultaneous}`}
        </Text>
        <Text fontSize={13} color="gray">
          {simultaneous ? 'Dragging the box also scrolls the page.' : 'Dragging the box takes the touch from the page.'}
        </Text>
        <Text>{status}</Text>
        <View
          layout={{ height: 200, justifyContent: 'center', alignItems: 'center' }}
          style={{ background: 0xff9500ff, cornerRadius: 12 }}
          gestureRecognizers={attachPan}
        >
          <Text color="black">Pan me</Text>
        </View>
        {rows.map((row) => (
          <View key={row} layout={{ height: 44, justifyContent: 'center', paddingHorizontal: 12 }} style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 8 }}>
            <Text>{`Row ${row}`}</Text>
          </View>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}

