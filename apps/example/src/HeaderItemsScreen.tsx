import { useLayoutEffect, useState } from 'react'
import { Platform } from 'nitro-ui-core'
import { ScrollView, ScrollViewContent } from 'nitro-ui-renderer'
import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import starIcon from './assets/icons/star.svg'
import { Text } from './Text'

/** Header buttons set from the screen with setOptions. */
export function HeaderItemsScreen() {
  const navigation = useNavigation<StackNavigationProp<{ HeaderItems: undefined }>>()
  const [favorites, setFavorites] = useState(0)
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRightItems: [
        { type: 'button', label: 'Clear', disabled: favorites === 0, onPress: () => setFavorites(0) },
        {
          type: 'button',
          label: 'Favorite',
          icon: Platform.select({ ios: { sfSymbol: 'star' }, android: starIcon }),
          onPress: () => setFavorites((count) => count + 1),
        },
      ],
    })
  }, [navigation, favorites])
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        <Text fontSize={20}>{`Favorites: ${favorites}`}</Text>
      </ScrollViewContent>
    </ScrollView>
  )
}
