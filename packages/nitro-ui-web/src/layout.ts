import { browser } from './browser'
import { createWasiImports } from './wasi'

/** A layout node handle: its address in the engine's linear memory. */
export type LayoutNodeRef = number

/** Matches `NLConstraintMode` in `Layout.h`. */
export const MeasureMode = {
  Undefined: 0,
  Exactly: 1,
  AtMost: 2,
} as const
export type MeasureMode = (typeof MeasureMode)[keyof typeof MeasureMode]

export interface LayoutFrame {
  x: number
  y: number
  width: number
  height: number
}

export interface LayoutInsets {
  top: number
  right: number
  bottom: number
  left: number
}

/** A view that owns a layout node, as a native view does. */
export interface LayoutOwner {
  /** Called synchronously from `NLApplyLayout` with the frame relative to the parent, in points. */
  applyLayoutFrame(frame: LayoutFrame): void
  /** Returns the content size for a measured node, excluding padding and border. */
  measure?(width: number, widthMode: number, height: number, heightMode: number): { width: number; height: number }
}

type EngineFunction = (...args: (number | boolean)[]) => number

/** The values `Layout.h` assigns to its enums, which the renderer reads from `nitroLayout`. */
const constants = {
  NLPoint: 0,
  NLPercent: 1,
  NLColumn: 0,
  NLRow: 1,
  NLRowReverse: 2,
  NLColumnReverse: 3,
  NLNoWrap: 0,
  NLWrap: 1,
  NLWrapReverse: 2,
  NLJustifyStart: 0,
  NLJustifyCenter: 1,
  NLJustifyEnd: 2,
  NLJustifySpaceBetween: 3,
  NLJustifySpaceAround: 4,
  NLJustifySpaceEvenly: 5,
  NLAlignAuto: 0,
  NLAlignStretch: 1,
  NLAlignStart: 2,
  NLAlignEnd: 3,
  NLAlignCenter: 4,
  NLAlignBaseline: 5,
  NLAbsolute: 0,
  NLRelative: 1,
  NLStatic: 2,
  NLOverflowVisible: 0,
  NLOverflowHidden: 1,
  NLOverflowScroll: 2,
  NLLeft: 0,
  NLRight: 1,
  NLTop: 2,
  NLBottom: 3,
} as const

/** Functions the renderer calls through `nitroLayout`, exported unchanged by the WebAssembly build. */
const rendererFunctions = [
  'NLParent', 'NLFirstChild', 'NLNextSibling', 'NLChildCount', 'NLAppendChild', 'NLInsertBefore', 'NLRemoveChild',
  'NLSolve', 'NLApplyLayout', 'NLSetWidth', 'NLSetHeight', 'NLSetFlexGrow', 'NLSetFlexShrink', 'NLSetFlexBasis',
  'NLSetFlexDirection', 'NLSetFlexWrap', 'NLSetRowGap', 'NLSetColumnGap', 'NLSetJustifyContent', 'NLSetAlignItems',
  'NLSetAlignSelf', 'NLSetPositionType', 'NLSetOverflow', 'NLSetInset', 'NLSetMargin', 'NLSetPadding', 'NLSetBorder',
  'NLSetHidden', 'NLSetMinWidth', 'NLSetMaxWidth', 'NLSetMinHeight', 'NLSetMaxHeight', 'NLSetAspectRatio',
] as const

interface Engine {
  memory: WebAssembly.Memory
  call: Record<string, EngineFunction>
  results: () => Float32Array
}

interface OwnerRecord {
  owner: WeakRef<LayoutOwner>
  node: LayoutNodeRef
}

let engine: Engine | undefined
let nextViewID = 1
const owners = new Map<number, OwnerRecord>()
const finalizer = new FinalizationRegistry<number>((viewID) => {
  const record = owners.get(viewID)
  owners.delete(viewID)
  if (record !== undefined && engine !== undefined) engine.call.NLDestroy?.(record.node)
})

function loadedEngine(): Engine {
  if (engine === undefined) {
    throw new Error('The web layout engine is not loaded. Start the app through startNitroWeb() from nitro-ui-web.')
  }
  return engine
}

function engineFunction(exports: WebAssembly.Exports, name: string): EngineFunction {
  const value = exports[name]
  if (typeof value !== 'function') {
    throw new Error(`The web layout engine does not export ${name}. Rebuild it with the matching nitro-ui-layout version.`)
  }
  return (...args) => {
    const result: unknown = Reflect.apply(value, undefined, args)
    return typeof result === 'number' ? result : 0
  }
}

function reportCallbackError(error: unknown) {
  // A throw would unwind through the engine's frames and leave its solve half-finished.
  globalThis.reportError(error)
}

