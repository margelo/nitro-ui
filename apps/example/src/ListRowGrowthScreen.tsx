import { useCallback, useMemo, useState } from 'react'
import { createListDataSource, List, type ListItem, type ListRenderers, TapGestureRecognizer, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { Text } from './Text'

// Repro for margelo/nitro-ui#1200. Built from reading the code, not run.
// Tap "Grow row 3" without scrolling and without touching the data source:
// row 3 (same key) should become taller and push row 4 down immediately.
// On iOS the row can keep its previous height instead.
type RowTypes = { row: { title: string } }
const items: readonly ListItem<RowTypes>[] = Array.from({ length: 30 }, (_, index) => ({
  key: `${index}`,
  type: 'row',
  data: { title: `Row ${index}` },
}))

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onPress
    return [gesture]
  }, [onPress])
  return (
    <Text layout={{ padding: 12, marginRight: 12 }} style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 6 }} gestureRecognizers={gestures}>
      {title}
    </Text>
  )
}

function createSource() {
  const source = createListDataSource<RowTypes>({
    isContentEqualByType: { row: (previous, next) => previous.data.title === next.data.title },
  })
  source.replaceData(items)
  return source
}

export function ListRowGrowthScreen() {
  const insets = useSafeAreaInsets()
  const [dataSource] = useState(createSource)
  const [extraLines, setExtraLines] = useState(0)
  const grow = useCallback(() => setExtraLines(value => value + 3), [])
  const reset = useCallback(() => setExtraLines(0), [])
  const renderers = useMemo<ListRenderers<RowTypes>>(() => ({
    row: ({ item }) => {
      const lines = item.key === '3' ? extraLines : 0
      return (
        <View layout={{ padding: 16 }} style={{ background: item.key === '3' ? 'rgba(255, 140, 0, 0.2)' : 'rgba(30, 110, 255, 0.12)' }}>
          <Text>{item.data.title}</Text>
          {Array.from({ length: lines }, (_, line) => <Text key={line}>{`Added line ${line + 1}`}</Text>)}
        </View>
      )
    },
  }), [extraLines])

  return (
    <View layout={{ flex: 1, paddingTop: insets.top }}>
      <View layout={{ padding: 16, flexDirection: 'row' }}>
        <Button title="Grow row 3" onPress={grow} />
        <Button title="Reset" onPress={reset} />
      </View>
      <List dataSource={dataSource} renderers={renderers} layout={{ flex: 1 }} />
    </View>
  )
}
