import { useEffect, useState } from 'react'
import { Appearance, TapGestureRecognizer, useColorScheme, View, type ColorSchemeName, type ColorSchemeOverride } from 'react-nitro-renderer'
import { Text } from './Text'

export function AppearanceScreen() {
  const colorScheme = useColorScheme()
  const [changes, setChanges] = useState<ColorSchemeName[]>([])

  useEffect(() => {
    const subscription = Appearance.addOnColorSchemeChangedListener((next) => {
      setChanges((previous) => [...previous, next])
    })
    return subscription.remove
  }, [])

  return (
    <View layout={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text fontSize={22}>{`useColorScheme(): '${colorScheme}'`}</Text>
      <Text fontSize={15} layout={{ marginTop: 12 }}>{`Appearance.getColorScheme(): '${Appearance.getColorScheme()}'`}</Text>
      <Text fontSize={15} layout={{ marginTop: 12 }}>{`Change events: ${changes.join(', ') || 'none'}`}</Text>
      <SetColorSchemeButton colorScheme="light" />
      <SetColorSchemeButton colorScheme="dark" />
      <SetColorSchemeButton colorScheme="auto" />
    </View>
  )
}

function SetColorSchemeButton({ colorScheme }: { colorScheme: ColorSchemeOverride }) {
  return (
    <Text
      fontSize={17}
      layout={{ marginTop: 20 }}
      gestureRecognizers={() => {
        const gesture = new TapGestureRecognizer()
        gesture.onTap = () => Appearance.setColorScheme(colorScheme)
        return [gesture]
      }}
    >
      {`setColorScheme('${colorScheme}')`}
    </Text>
  )
}
