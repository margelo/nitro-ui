import 'nitro-ui-runtime'
import { Application, renderRoot, ScrollView, ScrollViewContent, Text, View, ViewController, Window, useSafeAreaInsets } from 'nitro-ui-renderer'

function Probe() {
  const insets = useSafeAreaInsets()
  return (
    <ScrollView layout={{ flex: 1 }} style={{ background: 0xffffffff }}>
      <ScrollViewContent layout={{ padding: 16, gap: 8, flexShrink: 0 }}>
        <Text>{`inset:${insets.top.toFixed(1)}`}</Text>
        {Array.from({ length: 40 }, (_, index) => (
          <View key={index} layout={{ height: 44, flexShrink: 0 }}>
            <Text>{`Probe row ${index}`}</Text>
          </View>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}

Application.registerRoot((scene) => {
  const controller = new ViewController()
  renderRoot(<Probe />, controller)
  return new Window(scene, controller)
})