/** Loads a layout provider's `layout.wasm` and installs `globalThis.nitroLayout`. */
export async function loadLayoutEngine(source: string | URL | ArrayBuffer): Promise<void> {
  if (engine !== undefined) return
  let memory: WebAssembly.Memory | undefined
  const getMemory = () => {
    if (memory === undefined) throw new Error('The layout engine used memory before it was initialized.')
    return memory
  }
  const imports: WebAssembly.Imports = {
    wasi_snapshot_preview1: createWasiImports(getMemory),
    nitroLayout: {
      measure(viewID: number, width: number, widthMode: number, height: number, heightMode: number) {
        const owner = owners.get(viewID)?.owner.deref()
        let size = { width: 0, height: 0 }
        try {
          if (owner?.measure !== undefined) size = owner.measure(width, widthMode, height, heightMode)
        } catch (error) {
          reportCallbackError(error)
        }
        loadedEngine().call.NLWebSetMeasuredSize?.(size.width, size.height)
      },
      applyFrame(viewID: number, x: number, y: number, width: number, height: number) {
        const owner = owners.get(viewID)?.owner.deref()
        try {
          owner?.applyLayoutFrame({ x: x, y: y, width: width, height: height })
        } catch (error) {
          reportCallbackError(error)
        }
      },
    },
  }
  let instance: WebAssembly.Instance
  if (source instanceof ArrayBuffer) {
    const result = await WebAssembly.instantiate(source, imports)
    instance = result.instance
  } else {
    const response = await browser.fetch(source)
    if (response.ok === false) throw new Error(`Loading the layout engine from ${source} failed with HTTP ${response.status}.`)
    const result = await WebAssembly.instantiateStreaming(response, imports)
    instance = result.instance
  }
  const exports = instance.exports
  const exportedMemory = exports.memory
  if (!(exportedMemory instanceof WebAssembly.Memory)) throw new Error('The web layout engine does not export its memory.')
  memory = exportedMemory
  const initialize = engineFunction(exports, '_initialize')
  initialize()

  const call: Record<string, EngineFunction> = {}
  const names = [...rendererFunctions, 'NLDestroy', 'NLSetScale', 'NLMarkDirty', 'NLIsDirty',
    'NLWebCreate', 'NLWebSetMeasured', 'NLWebSetMeasuredSize', 'NLWebResults', 'NLWebLoadFrame', 'NLWebLoadInsets']
  for (const name of names) call[name] = engineFunction(exports, name)
  const resultsPointer = engineFunction(exports, 'NLWebResults')()
  let resultsBuffer = exportedMemory.buffer
  let results = new Float32Array(resultsBuffer, resultsPointer, 4)
  engine = {
    memory: exportedMemory,
    call: call,
    results: () => {
      // Growing the memory replaces its buffer.
      if (exportedMemory.buffer !== resultsBuffer) {
        resultsBuffer = exportedMemory.buffer
        results = new Float32Array(resultsBuffer, resultsPointer, 4)
      }
      return results
    },
  }

  const api: Record<string, unknown> = {
    ...constants,
    NLNullNode: () => 0,
    NLNodeFromHandle: (handle: number) => handle,
  }
  for (const name of rendererFunctions) api[name] = call[name]
  Object.defineProperty(globalThis, 'nitroLayout', { value: Object.freeze(api), configurable: true })
  watchDisplayScale()
}

function watchDisplayScale() {
  let scale = globalThis.devicePixelRatio
  const update = () => {
    const query = globalThis.matchMedia(`(resolution: ${scale}dppx)`)
    query.addEventListener('change', () => {
      scale = globalThis.devicePixelRatio
      for (const record of owners.values()) loadedEngine().call.NLSetScale?.(record.node, scale)
      update()
    }, { once: true })
  }
  update()
}

function callEngine(name: string, ...args: (number | boolean)[]): number {
  const engineCall = loadedEngine().call[name]
  if (engineCall === undefined) throw new Error(`The web layout engine has no ${name}.`)
  return engineCall(...args)
}

/** Operations the browser host performs on layout nodes, mirroring the native views' direct calls. */
export const layout = {
  /** Creates a node owned by {@linkcode owner}. It is destroyed when the owner is garbage collected. */
  create(owner: LayoutOwner, measured = false): LayoutNodeRef {
    const viewID = nextViewID++
    const node = callEngine('NLWebCreate', globalThis.devicePixelRatio, viewID)
    if (measured) callEngine('NLWebSetMeasured', node, viewID, true)
    owners.set(viewID, { owner: new WeakRef(owner), node: node })
    finalizer.register(owner, viewID)
    return node
  },
  markDirty(node: LayoutNodeRef): void {
    callEngine('NLMarkDirty', node)
  },
  isDirty(node: LayoutNodeRef): boolean {
    return callEngine('NLIsDirty', node) !== 0
  },
  /** Solves the tree rooted at {@linkcode node} and applies frames. NaN leaves a dimension intrinsic. */
  solve(node: LayoutNodeRef, width: number, height: number): void {
    callEngine('NLSolve', node, width, height)
    callEngine('NLApplyLayout', node)
  },
  setWidth(node: LayoutNodeRef, points: number): void {
    callEngine('NLSetWidth', node, points, constants.NLPoint)
  },
  setHeight(node: LayoutNodeRef, points: number): void {
    callEngine('NLSetHeight', node, points, constants.NLPoint)
  },
  parent(node: LayoutNodeRef): LayoutNodeRef {
    return callEngine('NLParent', node)
  },
  frame(node: LayoutNodeRef): LayoutFrame {
    callEngine('NLWebLoadFrame', node)
    const [x = 0, y = 0, width = 0, height = 0] = loadedEngine().results()
    return { x: x, y: y, width: width, height: height }
  },
  /** Padding plus border on each edge, from the last solve. */
  insets(node: LayoutNodeRef): LayoutInsets {
    callEngine('NLWebLoadInsets', node)
    const [top = 0, right = 0, bottom = 0, left = 0] = loadedEngine().results()
    return { top: top, right: right, bottom: bottom, left: left }
  },
}
