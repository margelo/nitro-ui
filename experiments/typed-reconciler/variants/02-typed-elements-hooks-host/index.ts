// @hermes-typed
// Variant 02: elements are a typed class, the fiber's hook list is typed, and host config functions are
// bound once (as react-reconciler does with $$$config) instead of looked up on every call.
//
// A slice of react-reconciler 0.34 ported to typed classes: the fiber, the sync work loop, child
// reconciliation (including the keyed map path), bailouts, useState/useMemo, property bubbling and the
// mutation commit. Function and field names follow React's source. Everything user-facing (elements,
// props, component functions, host instances) stays `any`, as in React's own Flow types.

const FunctionComponent = 0
const HostRoot = 3
const HostComponent = 5
const HostText = 6

const NoFlags = 0
const Placement = 2
const Update = 4
const ChildDeletion = 16
const MutationMask = 22
const StaticMask = 65011712

const NoLanes = 0
const SyncLane = 2

const REACT_ELEMENT_TYPE: any = globalThis.Symbol.for('react.transitional.element')
const isArray: any = globalThis.Array.isArray
const objectIs: any = globalThis.Object.is
const toStringValue: any = globalThis.String
const makeArray: any = globalThis.Array.of

class ReactElement {
  $$typeof: any
  type: any
  key: string | null
  props: any
  ref: any

  constructor(type: any, key: string | null, props: any) {
    this.$$typeof = REACT_ELEMENT_TYPE
    this.type = type
    this.key = key
    this.props = props
    this.ref = null
  }
}

class Fiber {
  child: Fiber | null
  sibling: Fiber | null
  return: Fiber | null
  flags: number
  subtreeFlags: number
  lanes: number
  tag: number
  key: string | null
  elementType: any
  type: any
  stateNode: any
  index: number
  ref: any
  pendingProps: any
  memoizedProps: any
  updateQueue: any
  memoizedState: Hook | null
  dependencies: any
  mode: number
  deletions: Fiber[] | null
  childLanes: number
  alternate: Fiber | null

  constructor(tag: number, pendingProps: any, key: string | null, mode: number) {
    this.child = null
    this.sibling = null
    this.return = null
    this.flags = NoFlags
    this.subtreeFlags = NoFlags
    this.lanes = NoLanes
    this.tag = tag
    this.key = key
    this.elementType = null
    this.type = null
    this.stateNode = null
    this.index = 0
    this.ref = null
    this.pendingProps = pendingProps
    this.memoizedProps = null
    this.updateQueue = null
    this.memoizedState = null
    this.dependencies = null
    this.mode = mode
    this.deletions = null
    this.childLanes = NoLanes
    this.alternate = null
  }
}

class FiberRoot {
  containerInfo: any
  current: Fiber
  pendingLanes: number

  constructor(containerInfo: any, current: Fiber) {
    this.containerInfo = containerInfo
    this.current = current
    this.pendingLanes = NoLanes
  }
}

class UpdateQueue {
  pending: any[]
  dispatch: any

  constructor() {
    this.pending = []
    this.dispatch = null
  }
}

class Hook {
  memoizedState: any
  queue: UpdateQueue | null
  next: Hook | null

  constructor() {
    this.memoizedState = null
    this.queue = null
    this.next = null
  }
}

class MemoState {
  value: any
  deps: any

  constructor(value: any, deps: any) {
    this.value = value
    this.deps = deps
  }
}

let workInProgress: Fiber | null = null
let renderLanes: number = NoLanes
let currentlyRenderingFiber: Fiber | null = null
let currentHook: Hook | null = null
let workInProgressHook: Hook | null = null
let isMount: boolean = true
let hostCreateInstance: any = null
let hostCreateTextInstance: any = null
let hostAppendInitialChild: any = null
let hostAppendChild: any = null
let hostInsertBefore: any = null
let hostRemoveChild: any = null
let hostCommitUpdate: any = null
let hostCommitTextUpdate: any = null
const roots: FiberRoot[] = []

// --- Lanes -----------------------------------------------------------------------------------------------

function mergeLanes(a: number, b: number): number {
  return a | b
}

function includesSomeLane(a: number, b: number): boolean {
  return (a & b) !== NoLanes
}

function getHighestPriorityLane(lanes: number): number {
  return lanes & -lanes
}

// --- Fibers ----------------------------------------------------------------------------------------------

