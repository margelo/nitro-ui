import { useEffect, useState } from 'react'
import { Appearance, Text, useColorScheme, View, type ColorSchemeName } from 'react-nitro-renderer'

export function AppearanceScreen() {
  const colorScheme = useColorScheme()
  const [changes, setChanges] = useState<ColorSchemeName[]>([])

  useEffect(() => {
    const subscription = Appearance.addOnColorSchemeChangedListener((next) => {
      setChanges((previous) => [...previous, next])
    })
    return subscription.remove
  }, [])

  const isDark = colorScheme === 'dark'
  const textColor = isDark ? 0xffffffff : 0x000000ff

  return (
    <View style={{ background: isDark ? 0x1c1c1eff : 0xf2f2f7ff }} layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={22} color={textColor}>{`useColorScheme(): '${colorScheme}'`}</Text>
      <Text fontSize={15} color={textColor} layout={{ marginTop: 12 }}>{`Appearance.getColorScheme(): '${Appearance.getColorScheme()}'`}</Text>
      <Text fontSize={15} color={textColor} layout={{ marginTop: 12 }}>{`Change events: ${changes.join(', ') || 'none'}`}</Text>
    </View>
  )
}
