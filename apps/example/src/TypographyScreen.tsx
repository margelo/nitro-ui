import { useState } from 'react'
import { ScrollView, ScrollViewContent, Switch, View } from 'nitro-ui-renderer'
import { Text } from './Text'
import abel from './assets/fonts/Abel-Regular.ttf'

const preview = 'A custom font gives the same text a different voice.'
const longText = 'The quick brown fox jumps over the lazy dog. This sentence continues beyond the available space.'

export function TypographyScreen() {
  const [customFont, setCustomFont] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const font = customFont ? abel : undefined
  const numberOfLines = expanded ? 0 : 2

  return (
    <ScrollView layout={{ flex: 1 }} showsVerticalScrollIndicator={false}>
      <ScrollViewContent layout={{ padding: 20 }}>
        <Text fontSize={30} font={abel} layout={{ marginBottom: 16 }}>Typography</Text>
        <Text fontSize={14} color="gray" layout={{ marginTop: 12, marginBottom: 12 }}>Use the switches to change the font and line limit.</Text>
        <SwitchRow label="Bundled Abel font" value={customFont} onValueChange={setCustomFont} />
        <View style={{ background: 0xeef2ffff }} layout={{ padding: 16, marginBottom: 12 }}>
          <Text textAlign="center" font={font} fontSize={28} lineHeight={36} color={0x25315aff}>
            {preview}
          </Text>
        </View>
        <Text fontSize={14} color="gray" layout={{ marginTop: 12, marginBottom: 12 }}>The same text using the system font</Text>
        <Text fontSize={28} lineHeight={36}>{preview}</Text>
        <Text fontSize={14} color="gray" layout={{ marginTop: 12, marginBottom: 12 }}>One line, with an ellipsis</Text>
        <View layout={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Text font={abel} fontSize={22} numberOfLines={1} ellipsizeMode="tail" layout={{ maxWidth: '70%' }}>
            Alexandra from the Community Garden
          </Text>
          <Text fontSize={14} color="gray">2h</Text>
        </View>
        <Text fontSize={14} color="gray" layout={{ marginTop: 12, marginBottom: 12 }}>One line, clipped</Text>
        <Text font={abel} fontSize={22} numberOfLines={1} ellipsizeMode="clip">
          {longText}
        </Text>
        <SwitchRow label="Show every line" value={expanded} onValueChange={setExpanded} />
        <Text fontSize={22} lineHeight={30} numberOfLines={numberOfLines}>
          {longText}
        </Text>
      </ScrollViewContent>
    </ScrollView>
  )
}

function SwitchRow({ label, value, onValueChange }: { label: string; value: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <View layout={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Text>{label}</Text>
      <Switch value={value} onValueChange={onValueChange} />
    </View>
  )
}