function createWorkInProgress(current: Fiber, pendingProps: any): Fiber {
  const existing = current.alternate
  if (existing === null) {
    const created = new Fiber(current.tag, pendingProps, current.key, current.mode)
    created.elementType = current.elementType
    created.type = current.type
    created.stateNode = current.stateNode
    created.alternate = current
    current.alternate = created
    return copyFromCurrent(created, current)
  }
  existing.pendingProps = pendingProps
  existing.type = current.type
  existing.subtreeFlags = NoFlags
  existing.deletions = null
  return copyFromCurrent(existing, current)
}

function copyFromCurrent(workInProgressFiber: Fiber, current: Fiber): Fiber {
  workInProgressFiber.flags = current.flags & StaticMask
  workInProgressFiber.childLanes = current.childLanes
  workInProgressFiber.lanes = current.lanes
  workInProgressFiber.child = current.child
  workInProgressFiber.memoizedProps = current.memoizedProps
  workInProgressFiber.memoizedState = current.memoizedState
  workInProgressFiber.updateQueue = current.updateQueue
  workInProgressFiber.dependencies = current.dependencies
  workInProgressFiber.sibling = current.sibling
  workInProgressFiber.index = current.index
  workInProgressFiber.ref = current.ref
  return workInProgressFiber
}

function createFiberFromElement(element: ReactElement, mode: number, lanes: number): Fiber {
  const type: any = element.type
  const tag = typeof type === 'string' ? HostComponent : FunctionComponent
  const fiber = new Fiber(tag, element.props, element.key, mode)
  fiber.elementType = type
  fiber.type = type
  fiber.lanes = lanes
  return fiber
}

function createFiberFromText(content: string, mode: number, lanes: number): Fiber {
  const fiber = new Fiber(HostText, content, null, mode)
  fiber.lanes = lanes
  return fiber
}

// --- Child reconciliation (ReactChildFiber) --------------------------------------------------------------

function deleteChild(returnFiber: Fiber, childToDelete: Fiber, shouldTrackSideEffects: boolean): void {
  if (!shouldTrackSideEffects) return
  const deletions = returnFiber.deletions
  if (deletions === null) {
    returnFiber.deletions = [childToDelete]
    returnFiber.flags |= ChildDeletion
  } else {
    deletions.push(childToDelete)
  }
}

function deleteRemainingChildren(returnFiber: Fiber, currentFirstChild: Fiber | null, shouldTrackSideEffects: boolean): void {
  if (!shouldTrackSideEffects) return
  let childToDelete = currentFirstChild
  while (childToDelete !== null) {
    deleteChild(returnFiber, childToDelete, shouldTrackSideEffects)
    childToDelete = childToDelete.sibling
  }
}

function mapKey(fiber: Fiber): string | number {
  const key = fiber.key
  if (key === null) return fiber.index
  return key
}

function mapRemainingChildren(currentFirstChild: Fiber): Map<string | number, Fiber> {
  const existingChildren = new Map<string | number, Fiber>()
  let existingChild: Fiber | null = currentFirstChild
  while (existingChild !== null) {
    existingChildren.set(mapKey(existingChild), existingChild)
    existingChild = existingChild.sibling
  }
  return existingChildren
}

function orNull(fiber: Fiber | undefined): Fiber | null {
  if (fiber === undefined) return null
  return fiber
}

function useFiber(fiber: Fiber, pendingProps: any): Fiber {
  const clone = createWorkInProgress(fiber, pendingProps)
  clone.index = 0
  clone.sibling = null
  return clone
}

function placeChild(newFiber: Fiber, lastPlacedIndex: number, newIndex: number, shouldTrackSideEffects: boolean): number {
  newFiber.index = newIndex
  if (!shouldTrackSideEffects) return lastPlacedIndex
  const current = newFiber.alternate
  if (current !== null) {
    const oldIndex = current.index
    if (oldIndex < lastPlacedIndex) {
      newFiber.flags |= Placement
      return lastPlacedIndex
    }
    return oldIndex
  }
  newFiber.flags |= Placement
  return lastPlacedIndex
}

function placeSingleChild(newFiber: Fiber, shouldTrackSideEffects: boolean): Fiber {
  if (shouldTrackSideEffects && newFiber.alternate === null) newFiber.flags |= Placement
  return newFiber
}

function updateTextNode(returnFiber: Fiber, current: Fiber | null, textContent: string, lanes: number): Fiber {
  if (current === null || current.tag !== HostText) {
    const created = createFiberFromText(textContent, returnFiber.mode, lanes)
    created.return = returnFiber
    return created
  }
  const existing = useFiber(current, textContent)
  existing.return = returnFiber
  return existing
}

