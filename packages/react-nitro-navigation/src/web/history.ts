/** A stack navigator whose pushed screens the browser's Back button can pop. */
export interface HistoryStack {
  readonly id: () => string
  readonly pop: (count: number) => void
}

const stacks = new Set<HistoryStack>()
/** The stack that pushed each entry after the first, so `owners[index - 1]` pushed entry `index`. */
const owners: string[] = []
/** Identifies this page load. Entries from earlier loads belong to screens that no longer exist. */
const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
let position = 0
let ignoredPops = 0
let listening = false
let onHistoryMove: (() => void) | undefined

interface Entry {
  readonly index: number
  readonly session: unknown
}

function entryOf(state: unknown): Entry | undefined {
  if (typeof state !== 'object' || state === null || 'reactNitro' in state === false) return undefined
  const index: unknown = state.reactNitro
  if (typeof index !== 'number') return undefined
  return { index: index, session: 'reactNitroSession' in state ? state.reactNitroSession : undefined }
}

function entryState(index: number): { reactNitro: number; reactNitroSession: string } {
  return { reactNitro: index, reactNitroSession: session }
}

function stackWithId(id: string): HistoryStack | undefined {
  for (const stack of stacks) {
    if (stack.id() === id) return stack
  }
  return undefined
}

/** Pops the screens of the entries after `target`, which the browser has left. */
function moveTo(target: number): void {
  const left = owners.slice(target, position).reverse()
  position = target
  const counts = new Map<string, number>()
  for (const owner of left) {
    if (owner !== undefined) counts.set(owner, (counts.get(owner) ?? 0) + 1)
  }
  for (const [owner, count] of counts) stackWithId(owner)?.pop(count)
}

function onPopState(event: PopStateEvent): void {
  const entry = entryOf(event.state)
  if (ignoredPops > 0) {
    ignoredPops--
    if (entry !== undefined) position = entry.index
    return
  }
  if (entry === undefined) return
  if (entry.index > position) {
    // Screens popped earlier cannot come back, so stay on the current entry.
    ignoredPops++
    history.go(position - entry.index)
    return
  }
  const steps = position - entry.index
  moveTo(entry.index)
  if (entry.session !== session) {
    // The entry becomes this load's, so Back works from here. The app started fresh when the page loaded, so one step
    // back from its first screen leads out through the entries of earlier loads, while picking one of them stays.
    history.replaceState(entryState(entry.index), '')
    if (steps === 1) history.back()
  }
}

/** Called before the app moves back through history itself. */
export function setHistoryMoveListener(listener: () => void): void {
  onHistoryMove = listener
}

export function registerHistoryStack(stack: HistoryStack): () => void {
  stacks.add(stack)
  if (listening === false && typeof window !== 'undefined') {
    listening = true
    position = entryOf(history.state)?.index ?? 0
    history.replaceState(entryState(position), '')
    window.addEventListener('popstate', onPopState)
  }
  return () => {
    stacks.delete(stack)
  }
}

/** Records screens a stack pushed so the browser's Back button returns to them. */
export function pushHistory(stackId: string, count: number, path: string): void {
  owners.length = position
  for (let entry = 0; entry < count; entry++) {
    owners.push(stackId)
    position++
    history.pushState(entryState(position), '', path)
  }
}

/**
 * Removes the entries of screens a stack popped itself, without popping them again. Entries above them that belong to
 * stacks inside the popped screens go too, since those stacks unmounted with them.
 */
export function popHistory(stackId: string, count: number): void {
  let entries = 0
  let popped = 0
  while (popped < count && entries < position) {
    const owner = owners[position - 1 - entries]
    if (owner === stackId) popped++
    else if (owner === undefined || stackWithId(owner) !== undefined) break
    entries++
  }
  if (popped === 0) return
  ignoredPops++
  onHistoryMove?.()
  history.go(-entries)
}

/** Replaces the current entry's URL to describe the focused screen. */
export function replaceHistoryPath(path: string): void {
  if (location.hash === path) return
  history.replaceState(history.state, '', path)
}
