import { useCallback, useState } from 'react'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View } from 'react-nitro-renderer'

const preview = 'A custom font gives the same text a different voice.'
const longText = 'The quick brown fox jumps over the lazy dog. This sentence continues beyond the available space.'

export function TypographyScreen() {
  const [customFont, setCustomFont] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const fontFamily = customFont ? 'Abel-Regular' : undefined
  const numberOfLines = expanded ? 0 : 2

  const fontToggle = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => { setCustomFont(value => !value) }
    return [gesture]
  }, [])
  const linesToggle = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => { setExpanded(value => !value) }
    return [gesture]
  }, [])

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 20 }}>
        <Text fontSize={30} fontFamily="Abel-Regular" layout={{ marginBottom: 16 }}>Typography</Text>
        <Text fontSize={14} color={0x555555ff} layout={{ marginTop: 12, marginBottom: 12 }}>Tap the controls to change the font and line limit.</Text>
        <Text
          gestureRecognizers={fontToggle}
          color={0x254ecaff}
          layout={{ paddingVertical: 10 }}
        >
          {customFont ? 'Use system font' : 'Use bundled Abel font'}
        </Text>
        <View style={{ backgroundColor: 0xeef2ffff }} layout={{ padding: 16, marginBottom: 12 }}>
          <Text fontFamily={fontFamily} fontSize={28} lineHeight={36} color={0x25315aff}>
            {preview}
          </Text>
        </View>
        <Text fontSize={14} color={0x555555ff} layout={{ marginTop: 12, marginBottom: 12 }}>The same text using the system font</Text>
        <Text fontSize={28} lineHeight={36}>{preview}</Text>
        <Text fontSize={14} color={0x555555ff} layout={{ marginTop: 12, marginBottom: 12 }}>One line, with an ellipsis</Text>
        <Text fontFamily="Abel-Regular" fontSize={22} numberOfLines={1} ellipsizeMode="tail">
          {longText}
        </Text>
        <Text fontSize={14} color={0x555555ff} layout={{ marginTop: 12, marginBottom: 12 }}>One line, clipped</Text>
        <Text fontFamily="Abel-Regular" fontSize={22} numberOfLines={1} ellipsizeMode="clip">
          {longText}
        </Text>
        <Text
          gestureRecognizers={linesToggle}
          color={0x254ecaff}
          layout={{ paddingVertical: 10 }}
        >
          {expanded ? 'Limit to two lines' : 'Show every line'}
        </Text>
        <Text fontSize={22} lineHeight={30} numberOfLines={numberOfLines}>
          {longText}
        </Text>
      </ScrollViewContent>
    </ScrollView>
  )
}
