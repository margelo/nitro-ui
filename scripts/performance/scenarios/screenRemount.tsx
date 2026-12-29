import { createRef, useMemo, useState, type RefObject } from 'react'
import { render } from 'nitro-ui-harness'
import { Text, View, type ViewDefinitionMap } from 'nitro-ui-renderer'

const rows = 300
const rounds = 8
const avatarStyle = { background: '#306080', cornerRadius: 20 }
const badgeStyle = { background: '#eeeeee', cornerRadius: 4 }
type Label = RefObject<ViewDefinitionMap['Text']['view'] | null>

function Avatar() {
  return <View layout={{ width: 40, height: 40 }} style={avatarStyle} />
}

function Badge({ count }: { count: number }) {
  const label = useMemo(() => String(count), [count])
  return (
    <View layout={{ padding: 4 }} style={badgeStyle}>
      <Text>{label}</Text>
    </View>
  )
}

function Row({ index, round, label }: { index: number; round: number; label: Label | undefined }) {
  const [selected] = useState(false)
  const title = useMemo(() => `Item ${index} of screen ${round}`, [index, round])
  const subtitle = useMemo(() => `Subtitle ${index}`, [index])
  return (
    <View layout={{ flexDirection: 'row', padding: 8, gap: 8, height: 56 }} style={{ opacity: selected ? 0.5 : 1 }}>
      <Avatar />
      <View layout={{ flexGrow: 1 }}>
        <Text ref={label}>{title}</Text>
        <Text>{subtitle}</Text>
      </View>
      <Badge count={index} />
    </View>
  )
}

export function Screen({ round, label }: { round: number; label: Label }) {
  const items = []
  for (let index = 0; index < rows; index++) {
    const ref = index === rows - 1 ? label : undefined
    items.push(<Row key={index} index={index} round={round} label={ref} />)
  }
  return <View>{items}</View>
}

export function verifyScreen(label: Label, round: number) {
  const view = label.current
  if (view === null || view.parent === undefined) throw new Error('Did not mount the last row')
  if (view.text !== `Item ${rows - 1} of screen ${round}`) throw new Error(`Unexpected label ${view.text}`)
}

export async function prepareScreenRemount() {
  const tree = await render(null)
  const label = createRef<ViewDefinitionMap['Text']['view']>()
  return {
    async run() {
      // A new key forces prop enumeration and native view creation on every pass.
      for (let round = 1; round <= rounds; round++) {
        await tree.rerender(<Screen key={round} round={round} label={label} />)
      }
    },
    verify() {
      verifyScreen(label, rounds)
    },
  }
}
