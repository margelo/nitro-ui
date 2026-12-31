import { useMemo } from 'react'
import { createSplitNavigator, useNavigation, useSplitView, type SplitNavigationProp } from 'nitro-ui-navigation'
import { ScrollView, ScrollViewContent, TapGestureRecognizer, View, useSafeAreaInsets } from 'nitro-ui-renderer'
import { Text } from './Text'

type SplitRoutes = {
  Notes: undefined
  Note: { title: string }
  NoteInfo: { title: string }
}

const Split = createSplitNavigator<SplitRoutes>()

const notes = ['River walk', 'Market list', 'Trip ideas', 'Reading notes']

function Row({ text, onTap }: { text: string; onTap: () => void }) {
  const tap = useMemo(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return gesture
  }, [onTap])

  return (
    <Text
      layout={{ paddingHorizontal: 10, paddingVertical: 12, margin: 10, overflow: 'hidden' }}
      style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 4, cornerCurve: 'continuous' }}
      gestureRecognizers={[tap]}
    >
      {text}
    </Text>
  )
}

function NotesScreen() {
  const navigation = useNavigation<SplitNavigationProp<SplitRoutes>>()
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingRight: insets.right, paddingBottom: insets.bottom, paddingLeft: insets.left }}>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {notes.map((title) => (
            <Row key={title} text={title} onTap={() => navigation.showDetail('Note', { title: title })} />
          ))}
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}

function NoteScreen({ route }: { route: { params: SplitRoutes['Note'] } }) {
  const navigation = useNavigation<SplitNavigationProp<SplitRoutes>>()
  const insets = useSafeAreaInsets()
  const { isCollapsed, displayMode, showSidebar, hideSidebar, isInspectorVisible, showInspector, hideInspector } = useSplitView()
  const { title } = route.params
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 20, paddingRight: insets.right + 20, paddingBottom: insets.bottom, paddingLeft: insets.left + 20 }}>
      <Text fontSize={22}>{title}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 8, marginBottom: 12 }}>
        {isCollapsed ? 'One stack: Back returns to the notes.' : 'Two columns: the notes stay beside this one.'}
      </Text>
      {/* Repro for #1203: open the details, switch to another tab and back, or narrow the window until the column is gone and widen it again. The details should still be open; if this reads closed, UIKit's transient didHide(.inspector) was treated as a user close. */}
      <Text fontSize={14} color="gray" layout={{ marginBottom: 12 }}>{`Inspector state (React): ${isInspectorVisible ? 'open' : 'closed'}`}</Text>
      <Row text="Push its info" onTap={() => navigation.push('NoteInfo', { title: title })} />
      <Row text={isInspectorVisible ? 'Hide its details' : 'Show its details'} onTap={isInspectorVisible ? hideInspector : showInspector} />
      {!isCollapsed && (
        <Row text={displayMode === 'detailOnly' ? 'Show the notes' : 'Hide the notes'} onTap={displayMode === 'detailOnly' ? showSidebar : hideSidebar} />
      )}
    </View>
  )
}

function NoteDetails({ title }: { title: string }) {
  const insets = useSafeAreaInsets()
  const { hideInspector } = useSplitView()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 20, paddingRight: insets.right + 20, paddingBottom: insets.bottom, paddingLeft: insets.left + 20 }}>
      <Text fontSize={17}>{title}</Text>
      <Text fontSize={14} color="gray" layout={{ marginTop: 8, marginBottom: 12 }}>4 paragraphs, edited today</Text>
      <Row text="Close" onTap={hideInspector} />
    </View>
  )
}

function NoteInfoScreen({ route }: { route: { params: SplitRoutes['NoteInfo'] } }) {
  const navigation = useNavigation<SplitNavigationProp<SplitRoutes>>()
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 20, paddingRight: insets.right + 20, paddingBottom: insets.bottom, paddingLeft: insets.left + 20 }}>
      <Text fontSize={22}>{`About ${route.params.title}`}</Text>
      <Row text="Back" onTap={() => navigation.goBack()} />
      <Row text="Close the note" onTap={() => navigation.popToTop()} />
    </View>
  )
}

function NoNote() {
  const insets = useSafeAreaInsets()
  return (
    <View layout={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingRight: insets.right, paddingLeft: insets.left }}>
      <Text fontSize={17} color="gray">Select a note</Text>
    </View>
  )
}

export function SplitViewScreen() {
  return (
    <Split.Navigator placeholder={<NoNote />}>
      <Split.Screen name="Notes" component={NotesScreen} />
      <Split.Screen
        name="Note"
        component={NoteScreen}
        options={({ route }) => ({
          title: route.params.title,
          inspector: <NoteDetails title={route.params.title} />,
          inspectorTitle: 'Details',
        })}
      />
      <Split.Screen name="NoteInfo" component={NoteInfoScreen} options={{ title: 'Info' }} />
    </Split.Navigator>
  )
}