function updateElement(returnFiber: Fiber, current: Fiber | null, element: ReactElement, lanes: number): Fiber {
  if (current !== null) {
    if (current.elementType === element.type) {
      const existing = useFiber(current, element.props)
      existing.return = returnFiber
      return existing
    }
  }
  const created = createFiberFromElement(element, returnFiber.mode, lanes)
  created.return = returnFiber
  return created
}

function createChild(returnFiber: Fiber, newChild: any, lanes: number): Fiber | null {
  if (typeof newChild === 'string' || typeof newChild === 'number') {
    const created = createFiberFromText(toStringValue(newChild), returnFiber.mode, lanes)
    created.return = returnFiber
    return created
  }
  if (typeof newChild === 'object' && newChild !== null) {
    if (newChild.$$typeof === REACT_ELEMENT_TYPE) {
      const element: ReactElement = newChild
      const created = createFiberFromElement(element, returnFiber.mode, lanes)
      created.return = returnFiber
      return created
    }
  }
  return null
}

function updateSlot(returnFiber: Fiber, oldFiber: Fiber | null, newChild: any, lanes: number): Fiber | null {
  const key = oldFiber !== null ? oldFiber.key : null
  if (typeof newChild === 'string' || typeof newChild === 'number') {
    if (key !== null) return null
    return updateTextNode(returnFiber, oldFiber, toStringValue(newChild), lanes)
  }
  if (typeof newChild === 'object' && newChild !== null) {
    if (newChild.$$typeof === REACT_ELEMENT_TYPE) {
      const element: ReactElement = newChild
      if (element.key === key) return updateElement(returnFiber, oldFiber, element, lanes)
      return null
    }
  }
  return null
}

function updateFromMap(existingChildren: Map<string | number, Fiber>, returnFiber: Fiber, newIdx: number, newChild: any, lanes: number): Fiber | null {
  if (typeof newChild === 'string' || typeof newChild === 'number') {
    const matchedFiber = orNull(existingChildren.get(newIdx))
    return updateTextNode(returnFiber, matchedFiber, toStringValue(newChild), lanes)
  }
  if (typeof newChild === 'object' && newChild !== null) {
    if (newChild.$$typeof === REACT_ELEMENT_TYPE) {
      const element: ReactElement = newChild
      const key = element.key
      const matchedFiber = orNull(key === null ? existingChildren.get(newIdx) : existingChildren.get(key))
      return updateElement(returnFiber, matchedFiber, element, lanes)
    }
  }
  return null
}

function reconcileChildrenArray(returnFiber: Fiber, currentFirstChild: Fiber | null, newChildren: any, lanes: number, shouldTrackSideEffects: boolean): Fiber | null {
  let resultingFirstChild: Fiber | null = null
  let previousNewFiber: Fiber | null = null
  let oldFiber: Fiber | null = currentFirstChild
  let lastPlacedIndex = 0
  let newIdx = 0
  let nextOldFiber: Fiber | null = null
  const length: number = newChildren.length

  for (; oldFiber !== null && newIdx < length; newIdx++) {
    if (oldFiber.index > newIdx) {
      nextOldFiber = oldFiber
      oldFiber = null
    } else {
      nextOldFiber = oldFiber.sibling
    }
    const newFiber = updateSlot(returnFiber, oldFiber, newChildren[newIdx], lanes)
    if (newFiber === null) {
      if (oldFiber === null) oldFiber = nextOldFiber
      break
    }
    if (shouldTrackSideEffects) {
      if (oldFiber !== null && newFiber.alternate === null) deleteChild(returnFiber, oldFiber, shouldTrackSideEffects)
    }
    lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx, shouldTrackSideEffects)
    if (previousNewFiber === null) resultingFirstChild = newFiber
    else previousNewFiber.sibling = newFiber
    previousNewFiber = newFiber
    oldFiber = nextOldFiber
  }

  if (newIdx === length) {
    deleteRemainingChildren(returnFiber, oldFiber, shouldTrackSideEffects)
    return resultingFirstChild
  }

  if (oldFiber === null) {
    for (; newIdx < length; newIdx++) {
      const newFiber = createChild(returnFiber, newChildren[newIdx], lanes)
      if (newFiber === null) continue
      lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx, shouldTrackSideEffects)
      if (previousNewFiber === null) resultingFirstChild = newFiber
      else previousNewFiber.sibling = newFiber
      previousNewFiber = newFiber
    }
    return resultingFirstChild
  }

  const firstRemaining: Fiber = oldFiber
  const existingChildren = mapRemainingChildren(firstRemaining)
  for (; newIdx < length; newIdx++) {
    const newFiber = updateFromMap(existingChildren, returnFiber, newIdx, newChildren[newIdx], lanes)
    if (newFiber !== null) {
      if (shouldTrackSideEffects) {
        const currentFiber = newFiber.alternate
        if (currentFiber !== null) existingChildren.delete(mapKey(currentFiber))
      }
      lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx, shouldTrackSideEffects)
      if (previousNewFiber === null) resultingFirstChild = newFiber
      else previousNewFiber.sibling = newFiber
      previousNewFiber = newFiber
    }
  }

  if (shouldTrackSideEffects) {
    // React uses existingChildren.forEach here. The old fibers still form a sibling list, so walk that.
    let remaining: Fiber | null = firstRemaining
    while (remaining !== null) {
      if (existingChildren.has(mapKey(remaining))) deleteChild(returnFiber, remaining, shouldTrackSideEffects)
      remaining = remaining.sibling
    }
  }
  return resultingFirstChild
}

