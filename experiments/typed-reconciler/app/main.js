// The app: ordinary untyped JavaScript, compiled to bytecode in every configuration.
import { jsx, createRoot, render, useState, useMemo, countFibers, releaseRoot } from '#reconciler'

// --- Host configs ---------------------------------------------------------------------------------------
// Timing host: constant-time operations, so the measurement is the reconciler and not the host.
let ops = 0
let nextId = 1
const countingHost = {
  createInstance(type, props) { ops++; return { id: nextId++ } },
  createTextInstance(text) { ops++; return { id: nextId++ } },
  appendInitialChild(parent, child) { ops++ },
  appendChild(parent, child) { ops = (ops * 31 + child.id) | 0 },
  insertBefore(parent, child, before) { ops = (ops * 31 + child.id * 7 + before.id) | 0 },
  removeChild(parent, child) { ops = (ops * 31 + child.id * 13) | 0 },
  commitUpdate(instance, type, oldProps, newProps) { ops = (ops * 31 + instance.id) | 0 },
  commitTextUpdate(instance, oldText, newText) { ops = (ops * 31 + instance.id * 3) | 0 },
}

// Checking host: keeps a real tree, to verify the reconciler's output.
const treeHost = {
  createInstance(type, props) { return { type, children: [] } },
  createTextInstance(text) { return { text } },
  appendInitialChild(parent, child) { parent.children.push(child) },
  appendChild(parent, child) {
    const at = parent.children.indexOf(child)
    if (at >= 0) parent.children.splice(at, 1)
    parent.children.push(child)
  },
  insertBefore(parent, child, before) {
    const at = parent.children.indexOf(child)
    if (at >= 0) parent.children.splice(at, 1)
    parent.children.splice(parent.children.indexOf(before), 0, child)
  },
  removeChild(parent, child) { parent.children.splice(parent.children.indexOf(child), 1) },
  commitUpdate(instance, type, oldProps, newProps) {},
  commitTextUpdate(instance, oldText, newText) { instance.text = newText },
}
function serialize(node) {
  if (node.text !== undefined) return node.text
  return '<' + node.type + '>' + node.children.map(serialize).join('') + '</' + node.type + '>'
}

// --- Components -----------------------------------------------------------------------------------------
const STYLE = { padding: 8 }
let setTick = null
let setItems = null
const itemSetters = []

function Item(props) {
  const [selected, setSelected] = useState(false)
  itemSetters[props.id] = setSelected
  const label = useMemo(() => 'Item ' + props.id, [props.id])
  return jsx('view', { style: props.style, selected: selected, children: [
    jsx('text', { children: label }, 'label'),
    jsx('view', { children: jsx('text', { children: selected ? 'on' : String(props.value) }) }, 'body'),
  ] })
}

function Header(props) {
  return jsx('view', { children: jsx('text', { children: props.title }) })
}

function List(props) {
  const items = props.items
  const children = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    children.push(jsx(Item, { id: item.id, value: item.value + props.tick, style: props.style }, 'k' + item.id))
  }
  return jsx('view', { children: children })
}

function App(props) {
  const [tick, updateTick] = useState(0)
  const [items, updateItems] = useState(props.items)
  setTick = updateTick
  setItems = updateItems
  return jsx('view', { children: [
    jsx(Header, { title: 'Inbox' }, 'header'),
    jsx(List, { items: items, tick: tick, style: STYLE }, 'list'),
  ] })
}

function makeItems(count) {
  const items = []
  for (let i = 0; i < count; i++) items.push({ id: i, value: i * 3 })
  return items
}

