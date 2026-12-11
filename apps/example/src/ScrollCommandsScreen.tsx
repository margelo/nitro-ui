import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  List,
  ListDataSource,
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  View,
  useSafeAreaInsets,
  type ListItem,
  type ListRef,
  type ListRenderers,
  type ScrollEvent,
  type ScrollViewRef,
} from 'nitro-ui-renderer'
import { Text } from './Text'

type MessageTypes = { message: { text: string; mine: boolean } }

const initialMessageCount = 30

function createMessage(index: number): ListItem<MessageTypes> {
  const mine = index % 3 === 0
  const lines = index % 4 + 1
  const text = Array.from({ length: lines }, (_, line) => `Message ${index + 1}, line ${line + 1}`).join('\n')
  return { key: `${index}`, type: 'message', data: { text: text, mine: mine } }
}

const messageRenderers: ListRenderers<MessageTypes> = {
  message: ({ item }) => (
    <View layout={{ paddingVertical: 4, alignItems: item.data.mine ? 'flex-end' : 'flex-start' }}>
      <View
        layout={{ padding: 10, maxWidth: '80%' }}
        style={{ background: item.data.mine ? 'rgba(30, 110, 255, 0.22)' : 'rgba(120, 120, 128, 0.18)', cornerRadius: 12 }}
      >
        <Text>{item.data.text}</Text>
      </View>
    </View>
  ),
}

const pressedBackground = 'rgba(30, 110, 255, 0.6)'
const idleBackground = 'rgba(120, 120, 128, 0.16)'

/** Flashes when tapped, so a screen recording shows which button was used. */
function Button({ title, onPress }: { title: string; onPress: () => void }) {
  const [pressed, setPressed] = useState(false)
  const gestures = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      setPressed(true)
      setTimeout(() => setPressed(false), 600)
      onPress()
    }
    return [gesture]
  }, [onPress])
  return (
    <Text
      layout={{ paddingHorizontal: 10, paddingVertical: 8 }}
      style={{ background: pressed ? pressedBackground : idleBackground, cornerRadius: 6 }}
      gestureRecognizers={gestures}
    >
      {title}
    </Text>
  )
}

/**
 * Appends a row and scrolls to it in the same event, as a chat would for a new message.
 * The label shows how long the list took to start moving after `scrollToItem` was called.
 */