function reconcileSingleTextNode(returnFiber: Fiber, currentFirstChild: Fiber | null, textContent: string, lanes: number, shouldTrackSideEffects: boolean): Fiber {
  if (currentFirstChild !== null) {
    if (currentFirstChild.tag === HostText) {
      deleteRemainingChildren(returnFiber, currentFirstChild.sibling, shouldTrackSideEffects)
      const existing = useFiber(currentFirstChild, textContent)
      existing.return = returnFiber
      return existing
    }
  }
  deleteRemainingChildren(returnFiber, currentFirstChild, shouldTrackSideEffects)
  const created = createFiberFromText(textContent, returnFiber.mode, lanes)
  created.return = returnFiber
  return created
}

function reconcileSingleElement(returnFiber: Fiber, currentFirstChild: Fiber | null, element: ReactElement, lanes: number, shouldTrackSideEffects: boolean): Fiber {
  const key = element.key
  let child = currentFirstChild
  while (child !== null) {
    if (child.key === key) {
      if (child.elementType === element.type) {
        deleteRemainingChildren(returnFiber, child.sibling, shouldTrackSideEffects)
        const existing = useFiber(child, element.props)
        existing.return = returnFiber
        return existing
      }
      deleteRemainingChildren(returnFiber, child, shouldTrackSideEffects)
      break
    } else {
      deleteChild(returnFiber, child, shouldTrackSideEffects)
    }
    child = child.sibling
  }
  const created = createFiberFromElement(element, returnFiber.mode, lanes)
  created.return = returnFiber
  return created
}

function reconcileChildFibers(returnFiber: Fiber, currentFirstChild: Fiber | null, newChild: any, lanes: number, shouldTrackSideEffects: boolean): Fiber | null {
  if (typeof newChild === 'object' && newChild !== null) {
    if (newChild.$$typeof === REACT_ELEMENT_TYPE) {
      const element: ReactElement = newChild
      return placeSingleChild(reconcileSingleElement(returnFiber, currentFirstChild, element, lanes, shouldTrackSideEffects), shouldTrackSideEffects)
    }
    if (isArray(newChild)) return reconcileChildrenArray(returnFiber, currentFirstChild, newChild, lanes, shouldTrackSideEffects)
  }
  if (typeof newChild === 'string' || typeof newChild === 'number') {
    return placeSingleChild(reconcileSingleTextNode(returnFiber, currentFirstChild, toStringValue(newChild), lanes, shouldTrackSideEffects), shouldTrackSideEffects)
  }
  deleteRemainingChildren(returnFiber, currentFirstChild, shouldTrackSideEffects)
  return null
}

function cloneChildFibers(workInProgressFiber: Fiber): void {
  const firstChild = workInProgressFiber.child
  if (firstChild === null) return
  let currentChild: Fiber = firstChild
  let newChild = createWorkInProgress(currentChild, currentChild.pendingProps)
  workInProgressFiber.child = newChild
  newChild.return = workInProgressFiber
  let next = currentChild.sibling
  while (next !== null) {
    currentChild = next
    const clone = createWorkInProgress(currentChild, currentChild.pendingProps)
    newChild.sibling = clone
    newChild = clone
    newChild.return = workInProgressFiber
    next = currentChild.sibling
  }
  newChild.sibling = null
}