// --- Correctness check ----------------------------------------------------------------------------------
function expected(items, tick, selectedId) {
  let out = '<view><view><text>Inbox</text></view><view>'
  for (const item of items) {
    const body = item.id === selectedId ? 'on' : String(item.value + tick)
    out += '<view><text>Item ' + item.id + '</text><view><text>' + body + '</text></view></view>'
  }
  return out + '</view></view>'
}
function check() {
  const container = { type: 'root', children: [] }
  const root = createRoot(container, treeHost)
  let items = makeItems(40)
  const same = (label, tick, selectedId) => {
    const got = container.children.map(serialize).join('')
    if (got !== expected(items, tick, selectedId)) throw new Error('reconciler output is wrong after ' + label)
  }
  render(root, jsx(App, { items: items }))
  same('mount', 0, -1)
  setTick(1)
  same('update-all', 1, -1)
  itemSetters[7](true)
  same('update-one', 1, 7)
  items = items.slice(10).concat(items.slice(0, 10).reverse())
  setItems(items)
  same('reorder', 1, 7)
  items = items.filter((item) => item.id % 3 !== 0).concat([{ id: 100, value: 5 }, { id: 101, value: 6 }])
  setItems(items)
  same('insert-delete', 1, 7)
  print('check\tok\t' + countFibers(root) + ' fibers')
}

// --- Benchmarks -----------------------------------------------------------------------------------------
const N = 1000
// With --global=GC_STATS=1 the host's gcStats() is read around each scenario.
const gcStats = typeof globalThis.GC_STATS === 'string' ? globalThis.gcStats : null
function time(name, rounds, run) {
  for (let i = 0; i < rounds / 10; i++) run(i)
  ops = 0
  const before = gcStats === null ? null : gcStats()
  const processStart = processCpuTime()
  const start = threadCpuTime()
  for (let i = 0; i < rounds; i++) run(i)
  const elapsed = Math.round(threadCpuTime() - start)
  const processElapsed = processCpuTime() - processStart
  print(name + '\t' + elapsed + '\t' + ops)
  if (before !== null) {
    const after = gcStats()
    const per = (key, divisor = 1) => ((after[key] - before[key]) / rounds / divisor).toFixed(1)
    print('  gc\t' + name + '\tallocated KB/round ' + per('hermes_totalAllocatedBytes', 1024) +
      '\tyoung collections/round ' + per('hermes_yg_numCollections') + '\tfull collections/round ' + per('hermes_full_numCollections') +
      '\tyoung gc ms/round ' + per('hermes_yg_gcCPUTime') + '\tfull gc ms/round ' + per('hermes_full_gcCPUTime') +
      '\theap MB ' + (after.hermes_heapSize / 1048576).toFixed(0) + '\tcpu ms/round ' + (elapsed / rounds).toFixed(2) + '\tprocess cpu ms/round ' + (processElapsed / rounds).toFixed(2))
  }
}

check()
const only = typeof globalThis.BENCH === 'string' ? globalThis.BENCH : null
const scale = typeof globalThis.SCALE === 'string' ? Number(globalThis.SCALE) : 1
const container = { id: 0 }
const items = makeItems(N)

if (only === null || only === 'mount') {
  time('mount', 60 * scale, () => { render(createRoot(container, countingHost), jsx(App, { items: items })) })
}
if (only === null || only === 'remount') {
  // Like mount, but the previous tree is released first, so the heap stops growing.
  const reused = createRoot(container, countingHost)
  time('remount', 60 * scale, () => { releaseRoot(reused); render(reused, jsx(App, { items: items })) })
}
const root = createRoot(container, countingHost)
render(root, jsx(App, { items: items }))
if (only === null || only === 'update-all') {
  time('update-all', 150 * scale, () => { setTick((t) => t + 1) })
}
if (only === null || only === 'update-one') {
  time('update-one', 4000 * scale, (i) => { itemSetters[(i * 37) % N]((s) => !s) })
}
if (only === null || only === 'reorder') {
  let current = items
  time('reorder', 100 * scale, (i) => {
    const cut = 1 + (i * 131) % (N - 1)
    current = current.slice(cut).concat(current.slice(0, cut))
    setItems(current)
  })
}
