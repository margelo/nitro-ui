import { useLayoutEffect, useState } from 'react'
import { ScrollView, ScrollViewContent } from 'nitro-ui-renderer'
import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { Text } from './Text'

const fruits = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry', 'Grape', 'Kiwi', 'Lemon', 'Mango', 'Orange', 'Peach', 'Pear', 'Plum', 'Raspberry', 'Strawberry', 'Watermelon']

type Order = 'az' | 'za'

/** Header buttons, a menu and a search field, set from the screen with setOptions. */
export function HeaderItemsScreen() {
  const navigation = useNavigation<StackNavigationProp<{ HeaderItems: undefined }>>()
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState<Order>('az')
  const [favorites, setFavorites] = useState(0)
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRightItems: [
        { label: 'Favorite', sfSymbol: 'star', onPress: () => setFavorites((count) => count + 1) },
        {
          label: 'Sort',
          sfSymbol: 'arrow.up.arrow.down',
          actions: [
            { label: 'A to Z', checked: order === 'az', onPress: () => setOrder('az') },
            { label: 'Z to A', checked: order === 'za', onPress: () => setOrder('za') },
            { label: 'Reset favorites', sfSymbol: 'trash', destructive: true, onPress: () => setFavorites(0) },
          ],
        },
      ],
      headerSearchBarOptions: { placeholder: 'Fruits', onChangeText: setQuery },
    })
  }, [navigation, order])
  const matches = fruits.filter((fruit) => fruit.toLowerCase().includes(query.toLowerCase()))
  const sorted = order === 'az' ? matches : matches.toReversed()
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16, gap: 12 }}>
        <Text fontSize={15} color="gray">{`Favorites: ${favorites}`}</Text>
        {sorted.map((fruit) => <Text key={fruit} fontSize={20}>{fruit}</Text>)}
      </ScrollViewContent>
    </ScrollView>
  )
}