// --- Hooks (ReactFiberHooks) -----------------------------------------------------------------------------

function mountWorkInProgressHook(): Hook {
  const hook = new Hook()
  const last = workInProgressHook
  if (last === null) {
    const fiber: Fiber = currentlyRenderingFiber
    fiber.memoizedState = hook
  } else {
    last.next = hook
  }
  workInProgressHook = hook
  return hook
}

function updateWorkInProgressHook(): Hook {
  let nextCurrentHook: Hook | null = null
  const previous = currentHook
  if (previous === null) {
    const fiber: Fiber = currentlyRenderingFiber
    const current = fiber.alternate
    if (current !== null) nextCurrentHook = current.memoizedState
  } else {
    nextCurrentHook = previous.next
  }
  const source: Hook = nextCurrentHook
  currentHook = source
  const newHook = new Hook()
  newHook.memoizedState = source.memoizedState
  newHook.queue = source.queue
  const last = workInProgressHook
  if (last === null) {
    const fiber: Fiber = currentlyRenderingFiber
    fiber.memoizedState = newHook
  } else {
    last.next = newHook
  }
  workInProgressHook = newHook
  return newHook
}

function renderWithHooks(current: Fiber | null, workInProgressFiber: Fiber, Component: any, props: any): any {
  currentlyRenderingFiber = workInProgressFiber
  workInProgressFiber.memoizedState = null
  currentHook = null
  workInProgressHook = null
  isMount = current === null || current.memoizedState === null
  const children: any = Component(props)
  currentlyRenderingFiber = null
  currentHook = null
  workInProgressHook = null
  return children
}

function dispatchSetState(fiber: Fiber, queue: UpdateQueue, action: any): void {
  queue.pending.push(action)
  const root = markUpdateLaneFromFiberToRoot(fiber, SyncLane)
  if (root !== null) {
    root.pendingLanes = mergeLanes(root.pendingLanes, SyncLane)
    performSyncWorkOnRoot(root)
  }
}

export function useState(initialState: any): any {
  if (isMount) {
    const hook = mountWorkInProgressHook()
    const state: any = typeof initialState === 'function' ? initialState() : initialState
    hook.memoizedState = state
    const queue = new UpdateQueue()
    hook.queue = queue
    const fiber: Fiber = currentlyRenderingFiber
    const dispatch = (action: any) => {
      dispatchSetState(fiber, queue, action)
    }
    queue.dispatch = dispatch
    return makeArray(state, dispatch)
  }
  const hook = updateWorkInProgressHook()
  const queue: UpdateQueue = hook.queue
  const pending = queue.pending
  if (pending.length > 0) {
    let state: any = hook.memoizedState
    for (let i = 0; i < pending.length; i++) {
      const action: any = pending[i]
      state = typeof action === 'function' ? action(state) : action
    }
    hook.memoizedState = state
    queue.pending = []
  }
  return makeArray(hook.memoizedState, queue.dispatch)
}

function areHookInputsEqual(nextDeps: any, prevDeps: any): boolean {
  const prevLength: number = prevDeps.length
  const nextLength: number = nextDeps.length
  for (let i = 0; i < prevLength && i < nextLength; i++) {
    if (objectIs(nextDeps[i], prevDeps[i])) continue
    return false
  }
  return true
}

export function useMemo(nextCreate: any, deps: any): any {
  if (isMount) {
    const hook = mountWorkInProgressHook()
    const value: any = nextCreate()
    hook.memoizedState = new MemoState(value, deps)
    return value
  }
  const hook = updateWorkInProgressHook()
  const prevState: MemoState = hook.memoizedState
  if (areHookInputsEqual(deps, prevState.deps)) {
    return prevState.value
  }
  const value: any = nextCreate()
  hook.memoizedState = new MemoState(value, deps)
  return value
}

// --- Begin work (ReactFiberBeginWork) --------------------------------------------------------------------

function reconcileChildren(current: Fiber | null, workInProgressFiber: Fiber, nextChildren: any, lanes: number): void {
  if (current === null) {
    workInProgressFiber.child = reconcileChildFibers(workInProgressFiber, null, nextChildren, lanes, false)
  } else {
    workInProgressFiber.child = reconcileChildFibers(workInProgressFiber, current.child, nextChildren, lanes, true)
  }
}

