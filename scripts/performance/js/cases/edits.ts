import type * as Data from '../../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'
import type { JsPerformanceArea, JsPerformanceCase } from '../case'

type Types = { row: number }
type Module = typeof Data
type Source = Data.ListDataSource<Types>

function item(key: string): Data.ListItem<Types> {
  return { type: 'row', key: key, data: 1, height: 24 }
}

function edits(count: number, name: string, operation: (source: Source, turn: number) => void, rows: number): JsPerformanceCase<Module> {
  return {
    extended: count !== 10000 || name !== 'move last to first',
    name: name + ', ' + count + ' rows',
    calls: Math.min(800_000, Math.ceil(rows / count)),
    prepare: (module) => {
      const source = new module.ListDataSource<Types>()
      source.replaceData(Array.from({ length: count }, (_, index) => item(String(index))))
      let turn = 0
      return () => {
        operation(source, ++turn)
      }
    },
  }
}

const area: JsPerformanceArea<Module> = {
  module: 'packages/nitro-ui-renderer/src/components/List/ListDataSource.ts',
  cases: [32, 1000, 10000].flatMap((count) => [
    edits(count, 'append and remove', (source, turn) => {
      source.insertItem(count, item('temp-' + turn))
      source.removeItem(count)
    }, 3_000_000),
    edits(count, 'replace one key', (source, turn) => {
      source.updateItem(0, item('temp-' + turn))
    }, 4_000_000),
    edits(count, 'unchanged key', (source) => {
      source.updateItem(0, item('0'))
    }, 30_000_000),
    {
      extended: true,
      name: 'edit with subscriber, ' + count + ' rows',
      calls: Math.min(600_000, Math.ceil(30_000_000 / count)),
      prepare: (module) => {
        const source = new module.ListDataSource<Types>()
        source.replaceData(Array.from({ length: count }, (_, index) => item(String(index))))
        let observed = 0
        source.subscribe((snapshot) => {
          const first = snapshot.entries[0]
          if (first === undefined) throw new Error('Empty list')
          observed = first.item.data
        })
        let turn = 1
        return () => {
          turn++
          source.updateItem(0, { type: 'row', key: '0', data: turn, height: 24 })
          if (observed !== turn) throw new Error('Missing update')
        }
      },
    },
    edits(count, 'move last to first', (source) => {
      source.moveItem(count - 1, 0)
    }, 12_000_000),
    edits(count, 'replace then append', (source, turn) => {
      const prefix = turn % 2 === 0 ? 'red' : 'blue'
      source.replaceData(Array.from({ length: count }, (_, index) => item(prefix + index)))
      source.insertItem(count, item('tail'))
    }, 800_000),
  ]),
}
export default area
