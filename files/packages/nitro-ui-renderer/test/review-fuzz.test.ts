import { expect, test } from 'bun:test'
import { ListDataSource, listItemId, type ListItem } from '../src/components/List/ListDataSource'

type Types = { row: number; other: number }
type Item = ListItem<Types>
type Entry = { id: string; item: Item; version: number }

function valid(d: number | undefined) { return d === undefined || (Number.isFinite(d) && d >= 0) }

// Verbatim port of the base replaceData algorithm.
class Reference {
  entries: Entry[] = []
  nextVersion = 1
  constructor(public cfg: any) {}
  eq(a: Item, b: Item) {
    if (a.type !== b.type || a.width !== b.width || a.height !== b.height) return false
    const c = this.cfg.isContentEqualByType?.[b.type]
    if (c === undefined) return false
    return c(a, b)
  }
  replace(items: Item[]) {
    let previous: Map<string, Entry> | undefined
    if (this.cfg.isContentEqualByType !== undefined && this.entries.length > 0) {
      previous = new Map()
      for (const e of this.entries) previous.set(e.id, e)
    }
    const ids = new Set<string>()
    const out: Entry[] = []
    let nv = this.nextVersion
    for (const item of items) {
      if (!valid(item.width) || !valid(item.height)) throw new RangeError('dims')
      const id = listItemId(item.type, item.key)
      if (ids.has(id)) throw new Error('duplicate ' + id)
      ids.add(id)
      const ex = previous?.get(id)
      let v: number
      if (ex !== undefined && this.eq(ex.item, item)) v = ex.version
      else v = nv++
      out.push({ id, item, version: v })
    }
    this.nextVersion = nv
    this.entries = out
  }
}

let seed = 12345
function rnd(n: number) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
const KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
function mk(): Item {
  const hs = [undefined, 30, 60, 30, undefined]
  const h = rnd(40) === 0 ? -1 : hs[rnd(hs.length)]
  return { type: rnd(3) === 0 ? 'other' : 'row', key: KEYS[rnd(KEYS.length)]!, data: rnd(3), height: h } as Item
}
function next(prev: Item[]): Item[] {
  const mode = rnd(7)
  let rows = prev.slice()
  if (mode === 0) rows = rows.slice(0, rnd(rows.length + 1))
  else if (mode === 1) for (let i = rnd(4); i > 0; i--) rows.push(mk())
  else if (mode === 2) rows.reverse()
  else if (mode === 3 && rows.length > 0) { const i = rnd(rows.length); rows[i] = { ...rows[i]!, data: rnd(3), height: [undefined, 30, 60][rnd(3)] } as Item }
  else if (mode === 4) rows = Array.from({ length: rnd(8) }, mk)
  else if (mode === 5 && rows.length > 0) { const keep = rnd(rows.length + 1); rows = rows.slice(0, keep).concat(rows.slice(keep).reverse()); if (rnd(2)) rows.push(mk()) }
  else if (mode === 6 && rows.length > 0) rows = rows.map((r) => (rnd(3) === 0 ? ({ ...r } as Item) : r))
  return rows
}
function kind(f: () => void): string {
  try { f(); return 'ok' } catch (e: any) { return (e instanceof RangeError ? 'RangeError' : 'Error') + (String(e.message).includes('duplicate') ? ':dup' : '') }
}

const configs: Record<string, any> = {
  none: {},
  row: { isContentEqualByType: { row: (a: any, b: any) => a.data === b.data } },
  both: { isContentEqualByType: { row: (a: any, b: any) => a.data === b.data, other: (a: any, b: any) => a.data === b.data } },
  emptyObj: { isContentEqualByType: {} },
}

test('differential fuzz vs base algorithm', () => {
  let ops = 0, mismatches = 0, errors = 0, prefixOps = 0
  const samples: string[] = []
  for (const [name, cfg] of Object.entries(configs)) {
    for (let run = 0; run < 300; run++) {
      const src = new ListDataSource<Types>(cfg)
      const ref = new Reference(cfg)
      let prev: Item[] = []
      for (let step = 0; step < 25; step++) {
        const items = next(prev)
        if (prev.length > 0 && items.length > 0 && items[0]!.key === prev[0]!.key && items[0]!.type === prev[0]!.type) prefixOps++
        const before = src.getSnapshot()
        const a = kind(() => src.replaceData(items))
        const b = kind(() => ref.replace(items))
        ops++
        if (a !== 'ok') { errors++; if (src.getSnapshot() !== before) { mismatches++; samples.push(name + ' committed on error') } }
        const got = src.getSnapshot().entries
        const same = a === b && got.length === ref.entries.length && got.every((e, i) => e.id === ref.entries[i]!.id && e.item === ref.entries[i]!.item && e.version === ref.entries[i]!.version) && (src as any).nextVersion === ref.nextVersion
        if (!same) { mismatches++; if (samples.length < 5) samples.push(`${name} run=${run} step=${step} head=${a} ref=${b} got=${JSON.stringify(got.map((e) => [e.id, e.version]))} ref=${JSON.stringify(ref.entries.map((e) => [e.id, e.version]))}`) }
        if (a === 'ok') prev = items
      }
    }
  }
  console.log(`FUZZ ops=${ops} prefixOps=${prefixOps} errors=${errors} mismatches=${mismatches}`)
  for (const s of samples) console.log('SAMPLE ' + s)
  expect(mismatches).toBe(0)
})