function bailoutOnAlreadyFinishedWork(workInProgressFiber: Fiber, lanes: number): Fiber | null {
  if (!includesSomeLane(lanes, workInProgressFiber.childLanes)) return null
  cloneChildFibers(workInProgressFiber)
  return workInProgressFiber.child
}

function beginWork(current: Fiber | null, workInProgressFiber: Fiber, lanes: number): Fiber | null {
  if (current !== null) {
    if (current.memoizedProps === workInProgressFiber.pendingProps && !includesSomeLane(lanes, workInProgressFiber.lanes)) {
      return bailoutOnAlreadyFinishedWork(workInProgressFiber, lanes)
    }
  }
  workInProgressFiber.lanes = NoLanes
  const tag = workInProgressFiber.tag
  if (tag === FunctionComponent) {
    const nextChildren: any = renderWithHooks(current, workInProgressFiber, workInProgressFiber.type, workInProgressFiber.pendingProps)
    reconcileChildren(current, workInProgressFiber, nextChildren, lanes)
    return workInProgressFiber.child
  }
  if (tag === HostComponent) {
    const nextProps: any = workInProgressFiber.pendingProps
    reconcileChildren(current, workInProgressFiber, nextProps.children, lanes)
    return workInProgressFiber.child
  }
  if (tag === HostRoot) {
    reconcileChildren(current, workInProgressFiber, workInProgressFiber.updateQueue, lanes)
    return workInProgressFiber.child
  }
  return null
}

// --- Complete work (ReactFiberCompleteWork) --------------------------------------------------------------

function appendAllChildren(parent: any, workInProgressFiber: Fiber): void {
  let node = workInProgressFiber.child
  while (node !== null) {
    if (node.tag === HostComponent || node.tag === HostText) {
      hostAppendInitialChild(parent, node.stateNode)
    } else {
      const child = node.child
      if (child !== null) {
        child.return = node
        node = child
        continue
      }
    }
    if (node === workInProgressFiber) return
    let sibling = node.sibling
    while (sibling === null) {
      const parentFiber = node.return
      if (parentFiber === null || parentFiber === workInProgressFiber) return
      node = parentFiber
      sibling = node.sibling
    }
    sibling.return = node.return
    node = sibling
  }
}

function bubbleProperties(completedWork: Fiber): void {
  const alternate = completedWork.alternate
  const didBailout = alternate !== null && alternate.child === completedWork.child
  let newChildLanes = NoLanes
  let subtreeFlags = NoFlags
  if (!didBailout) {
    let child = completedWork.child
    while (child !== null) {
      newChildLanes = mergeLanes(newChildLanes, mergeLanes(child.lanes, child.childLanes))
      subtreeFlags |= child.subtreeFlags
      subtreeFlags |= child.flags
      child.return = completedWork
      child = child.sibling
    }
    completedWork.subtreeFlags |= subtreeFlags
  } else {
    let child = completedWork.child
    while (child !== null) {
      newChildLanes = mergeLanes(newChildLanes, mergeLanes(child.lanes, child.childLanes))
      subtreeFlags |= child.subtreeFlags & StaticMask
      subtreeFlags |= child.flags & StaticMask
      child.return = completedWork
      child = child.sibling
    }
    completedWork.subtreeFlags |= subtreeFlags
  }
  completedWork.childLanes = newChildLanes
}

function completeWork(current: Fiber | null, workInProgressFiber: Fiber): void {
  const tag = workInProgressFiber.tag
  if (tag === HostComponent) {
    if (current !== null && workInProgressFiber.stateNode !== null) {
      if (current.memoizedProps !== workInProgressFiber.pendingProps) workInProgressFiber.flags |= Update
    } else {
      const instance: any = hostCreateInstance(workInProgressFiber.type, workInProgressFiber.pendingProps)
      appendAllChildren(instance, workInProgressFiber)
      workInProgressFiber.stateNode = instance
    }
  } else if (tag === HostText) {
    if (current !== null && workInProgressFiber.stateNode !== null) {
      if (current.memoizedProps !== workInProgressFiber.pendingProps) workInProgressFiber.flags |= Update
    } else {
      workInProgressFiber.stateNode = hostCreateTextInstance(workInProgressFiber.pendingProps)
    }
  }
  bubbleProperties(workInProgressFiber)
}

// --- Work loop (ReactFiberWorkLoop) ----------------------------------------------------------------------

