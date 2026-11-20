'use client'

import { createContext, useContext, useState } from 'react'
import { Action, Choices, ComponentExample } from './component-example'
import styles from './component-example.module.css'

const stops = ['Station garden', 'Orchard gate', 'Willow bridge', 'Old mill', 'Riverside path', 'North meadow', 'Hilltop bench', 'Lake shore']

export function ViewExample() {
  const [direction, setDirection] = useState<'row' | 'column'>('row')
  const code = `<View layout={{
  flexDirection: '${direction}',
}}>
  <Book title="Coast" />
  <Book title="Meadow" />
</View>`
  return (
    <ComponentExample
      name="View"
      title="Bookshelf"
      caption="Change the layout direction to arrange the same two books side by side or one above the other."
      code={code}
      highlight="flexDirection"
    >
      <Choices label="Layout direction" options={['row', 'column']} value={direction} onChange={setDirection} />
      <div className={styles.books} style={{ flexDirection: direction }}>
        <span className={styles.book}>Coast</span><span className={styles.book}>Meadow</span>
      </div>
    </ComponentExample>
  )
}

export function TextExample() {
  const [limit, setLimit] = useState<'1 line' | '3 lines'>('1 line')
  const lines = limit === '1 line' ? 1 : 3
  const code = `<Text
  numberOfLines={${lines}}
  ellipsizeMode="tail"
>
  {headline}
</Text>`
  return (
    <ComponentExample
      name="Text"
      title="Today's edition"
      caption="Change the line limit to see where the headline wraps and truncates."
      code={code}
      highlight="numberOfLines"
    >
      <Choices label="Line limit" options={['1 line', '3 lines']} value={limit} onChange={setLimit} />
      <article className={styles.card}>
        <small>Trail journal</small>
        <p className={`${styles.story} ${styles.clamp}`} style={{ WebkitLineClamp: lines }}>The long way home through the orchard and across Willow Bridge</p>
      </article>
    </ComponentExample>
  )
}

export function TextInputExample() {
  const [note, setNote] = useState('Meet at the bridge.')
  const code = `<TextInput
  multiline
  defaultValue={initialNote}
  onTextChanged={({ text }) =>
    setNote(text)}
/>
<Text>{note}</Text>`
  return (
    <ComponentExample
      name="TextInput"
      title="Field note"
      caption="Edit the note. The preview below follows each text change."
      code={code}
      highlight="onTextChanged"
    >
      <textarea aria-label="Note text" value={note} onChange={event => setNote(event.currentTarget.value)} />
      <div className={styles.card}><small>Preview</small><p className={styles.notePreview}>{note}</p></div>
    </ComponentExample>
  )
}

export function ImageExample() {
  const [mode, setMode] = useState<'cover' | 'contain'>('cover')
  const code = `<Image
  image={landscape}
  resizeMode="${mode}"
  layout={{
    width: 240, height: 200,
  }}
/>`
  return (
    <ComponentExample
      name="Image"
      title="Landscape"
      caption="Switch resize modes and watch what happens to the edges of the same landscape."
      code={code}
      highlight="resizeMode"
    >
      <Choices label="Resize mode" options={['cover', 'contain']} value={mode} onChange={setMode} />
      <img className={styles.image} src="/demos/landscape.jpg" alt="Two mountain peaks and a sun" style={{ objectFit: mode }} />
    </ComponentExample>
  )
}

function Itinerary({ padding = 0 }: { padding?: number }) {
  return (
    <div className={styles.viewport} role="region" aria-label="Scrollable trail stops" tabIndex={0}>
      <div style={{ padding: padding }}>{stops.map(stop => <p key={stop} className={styles.row}>{stop}</p>)}</div>
    </div>
  )
}

export function ScrollViewExample() {
  const code = `<View layout={{ flex: 1 }}>
  <Text>Trail itinerary</Text>
  <ScrollView>
    <ScrollViewContent>
      {stops}
    </ScrollViewContent>
  </ScrollView>
</View>`
  return (
    <ComponentExample
      name="ScrollView"
      title="Trail itinerary"
      caption="Scroll the stops inside the phone. The itinerary title stays in place."
      code={code}
      highlight="<ScrollView>"
    >
      <Itinerary />
    </ComponentExample>
  )
}

export function ScrollViewContentExample() {
  const [spacing, setSpacing] = useState<'Compact' | 'Inset'>('Compact')
  const padding = spacing === 'Compact' ? 0 : 20
  const code = `<ScrollView>
  <ScrollViewContent
    layout={{ padding: ${padding} }}
  >
    {stops}
  </ScrollViewContent>
</ScrollView>`
  return (
    <ComponentExample
      name="ScrollViewContent"
      title="Trail itinerary"
      caption="Add an inset, then scroll. The padding travels with the contents of the viewport."
      code={code}
      highlight="padding"
    >
      <Choices label="Content padding" options={['Compact', 'Inset']} value={spacing} onChange={setSpacing} />
      <Itinerary padding={padding} />
    </ComponentExample>
  )
}