export function ListScrollToNewItemScreen() {
  const insets = useSafeAreaInsets()
  const listRef = useRef<ListRef<MessageTypes>>(null)
  const [dataSource] = useState(() => {
    const source = new ListDataSource<MessageTypes>()
    source.replaceData(Array.from({ length: initialMessageCount }, (_, index) => createMessage(index)))
    return source
  })
  const [animatedScroll, setAnimatedScroll] = useState(true)
  const [results, setResults] = useState<readonly string[]>([])
  const command = useRef<{ label: string; time: number } | undefined>(undefined)
  const commandCount = useRef(0)

  const onScroll = useCallback((_event: ScrollEvent) => {
    const pending = command.current
    if (pending === undefined) return
    command.current = undefined
    const elapsed = performance.now() - pending.time
    const result = `${pending.label}: ${elapsed.toFixed(0)} ms`
    // Keep the last few results on screen so a recording can be compared without pausing.
    setResults(previous => [...previous, result].slice(-4))
  }, [])

  const appendAndScroll = useCallback((animatedInsert: boolean) => {
    const item = createMessage(dataSource.itemCount)
    if (animatedInsert) {
      dataSource.insertItem(dataSource.itemCount, item)
    } else {
      const items = Array.from({ length: dataSource.itemCount }, (_, index) => dataSource.getItem(index))
      dataSource.replaceData([...items, item], false)
    }
    commandCount.current += 1
    const insertLabel = animatedInsert ? 'animated insert' : 'plain insert'
    const scrollLabel = animatedScroll ? 'animated scroll' : 'immediate scroll'
    command.current = { label: `${commandCount.current}. ${insertLabel}, ${scrollLabel}`, time: performance.now() }
    listRef.current?.scrollToItem({ type: 'message', key: item.key, alignment: 1, animated: animatedScroll })
  }, [dataSource, animatedScroll])
  const appendAnimated = useCallback(() => appendAndScroll(true), [appendAndScroll])
  const appendPlain = useCallback(() => appendAndScroll(false), [appendAndScroll])
  const toggleAnimatedScroll = useCallback(() => setAnimatedScroll(value => !value), [])
  const scrollToFirst = useCallback(() => {
    listRef.current?.scrollToItem({ type: 'message', key: '0', animated: false })
  }, [])

  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <View layout={{ padding: 12, gap: 8 }}>
        <View layout={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Append, animated insert" onPress={appendAnimated} />
          <Button title="Append, plain insert" onPress={appendPlain} />
        </View>
        <View layout={{ flexDirection: 'row', gap: 8 }}>
          <Button title={animatedScroll ? 'Scroll: animated' : 'Scroll: immediate'} onPress={toggleAnimatedScroll} />
          <Button title="Jump to first" onPress={scrollToFirst} />
        </View>
        <View layout={{ height: 100, overflow: 'hidden' }}>
          <Text fontSize={13}>Time from scrollToItem until the list starts scrolling:</Text>
          {results.map((result) => <Text key={result} fontSize={13} numberOfLines={1}>{result}</Text>)}
        </View>
      </View>
      <List
        ref={listRef}
        dataSource={dataSource}
        renderers={messageRenderers}
        onScroll={onScroll}
        contentPadding={{ top: 8, right: 12, bottom: insets.bottom + 12, left: 12 }}
        layout={{ flex: 1 }}
      />
    </View>
  )
}

const restoredOffset = 600
const restoreRowHeight = 100
const restoreRows = Array.from({ length: 20 }, (_, index) => index)

function RestoredScrollView() {
  const scrollRef = useRef<ScrollViewRef>(null)
  const [offset, setOffset] = useState<number | undefined>(undefined)
  // Runs in the commit that mounts the scroll view, before the first frame is drawn.
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ y: restoredOffset })
  }, [])
  const onScroll = useCallback((event: ScrollEvent) => setOffset(event.contentOffset.y), [])
  const offsetLabel = offset === undefined ? 'no scroll event yet' : `${offset.toFixed(0)}`
  return (
    <View layout={{ flex: 1 }}>
      <Text layout={{ paddingHorizontal: 12, paddingBottom: 8 }} fontSize={14}>
        {`Requested y ${restoredOffset} on mount. Reported offset: ${offsetLabel}`}
      </Text>
      <ScrollView ref={scrollRef} onScroll={onScroll} contentInsetAdjustmentBehavior="never" layout={{ flex: 1 }}>
        <ScrollViewContent>
          {restoreRows.map((row) => (
            <View
              key={row}
              layout={{ height: restoreRowHeight, justifyContent: 'center', paddingHorizontal: 12 }}
              style={{ background: row % 2 === 0 ? 'rgba(30, 110, 255, 0.12)' : 'rgba(255, 140, 0, 0.14)' }}
            >
              <Text>{`Row ${row}, starts at y ${row * restoreRowHeight}`}</Text>
            </View>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}

/**
 * Calls `scrollTo` from a layout effect when the scroll view mounts, as a screen that restores
 * a saved position would. Row 6 should be at the top right after mounting.
 */
export function ScrollRestoreOnMountScreen() {
  const insets = useSafeAreaInsets()
  const [mountCount, setMountCount] = useState(0)
  const remount = useCallback(() => setMountCount(count => count + 1), [])
  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View layout={{ padding: 12, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Button title="Mount again" onPress={remount} />
        <Text fontSize={14}>{`Mounted ${mountCount + 1} times`}</Text>
      </View>
      <RestoredScrollView key={mountCount} />
    </View>
  )
}