function completeUnitOfWork(unitOfWork: Fiber): void {
  let completedWork: Fiber | null = unitOfWork
  while (completedWork !== null) {
    const current = completedWork.alternate
    const returnFiber = completedWork.return
    completeWork(current, completedWork)
    const siblingFiber = completedWork.sibling
    if (siblingFiber !== null) {
      workInProgress = siblingFiber
      return
    }
    completedWork = returnFiber
    workInProgress = completedWork
  }
}

function performUnitOfWork(unitOfWork: Fiber): void {
  const current = unitOfWork.alternate
  const next = beginWork(current, unitOfWork, renderLanes)
  unitOfWork.memoizedProps = unitOfWork.pendingProps
  if (next === null) {
    completeUnitOfWork(unitOfWork)
  } else {
    workInProgress = next
  }
}

function workLoopSync(): void {
  let unit = workInProgress
  while (unit !== null) {
    performUnitOfWork(unit)
    unit = workInProgress
  }
}

function markUpdateLaneFromFiberToRoot(sourceFiber: Fiber, lane: number): FiberRoot | null {
  sourceFiber.lanes = mergeLanes(sourceFiber.lanes, lane)
  const sourceAlternate = sourceFiber.alternate
  if (sourceAlternate !== null) sourceAlternate.lanes = mergeLanes(sourceAlternate.lanes, lane)
  let node = sourceFiber
  let parent = sourceFiber.return
  while (parent !== null) {
    parent.childLanes = mergeLanes(parent.childLanes, lane)
    const alternate = parent.alternate
    if (alternate !== null) alternate.childLanes = mergeLanes(alternate.childLanes, lane)
    node = parent
    parent = parent.return
  }
  if (node.tag === HostRoot) {
    const root: FiberRoot = node.stateNode
    return root
  }
  return null
}

function performSyncWorkOnRoot(root: FiberRoot): void {
  const lanes = root.pendingLanes
  if (lanes === NoLanes) return
  renderLanes = getHighestPriorityLane(lanes)
  const finishedWork = createWorkInProgress(root.current, null)
  workInProgress = finishedWork
  workLoopSync()
  root.pendingLanes = lanes & ~renderLanes
  commitRoot(root, finishedWork)
}

// --- Commit (ReactFiberCommitWork) -----------------------------------------------------------------------

function isHostParent(fiber: Fiber): boolean {
  return fiber.tag === HostComponent || fiber.tag === HostRoot
}

function getHostParentFiber(fiber: Fiber): Fiber {
  let parent = fiber.return
  while (parent !== null) {
    if (isHostParent(parent)) return parent
    parent = parent.return
  }
  return fiber
}

function getHostSibling(fiber: Fiber): any {
  let node: Fiber = fiber
  while (true) {
    let sibling = node.sibling
    while (sibling === null) {
      const parent = node.return
      if (parent === null || isHostParent(parent)) return null
      node = parent
      sibling = node.sibling
    }
    sibling.return = node.return
    node = sibling
    let skip = false
    while (node.tag !== HostComponent && node.tag !== HostText) {
      if ((node.flags & Placement) !== NoFlags) {
        skip = true
        break
      }
      const child = node.child
      if (child === null) {
        skip = true
        break
      }
      child.return = node
      node = child
    }
    if (skip) continue
    if ((node.flags & Placement) === NoFlags) return node.stateNode
  }
}

function insertOrAppendPlacementNode(node: Fiber, before: any, parent: any): void {
  if (node.tag === HostComponent || node.tag === HostText) {
    if (before !== null) hostInsertBefore(parent, node.stateNode, before)
    else hostAppendChild(parent, node.stateNode)
    return
  }
  let child = node.child
  while (child !== null) {
    insertOrAppendPlacementNode(child, before, parent)
    child = child.sibling
  }
}

function commitPlacement(finishedWork: Fiber): void {
  const parentFiber = getHostParentFiber(finishedWork)
  const parent: any = parentFiber.tag === HostRoot ? parentFiber.stateNode.containerInfo : parentFiber.stateNode
  const before: any = getHostSibling(finishedWork)
  insertOrAppendPlacementNode(finishedWork, before, parent)
}

function commitDeletion(parent: any, deletedFiber: Fiber): void {
  if (deletedFiber.tag === HostComponent || deletedFiber.tag === HostText) {
    hostRemoveChild(parent, deletedFiber.stateNode)
    return
  }
  let child = deletedFiber.child
  while (child !== null) {
    commitDeletion(parent, child)
    child = child.sibling
  }
}

