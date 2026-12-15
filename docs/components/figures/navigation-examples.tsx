'use client'

import { useState } from 'react'
import { Action, Choices, ComponentExample, SplitExample, type SplitColumn } from './component-example'
import { PostureChoices, type DuoPosture } from './duo-frame'
import styles from './component-example.module.css'

export function NavigationContainerExample() {
  const [detail, setDetail] = useState(false)
  const routes = detail ? 'Notes → Editor' : 'Notes'
  const code = `<NavigationContainer
  onStateChange={syncRoutes}
>
  <NotebookStack />
</NavigationContainer>`
  return (
    <ComponentExample
      name="NavigationContainer"
      title={detail ? 'Editor' : 'Notes'}
      caption="Open the editor and return. The container observes the route stack on both changes."
      code={code}
      highlight="onStateChange"
    >
      <div className={styles.card}><small>Routes in the root stack</small><output className={styles.output}>{routes}</output></div>
      <Action onClick={() => setDetail(!detail)}>{detail ? 'Back to notes' : 'Open editor'}</Action>
    </ComponentExample>
  )
}

const stack = ['Shelf', 'Coast', 'River walk'] as const
export function StackNavigatorExample() {
  const [depth, setDepth] = useState<0 | 1 | 2>(0)
  const title = stack[depth]
  const code = `<Stack.Navigator
  initialRouteName="Shelf">
  <Stack.Screen name="Shelf"
    component={Shelf} />
  <Stack.Screen name="Book"
    component={Book} />
  <Stack.Screen name="Note"
    component={Note} />
</Stack.Navigator>`
  const route = ['Shelf', 'Book', 'Note'][depth]
  return (
    <ComponentExample
      name="Stack.Navigator"
      title={title}
      caption="Open a book, then a note. Go back one screen at a time to unwind the stack."
      code={code}
      highlight={`name="${route}"`}
    >
      <div className={styles.card}><small>Screen stack</small><strong>{stack.slice(0, depth + 1).join(' → ')}</strong></div>
      {depth === 0 && <Action onClick={() => setDepth(1)}>Open Coast</Action>}
      {depth === 1 && <Action onClick={() => setDepth(2)}>Read River walk</Action>}
      {depth > 0 && <Action onClick={() => setDepth(depth === 2 ? 1 : 0)}>Back</Action>}
    </ComponentExample>
  )
}

export function StackScreenExample() {
  const [title, setTitle] = useState<string>()
  const code = `<Stack.Screen name="Note"
  component={Note}
  options={({ route }) => ({
    title: route.params.title,
  })}
/>`
  return (
    <ComponentExample
      name="Stack.Screen"
      title={title ?? 'Field notes'}
      caption="Open either note. Both use the same screen registration, and the route parameter supplies its title."
      code={code}
      highlight="route.params.title"
    >
      {title === undefined ? (
        <>
          <Action onClick={() => setTitle('River walk')}>River walk</Action>
          <Action onClick={() => setTitle('Old mill')}>Old mill</Action>
        </>
      ) : (
        <>
          <div className={styles.card}><small>route.params.title</small><output className={styles.output}>{title}</output></div>
          <Action onClick={() => setTitle(undefined)}>Back to notes</Action>
        </>
      )}
    </ComponentExample>
  )
}

export function StackGroupExample() {
  const [account, setAccount] = useState<'Personal' | 'Work'>('Personal')
  const [editing, setEditing] = useState(false)
  function switchAccount(next: typeof account) {
    if (account === next) return
    setAccount(next)
    setEditing(false)
  }
  const code = `<Stack.Group
  navigationKey="${account}"
>
  <Stack.Screen name="Notes"
    component={Notes} />
  <Stack.Screen name="Editor"
    component={Editor} />
</Stack.Group>`
  return (
    <ComponentExample
      name="Stack.Group"
      title={editing ? 'Editor' : 'Notes'}
      caption="Open the editor, then switch accounts. Changing the group key starts the new account on Notes."
      code={code}
      highlight="navigationKey"
    >
      <Choices label="Account" options={['Personal', 'Work']} value={account} onChange={switchAccount} />
      <div className={styles.card}><small>{account} notebook</small><strong>{editing ? 'Editing a note' : 'My notes'}</strong></div>
      <Action onClick={() => setEditing(!editing)}>{editing ? 'Back to notes' : 'Open editor'}</Action>
    </ComponentExample>
  )
}

