import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import { List, ListDataSource, TapGestureRecognizer, View, useSafeAreaInsets, type ListItem, type ListRenderers } from 'nitro-ui-renderer'
import { Text } from './Text'

type RowTypes = { header: { title: string; tapped: string }; row: { title: string } }
const headers = [
  { key: 'h-A', title: 'Header A', tapped: 'Header A tapped', section: 'A' },
  { key: 'h-B', title: 'Header B', tapped: 'Header B tapped', section: 'B' },
  { key: 'h-C', title: 'Header C', tapped: 'Header C tapped', section: 'C' },
]
const rowsPerSection = 20

function makeItems(): ListItem<RowTypes>[] {
  const items: ListItem<RowTypes>[] = []
  for (const header of headers) {
    items.push({ key: header.key, type: 'header', data: { title: header.title, tapped: header.tapped } })
    for (let index = 0; index < rowsPerSection; index++) {
      items.push({ key: `${header.section}-${index}`, type: 'row', data: { title: `Row ${header.section}${index}` } })
    }
  }
  return items
}

const stickyItems = headers.map((header) => ({ type: 'header' as const, key: header.key }))

function useTap(onTap: () => void) {
  return useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return [gesture]
  }, [onTap])
}

function Header({ title, tapped, report }: { title: string; tapped: string; report: (value: string) => void }) {
  const onTap = useCallback(() => report(tapped), [report, tapped])
  const gestures = useTap(onTap)
  return (
    <View
      layout={{ height: 56, justifyContent: 'center', paddingHorizontal: 16 }}
      style={{ background: '#e5484d' }}
      gestureRecognizers={gestures}
    >
      <Text color="white">{title}</Text>
    </View>
  )
}

function Row({ title, report }: { title: string; report: (value: string) => void }) {
  const onTap = useCallback(() => report('Row tapped'), [report])
  const gestures = useTap(onTap)
  return (
    <View
      layout={{ height: 64, justifyContent: 'center', paddingHorizontal: 16, marginBottom: 1 }}
      style={{ background: '#0090ff' }}
      gestureRecognizers={gestures}
    >
      <Text color="white">{title}</Text>
    </View>
  )
}

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const gestures = useTap(onPress)
  return (
    <Text
      layout={{ padding: 10, marginRight: 8 }}
      style={{ background: 'rgba(120, 120, 128, 0.2)', cornerRadius: 6 }}
      gestureRecognizers={gestures}
    >
      {title}
    </Text>
  )
}

export function App({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, [onReady])
  const insets = useSafeAreaInsets()
  const [dataSource] = useState(() => {
    const source = new ListDataSource<RowTypes>()
    source.replaceData(makeItems())
    return source
  })
  const [lastTap, setLastTap] = useState('Nothing tapped yet')
  const [anchorKey, setAnchorKey] = useState<string | undefined>(undefined)
  const report = useCallback((value: string) => setLastTap(value), [])
  const renderers = useMemo<ListRenderers<RowTypes>>(() => ({
    header: ({ item }) => <Header title={item.data.title} tapped={item.data.tapped} report={report} />,
    row: ({ item }) => <Row title={item.data.title} report={report} />,
  }), [report])
  const jumpNear = useCallback(() => setAnchorKey('A-6'), [])
  const jumpFar = useCallback(() => setAnchorKey('A-14'), [])
  const anchor = anchorKey === undefined ? undefined : { type: 'row' as const, key: anchorKey, alignment: 0 }

  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
      <Text>Sticky tap probe</Text>
      <Text layout={{ marginVertical: 8 }}>{lastTap}</Text>
      <View layout={{ flexDirection: 'row', marginBottom: 8 }}>
        <Button title="Jump to A6" onPress={jumpNear} />
        <Button title="Jump to A14" onPress={jumpFar} />
      </View>
      <View layout={{ height: 360 }}>
        <List
          dataSource={dataSource}
          renderers={renderers}
          anchorItem={anchor}
          stickyItems={stickyItems}
          estimatedItemSize={64}
          layout={{ flex: 1 }}
        />
      </View>
    </View>
  )
}