const cellHeight = 38
const visibleRows = 4
const cellCount = visibleRows + 1
const trips = Array.from({ length: 12 }, (_, index) => index + 1)
const archive = trips.flatMap(trip => stops.map(stop => ({ title: stop, trip: trip })))

export function ListExample() {
  const [notes, setNotes] = useState(archive)
  const [first, setFirst] = useState(0)
  const [highlight, setHighlight] = useState('renderers')
  const rows = notes.slice(first, first + cellCount)

  function scroll(offset: number) {
    const start = Math.floor(offset / cellHeight)
    const lastStart = notes.length - cellCount
    const bounded = Math.max(start, 0)
    const next = Math.min(bounded, lastStart)
    setFirst(next)
    setHighlight('renderers')
  }

  function moveLastToFirst() {
    const last = notes.slice(-1)
    const rest = notes.slice(0, -1)
    setNotes([...last, ...rest])
    setHighlight('moveItem')
  }

  const code = `<List
  dataSource={notes}
  renderers={renderers}
/>

// Move the last row to the top.
const last = notes.itemCount - 1
notes.moveItem(last, 0)`
  return (
    <ComponentExample
      name="List"
      title="Trail archive"
      caption="Scroll through the archive and watch the same five cells display different entries. Move the last note to the top to change the reading order."
      code={code}
      highlight={highlight}
    >
      <Action onClick={moveLastToFirst}>Move last to first</Action>
      <div className={styles.viewport} style={{ height: visibleRows * cellHeight }} role="region" aria-label="Trail archive" tabIndex={0}
        onScroll={event => scroll(event.currentTarget.scrollTop)}>
        <div role="list" className={styles.archive} style={{ height: notes.length * cellHeight }}>
          {rows.map((note, index) => {
            const position = first + index
            const slot = position % cellCount
            return (
              <div role="listitem" key={slot} aria-posinset={position + 1} aria-setsize={notes.length}
                className={styles.cell} style={{ top: position * cellHeight, height: cellHeight }}>
                <strong>{note.title}</strong>
                <small>Trip {note.trip} · Cell {slot + 1}</small>
              </div>
            )
          })}
        </div>
      </div>
      <output className={styles.output}>{notes.length} entries · {cellCount} preview cells</output>
    </ComponentExample>
  )
}

export function MaskedViewExample() {
  const [word, setWord] = useState<'Alps' | 'Lake'>('Alps')
  const code = `<MaskedView
  maskElement={
    <Text fontSize={44}>
      ${word}
    </Text>
  }
>
  <Image image={landscape}
    layout={{ flex: 1 }} />
</MaskedView>`
  return (
    <ComponentExample
      name="MaskedView"
      title="Postcard"
      caption="Choose a word to change the mask. Only the image inside the letters shows through."
      code={code}
      highlight={word}
    >
      <div className={styles.maskStage}><span className={styles.wordMask}>{word}</span></div>
      <Choices label="Text mask" options={['Alps', 'Lake']} value={word} onChange={setWord} />
    </ComponentExample>
  )
}

export function NativeMaskedViewExample() {
  const [shape, setShape] = useState<'Square' | 'Circle'>('Circle')
  const radius = shape === 'Square' ? 0 : 40
  const code = `<NativeMaskedView>
  <View layout={maskFrame}
    isUserInteractionEnabled={false}
    style={{ background: black,
      cornerRadius: ${radius} }} />
  <Image image={landscape}
    layout={{ flex: 1 }} />
</NativeMaskedView>`
  return (
    <ComponentExample
      name="NativeMaskedView"
      title="Photo cutout"
      caption="Change the corners of the first child. Its alpha determines which parts of the image remain visible."
      code={code}
      highlight="cornerRadius"
    >
      <div className={styles.maskStage}><div role="img" aria-label={`${shape} landscape cutout`} className={styles.roundMask} style={{ borderRadius: radius === 0 ? 0 : '50%' }} /></div>
      <Choices label="Mask shape" options={['Square', 'Circle']} value={shape} onChange={setShape} />
    </ComponentExample>
  )
}

const PreviewHost = createContext('App')

function HostReadout() {
  const host = useContext(PreviewHost)
  return <div className={styles.card}><small>Nearest controller</small><strong className={styles.story}>{host}</strong></div>
}

export function ViewControllerContextExample() {
  const [host, setHost] = useState<'App' | 'Notebook'>('App')
  const controller = host === 'App' ? 'appController' : 'notebookController'
  const code = `<ViewControllerContext.Provider
  value={${controller}}
>
  <HostReadout />
</ViewControllerContext.Provider>

// Inside HostReadout:
const host = useRootContext()`
  return (
    <ComponentExample
      name="ViewControllerContext"
      title="Screen host"
      caption="Switch the host of the same readout. It reads the controller supplied by its nearest provider."
      code={code}
      highlight="value="
    >
      <Choices label="Screen host" options={['App', 'Notebook']} value={host} onChange={setHost} />
      <PreviewHost.Provider value={host}><HostReadout /></PreviewHost.Provider>
    </ComponentExample>
  )
}