const splitNotes = [
  { title: 'River walk', place: 'Riverside · 3.2 km', text: 'Mist on the weir before eight. Two herons by the mill race.' },
  { title: 'Old mill', place: 'Mill lane · 1.8 km', text: 'The wheel turns again. Flour dust on the steps.' },
  { title: 'Willow bridge', place: 'Wetlands · 4.1 km', text: 'Water high after the rain. Path closed past the second gate.' },
] as const
type SplitNote = typeof splitNotes[number]

function NoteList({ selected, open }: { selected?: SplitNote; open: (note: SplitNote) => void }) {
  return (
    <ul className={styles.notes}>
      {splitNotes.map(note => (
        <li key={note.title}>
          <button type="button" className={styles.noteRow} aria-current={note === selected} onClick={() => open(note)}>
            <span className={styles.notebook} aria-hidden="true" />
            <span>
              <strong>{note.title}</strong>
              <small>{note.place}</small>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function SplitNavigatorExample() {
  const [posture, setPosture] = useState<DuoPosture>('closed')
  const [note, setNote] = useState<SplitNote>()
  const code = `<Split.Navigator
  placeholder={<Empty />}>
  <Split.Screen name="Notes"
    component={Notes} />
  <Split.Screen name="Note"
    component={Note} />
</Split.Navigator>`

  let detail: SplitColumn | undefined
  if (note !== undefined) {
    const back = posture === 'closed' ? { title: 'Notes', onPress: () => setNote(undefined) } : undefined
    detail = { title: note.title, back, children: <div className={styles.card}><small>{note.place}</small><p>{note.text}</p></div> }
  }

  let highlight: string
  if (posture === 'open' && note === undefined) {
    highlight = 'placeholder'
  } else if (note === undefined) {
    highlight = 'name="Notes"'
  } else {
    highlight = 'name="Note"'
  }

  return (
    <SplitExample
      name="Split.Navigator"
      caption="Open a note, then open the iPhone Duo. Open, the notes stay beside the note. Closed, one screen shows at a time."
      code={code}
      highlight={highlight}
      posture={posture}
      controls={<PostureChoices value={posture} onChange={setPosture} />}
      sidebar={{ title: 'Notes', children: <NoteList selected={note} open={setNote} /> }}
      detail={detail}
      placeholder="Select a note"
    />
  )
}

export function SplitScreenExample() {
  const [note, setNote] = useState<SplitNote>()
  const [info, setInfo] = useState(false)
  const code = `navigation.showDetail(
  'Note',
  { title: 'River walk' },
)
navigation.push('Info')`

  function show(next: SplitNote) {
    setNote(next)
    setInfo(false)
  }

  let detail: SplitColumn | undefined
  if (note !== undefined && info) {
    const back = { title: note.title, onPress: () => setInfo(false) }
    detail = { title: 'Info', back, children: <div className={styles.card}><small>Detail stack</small><strong>{note.title} → Info</strong></div> }
  } else if (note !== undefined) {
    detail = {
      title: note.title,
      children: (
        <>
          <div className={styles.card}><small>{note.place}</small><p>{note.text}</p></div>
          <Action onClick={() => setInfo(true)}>Push its info</Action>
        </>
      ),
    }
  }

  return (
    <SplitExample
      name="Split.Screen"
      caption="Open a note, push its info, then open another note. Showing a detail closes what was open beside the sidebar."
      code={code}
      highlight={info ? 'push' : 'showDetail'}
      posture="open"
      sidebar={{ title: 'Notes', children: <NoteList selected={note} open={show} /> }}
      detail={detail}
      placeholder="Select a note"
    />
  )
}

interface TabBarProps<T extends string> {
  names: readonly T[]
  active: T
  select: (tab: T) => void
  inboxBadge?: number
}

function TabBar<T extends string>({ names, active, select, inboxBadge = 0 }: TabBarProps<T>) {
  return (
    <div role="group" aria-label="Bottom tabs" className={styles.tabs}>
      {names.map(name => (
        <button type="button" key={name} onClick={() => select(name)} aria-pressed={name === active}>
          {name}{name === 'Inbox' && inboxBadge > 0 && <span className={styles.badge}>{inboxBadge}</span>}
        </button>
      ))}
    </div>
  )
}

export function TabNavigatorExample() {
  const [tab, setTab] = useState<'Notes' | 'Places'>('Notes')
  const code = `<Tab.Navigator
  initialRouteName="Notes">
  <Tab.Screen name="Notes"
    component={Notes} />
  <Tab.Screen name="Places"
    component={Places} />
</Tab.Navigator>`
  return (
    <ComponentExample
      name="Tab.Navigator"
      title={tab}
      caption="Use the bottom bar to switch between two top-level destinations."
      code={code}
      highlight={`name="${tab}"`}
    >
      <div className={styles.card}>
        <small>{tab === 'Notes' ? 'Latest entry' : 'Saved place'}</small>
        <strong className={styles.story}>{tab === 'Notes' ? 'A morning at the mill' : 'Willow bridge'}</strong>
      </div>
      <TabBar names={['Notes', 'Places']} active={tab} select={setTab} />
    </ComponentExample>
  )
}

export function TabScreenExample() {
  const [tab, setTab] = useState<'Inbox' | 'Archive'>('Inbox')
  const [unread, setUnread] = useState(3)
  const code = `<Tab.Screen name="Inbox"
  component={Inbox}
  options={{
    title: 'Inbox',
    tabBarBadge: ${unread === 0 ? 'undefined' : unread},
  }}
/>`
  return (
    <ComponentExample
      name="Tab.Screen"
      title={tab}
      caption="Read messages to update the badge on the Inbox tab. The badge disappears when the inbox is empty."
      code={code}
      highlight="tabBarBadge"
    >
      {tab === 'Inbox' ? (
        <>
          <p>{unread} unread messages</p>
          {unread > 0
            ? <Action onClick={() => setUnread(unread - 1)}>Read a message</Action>
            : <Action onClick={() => setUnread(3)}>Start again</Action>}
        </>
      ) : <p>{3 - unread} read messages</p>}
      <TabBar names={['Inbox', 'Archive']} active={tab} select={setTab} inboxBadge={unread} />
    </ComponentExample>
  )
}

export function TabGroupExample() {
  const [tab, setTab] = useState<'Notes' | 'Map' | 'Inbox'>('Notes')
  const [inboxMounted, setInboxMounted] = useState(false)
  function select(next: typeof tab) {
    setTab(next)
    if (next === 'Inbox') setInboxMounted(true)
  }
  const code = `<Tab.Group screenOptions={{
  lazy: false,
}}>
  <Tab.Screen name="Notes"
    component={Notes} />
  <Tab.Screen name="Map"
    component={MapScreen} />
</Tab.Group>
<Tab.Screen name="Inbox"
  component={Inbox} />`
  return (
    <ComponentExample
      name="Tab.Group"
      title={tab}
      caption="Notes and Map mount together. Open Inbox to mount the tab outside the group, then switch away to see that it stays mounted."
      code={code}
      highlight={tab === 'Inbox' ? 'name="Inbox"' : 'lazy:'}
    >
      <div className={styles.card}>
        <small>Mounted screens</small>
        <span>Notes · mounted</span>
        <span>Map · mounted</span>
        <span>Inbox · {inboxMounted ? 'mounted' : 'waiting'}</span>
      </div>
      <TabBar names={['Notes', 'Map', 'Inbox']} active={tab} select={select} />
    </ComponentExample>
  )
}
