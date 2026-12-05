import { render } from 'nitro-ui-harness'
import { List, Text, View, createListDataSource, type ListItem, type ListRenderers } from 'nitro-ui-renderer'
import type { DriveInteraction } from './interactionTypes'

type Rows = {
  message: { title: string; detail: string; status: string; height: number }
}

const renderers: ListRenderers<Rows> = {
  message({ item }) {
    return (
      <View layout={{ height: item.data.height, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}>
        <View layout={{ flex: 1 }}>
          <Text fontSize={13}>{item.data.title}</Text>
          <Text fontSize={11}>{item.data.detail}</Text>
        </View>
        <Text fontSize={11}>{item.data.status}</Text>
      </View>
    )
  },
}

export async function prepareListRebind(drive: DriveInteraction) {
  const rows: ListItem<Rows>[] = Array.from({ length: 192 }, (_, index) => ({
    type: 'message',
    key: String(index),
    data: {
      title: `List row ${index}`,
      detail: `Transfer ${index} from another project`,
      status: index % 2 === 0 ? 'Read' : 'Unread',
      height: 38 + (index % 4) * 4,
    },
  }))
  const source = createListDataSource<Rows>()
  source.replaceData(rows)
  const screen = (
    <View layout={{ flex: 1 }}>
      <View layout={{ padding: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text>Activity</Text>
        <Text>All transfers</Text>
      </View>
      <List dataSource={source} renderers={renderers} estimatedItemSize={44} />
    </View>
  )
  await render(screen)
  return {
    run: () => drive('list-rebind'),
    // The native driver verifies recycling and the row's rendered label after the scroll.
    verify: () => {},
  }
}
