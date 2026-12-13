import type * as Data from '../../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'
import type { JsPerformanceArea, JsPerformanceCase } from '../case'

type Types = { row: number }
type Module = typeof Data
type Row = Data.ListItem<Types>

function update(name: string, compare: boolean, modify: (rows: Row[]) => Row[]): JsPerformanceCase<Module> {
  return {
    extended: !compare || !name.startsWith('append'),
    name: name,
    calls: 60,
    prepare: (module) => {
      const first: Row[] = Array.from({ length: 10_000 }, (_, i) => ({ type: 'row', key: String(i), data: i, height: 24 }))
      const second = modify(first.slice())
      const source = new module.ListDataSource<Types>(compare ? { isContentEqualByType: { row: (a, b) => a.data === b.data } } : {})
      let alternate = false
      source.replaceData(first)
      return () => {
        alternate = !alternate
        const rows = alternate ? second : first
        source.replaceData(rows)
        if (source.itemCount !== rows.length || source.getItem(rows.length - 1) !== rows[rows.length - 1]) throw new Error('Unexpected last row')
      }
    },
  }
}

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-ui-renderer/src/components/List/ListDataSource.ts',
  cases: [
    update('append and trim a page of 100, no comparator', false, (rows) => rows.slice(0, -100)),
    update('append and trim a page of 100, comparator', true, (rows) => rows.slice(0, -100)),
    update('reverse last 100 with comparator', true, (rows) => rows.slice(0, -100).concat(rows.slice(-100).reverse())),
    update('reverse all with comparator', true, (rows) => rows.reverse()),
    update('replace every key', false, (rows) => rows.map((row) => ({ ...row, key: 'other-' + row.key }))),
    update('unchanged order with comparator', true, (rows) => rows),
  ],
}
export default area
