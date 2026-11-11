import { ScrollView, ScrollViewContent, Text, View } from 'react-nitro-renderer'

const preview = 'The quick brown fox jumps over the lazy dog.'

export function TypographyScreen() {
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 20 }}>
        <Text fontSize={30} layout={{ marginBottom: 16 }}>Typography</Text>
        <Text fontSize={14} color={0x555555ff} layout={{ marginTop: 12, marginBottom: 12 }}>Text size and color</Text>
        <View style={{ backgroundColor: 0xeef2ffff }} layout={{ padding: 16, marginBottom: 12 }}>
          <Text fontSize={28} fontWeight="regular" color={0x25315aff}>{preview}</Text>
        </View>
        <Text>{preview}</Text>
      </ScrollViewContent>
    </ScrollView>
  )
}
