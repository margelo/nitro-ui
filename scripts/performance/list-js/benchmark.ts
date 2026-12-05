import type * as ListDataSourceModule from '../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'
import type { ListItem } from '../../../packages/nitro-ui-renderer/src/components/List/ListDataSource'

// Runs as a natively compiled Static Hermes binary. guard.ts builds one binary per
// case against the base checkout's ListDataSource and one against the head's, and
// compares the CPU time of the processes. Each case does a fixed amount of work.

type Types = { row: { title: string; revision: number } }
type Module = typeof ListDataSourceModule

interface ListBenchmarkCase {
  name: string
  /** Calls of the measured operation. */
  calls: number
  /** Returns the measured operation. */
  prepare: (module: Module) => () => void
}

const ROW_COUNTS = [1000, 10000]
// Sized so that the measured calls dominate process startup and row creation.
const REPLACED_ROWS = 1_000_000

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
])

/** Runs one case to completion. */
export function runListBenchmarkCase(module: Module, name: string): number {
  const benchmark = listBenchmarkCases.find((candidate) => candidate.name === name)
  if (benchmark === undefined) {
    throw new Error(`Unknown List benchmark case: ${name}`)
  }
  const operation = benchmark.prepare(module)
  for (let call = 0; call < benchmark.calls; call++) {
    operation()
  }
  return benchmark.calls
}
