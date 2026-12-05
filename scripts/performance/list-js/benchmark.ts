import type * as ListDataSourceModule from '../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'
import type { ListDataSourceEntry, ListItem } from '../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'

// Runs as a natively compiled Static Hermes binary. guard.ts builds one binary per
// case against the base checkout's ListDataSource and one against the head's, and
// compares the CPU time of the processes. Each case does a fixed amount of work.

type Types = { row: { title: string; revision: number } }
type Module = typeof ListDataSourceModule

interface ListBenchmarkCase {
  name: string
  /** Calls of the measured operation. */
  calls: number
  /** Returns the measured operation, or undefined when the revision lacks it. */
  prepare: (module: Module) => (() => void) | undefined
}

const ROW_COUNTS = [1000, 10000]
// Sized so that the measured calls dominate process startup and row creation.
const REPLACED_ROWS = 1_000_000
const COMPARED_ROWS = 20_000_000

function createRows(count: number, revision: number): ListItem<Types>[] {
  return Array.from({ length: count }, (_, index) => ({
    key: `row-${index}`,
    type: 'row',
    data: { title: `Row ${index}`, revision: revision },
    height: 60,
  }))
}

/** Replaces the rows with equal content of another revision on each call. */
function replaceAlternately(source: ListDataSourceModule.ListDataSource<Types>, count: number): () => void {
  const even = createRows(count, 0)
  const odd = createRows(count, 1)
  source.replaceData(even)
  let turn = 0
  return () => {
    turn += 1
    const rows = turn % 2 === 0 ? even : odd
    source.replaceData(rows)
  }
}

export const listBenchmarkCases: ListBenchmarkCase[] = ROW_COUNTS.flatMap((count): ListBenchmarkCase[] => [
  {
    // Every row gets a new version, as in a list without comparators.
    name: `replaceData, no comparator, ${count} rows`,
    calls: REPLACED_ROWS / count,
    prepare: (module) => {
      const source = module.createListDataSource<Types>()
      return replaceAlternately(source, count)
    },
  },
  {
    // Every row keeps its version, as in a refetch that returns equal data.
    name: `replaceData, equal content, ${count} rows`,
    calls: REPLACED_ROWS / count,
    prepare: (module) => {
      const source = module.createListDataSource<Types>({
        isContentEqualByType: { row: (previous, next) => previous.data.title === next.data.title },
      })
      return replaceAlternately(source, count)
    },
  },
  {
    // The check a List runs on each equivalent snapshot before it calls native.
    name: `snapshot comparison, ${count} rows`,
    calls: COMPARED_ROWS / count,
    prepare: (module) => {
      // Revisions from before the comparison was exported have nothing to measure.
      const hasSameIdsAndVersions = module.hasSameIdsAndVersions
      if (typeof hasSameIdsAndVersions !== 'function') {
        return undefined
      }
      const source = module.createListDataSource<Types>({
        isContentEqualByType: { row: (previous, next) => previous.data.title === next.data.title },
      })
      const snapshots: (readonly ListDataSourceEntry<Types>[])[] = []
      source.subscribe((snapshot) => {
        snapshots.push(snapshot.entries)
      })
      const replace = replaceAlternately(source, count)
      replace()
      const [applied, incoming] = snapshots
      if (applied === undefined || incoming === undefined) {
        throw new Error('The data source did not publish two snapshots.')
      }
      return () => {
        if (hasSameIdsAndVersions(applied, incoming) === false) {
          throw new Error('The benchmark snapshots must be equivalent.')
        }
      }
    },
  },
])

/** Runs one case to completion. Returns false when this revision cannot run it. */
export function runListBenchmarkCase(module: Module, name: string): boolean {
  const benchmark = listBenchmarkCases.find((candidate) => candidate.name === name)
  if (benchmark === undefined) {
    throw new Error(`Unknown List benchmark case: ${name}`)
  }
  const operation = benchmark.prepare(module)
  if (operation === undefined) {
    return false
  }
  for (let call = 0; call < benchmark.calls; call++) {
    operation()
  }
  return true
}
