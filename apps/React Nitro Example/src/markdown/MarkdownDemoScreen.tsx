import { Markdown } from 'react-nitro-markdown'
import { ScrollView, ScrollViewContent, Text, View, useSafeAreaInsets } from 'react-nitro-renderer'
import { DemoButton } from './DemoButton'
import { demoColors } from './demoColors'
import { demoReply } from './demoReply'
import { useSimulatedReply } from './useSimulatedReply'

export function MarkdownDemoScreen() {
  const insets = useSafeAreaInsets()
  const reply = useSimulatedReply(demoReply)
  const streaming = reply.status === 'streaming'
  const incomplete = streaming || reply.status === 'paused'
  const startLabel = reply.status === 'idle' ? 'Stream reply' : 'Restart'
  const status = `${reply.status} · ${reply.count} / ${reply.total} characters`

  return (
    <View
      layout={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}
      style={{ backgroundColor: demoColors.screen }}
    >
      <View layout={{ flexDirection: 'row', padding: 16 }}>
        <DemoButton label={startLabel} onPress={reply.start} />
        {streaming ? <DemoButton label="Pause" onPress={reply.pause} /> : null}
        <DemoButton label="Show all" onPress={reply.showComplete} />
      </View>
      <Text layout={{ paddingHorizontal: 16, paddingBottom: 12 }}>{status}</Text>
      <ScrollView followBottom>
        <ScrollViewContent layout={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          <View
            layout={{ padding: 16, marginBottom: 20 }}
            style={{ backgroundColor: demoColors.userMessage, cornerRadius: 16 }}
          >
            <Markdown markdown={'**You**\n\nShow me what a streaming Markdown reply can look like.'} />
          </View>
          <View
            layout={{ padding: 16 }}
            style={{ backgroundColor: demoColors.assistantMessage, cornerRadius: 16 }}
          >
            <Markdown markdown={reply.markdown} streaming={incomplete} animateReveal />
          </View>
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