function commitDeletionEffects(returnFiber: Fiber, deletedFiber: Fiber): void {
  const parentFiber = isHostParent(returnFiber) ? returnFiber : getHostParentFiber(returnFiber)
  const parent: any = parentFiber.tag === HostRoot ? parentFiber.stateNode.containerInfo : parentFiber.stateNode
  commitDeletion(parent, deletedFiber)
  const alternate = deletedFiber.alternate
  if (alternate !== null) alternate.return = null
  deletedFiber.return = null
}

function recursivelyTraverseMutationEffects(parentFiber: Fiber): void {
  const deletions = parentFiber.deletions
  if (deletions !== null) {
    for (let i = 0; i < deletions.length; i++) commitDeletionEffects(parentFiber, deletions[i])
  }
  if ((parentFiber.subtreeFlags & MutationMask) !== NoFlags) {
    let child = parentFiber.child
    while (child !== null) {
      commitMutationEffectsOnFiber(child)
      child = child.sibling
    }
  }
}

function commitMutationEffectsOnFiber(finishedWork: Fiber): void {
  const current = finishedWork.alternate
  const flags = finishedWork.flags
  recursivelyTraverseMutationEffects(finishedWork)
  if ((flags & Placement) !== NoFlags) {
    commitPlacement(finishedWork)
    finishedWork.flags &= ~Placement
  }
  if ((flags & Update) !== NoFlags) {
    if (finishedWork.tag === HostComponent) {
      const oldProps: any = current !== null ? current.memoizedProps : finishedWork.memoizedProps
      hostCommitUpdate(finishedWork.stateNode, finishedWork.type, oldProps, finishedWork.memoizedProps)
    } else if (finishedWork.tag === HostText) {
      const oldText: any = current !== null ? current.memoizedProps : finishedWork.memoizedProps
      hostCommitTextUpdate(finishedWork.stateNode, oldText, finishedWork.memoizedProps)
    }
  }
}

function commitRoot(root: FiberRoot, finishedWork: Fiber): void {
  if ((finishedWork.subtreeFlags & MutationMask) !== NoFlags || (finishedWork.flags & MutationMask) !== NoFlags) {
    commitMutationEffectsOnFiber(finishedWork)
  }
  root.current = finishedWork
}

// --- Public API ------------------------------------------------------------------------------------------

export function jsx(type: any, props: any, key: any): any {
  const elementKey: string | null = key === undefined || key === null ? null : toStringValue(key)
  return new ReactElement(type, elementKey, props)
}

export function createRoot(containerInfo: any, host: any): number {
  hostCreateInstance = host.createInstance
  hostCreateTextInstance = host.createTextInstance
  hostAppendInitialChild = host.appendInitialChild
  hostAppendChild = host.appendChild
  hostInsertBefore = host.insertBefore
  hostRemoveChild = host.removeChild
  hostCommitUpdate = host.commitUpdate
  hostCommitTextUpdate = host.commitTextUpdate
  const uninitializedFiber = new Fiber(HostRoot, null, null, 0)
  const root = new FiberRoot(containerInfo, uninitializedFiber)
  uninitializedFiber.stateNode = root
  roots.push(root)
  return roots.length - 1
}

export function render(rootId: number, element: any): void {
  const root = roots[rootId]
  const current = root.current
  current.updateQueue = element
  current.lanes = mergeLanes(current.lanes, SyncLane)
  root.pendingLanes = mergeLanes(root.pendingLanes, SyncLane)
  performSyncWorkOnRoot(root)
}

export function countFibers(rootId: number): number {
  let count = 0
  let node: Fiber | null = roots[rootId].current
  while (node !== null) {
    count++
    const child: Fiber | null = node.child
    if (child !== null) {
      node = child
      continue
    }
    let cursor: Fiber = node
    let sibling: Fiber | null = cursor.sibling
    while (sibling === null) {
      const parent: Fiber | null = cursor.return
      if (parent === null) return count
      cursor = parent
      sibling = cursor.sibling
    }
    node = sibling
  }
  return count
}

/** Drop a root's tree so the garbage collector can reclaim it. */
export function releaseRoot(rootId: number): void {
  const root = roots[rootId]
  const uninitializedFiber = new Fiber(HostRoot, null, null, 0)
  uninitializedFiber.stateNode = root
  root.current = uninitializedFiber
}
