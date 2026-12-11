import 'nitro-ui-runtime'
import { useState } from 'react'
import { Application, renderRoot, Text, TextInput, View, ViewController, Window, useSafeAreaInsets } from 'nitro-ui-renderer'

if (__DEV__) throw new Error('Expected a Release build')

function CompositionScreen() {
  const insets = useSafeAreaInsets()
  const [textEvents, setTextEvents] = useState(0)
  const [selectionEvents, setSelectionEvents] = useState(0)
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 16, gap: 8 }}>
      <TextInput
        defaultValue="HANNO"
        onTextChanged={() => setTextEvents((count) => count + 1)}
        onSelectionChanged={() => setSelectionEvents((count) => count + 1)}
        layout={{ padding: 10 }}
      />
      {/* The native driver reads this label. */}
      <Text>{`text:${textEvents} selection:${selectionEvents}`}</Text>
    </View>
  )
}

Application.registerRoot((scene) => {
  const controller = new ViewController()
  renderRoot(<CompositionScreen />, controller)
  return new Window(scene, controller)
})
