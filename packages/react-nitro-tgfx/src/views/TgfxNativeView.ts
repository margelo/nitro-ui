import type { HybridObject } from 'nitro-core'
import {
  createElement,
  useImperativeHandle,
  useRef,
  type ReactElement,
  type Ref,
} from 'react'
import {
  registerView,
  viewPropsSetters,
  type ViewProps,
} from 'react-nitro-renderer'
import {
  TgfxView,
  type TgfxViewMethods,
  type TgfxViewProps,
} from '../specs/TgfxView.nitro'

type TgfxNativeViewProps = TgfxViewProps & ViewProps<number>

declare module 'react-nitro-renderer' {
  interface ViewDefinitionMap {
    TgfxView: { view: TgfxView; props: TgfxNativeViewProps }
  }
}

const TgfxHostView = registerView('TgfxView', () => new TgfxView(), {
  ...viewPropsSetters,
  inHierarchy: (view, inHierarchy) => {
    view.inHierarchy = inHierarchy
  },
  opaque: (view, opaque) => {
    view.opaque = opaque
  },
})

export type TgfxViewRef = HybridObject & TgfxViewProps & TgfxViewMethods

const views = new WeakMap<HybridObject, TgfxView>()

// TODO: Hand out the native view itself, as upstream does, and delete `refOf` once https://github.com/swiftlang/swift/issues/83373 is fixed and `TgfxView` declares the `TgfxViewMethods` signatures again.
function refOf(view: TgfxView): TgfxViewRef {
  const ref: TgfxViewRef = {
    toString: () => view.toString(),
    equals: (other) => view.equals(views.get(other) ?? other),
    dispose: () => view.dispose(),
    get inHierarchy(): boolean {
      return view.inHierarchy
    },
    set inHierarchy(inHierarchy: boolean) {
      view.inHierarchy = inHierarchy
    },
    get opaque(): boolean {
      return view.opaque
    },
    set opaque(opaque: boolean) {
      view.opaque = opaque
    },
    setScene: (scene, strings, awaitValues) =>
      view.setScene(() => scene, strings, awaitValues),
    invalidate: () => view.invalidate(),
    setValues: (values) => view.setValues(values),
    bindValues: (values) => view.bindValues(() => values),
    pushValues: () => view.pushValues(),
    setStringValues: (indices, values) =>
      view.setStringValues(indices, values),
    setViewport: (viewport) => view.setViewport(viewport),
    setColorSpace: (colorSpace) => view.setColorSpace(colorSpace),
    hitTest: (x, y, precise) => view.hitTest(x, y, precise),
    snapshot: async (options) => {
      const snapshot = await view.snapshot(options)
      return {
        data: snapshot.data(),
        width: snapshot.width,
        height: snapshot.height,
        format: snapshot.format,
      }
    },
    save: (path, options) => view.save(path, options),
  }
  views.set(ref, view)
  return ref
}

/**
 * The host component for the native tgfx canvas. Most users render the
 * higher-level {@link Canvas} instead, but this is exported so advanced callers
 * can obtain a {@link TgfxViewRef} through `ref` and call `setScene`,
 * `setValues` and the other native methods directly.
 */
export function TgfxNativeView({
  ref,
  ...props
}: TgfxNativeViewProps & { ref?: Ref<TgfxViewRef> }): ReactElement {
  const view = useRef<TgfxView | null>(null)
  useImperativeHandle(ref, () => {
    if (view.current == null) {
      throw new Error('[tgfx] the native canvas view was not created')
    }
    return refOf(view.current)
  }, [])
  return createElement(TgfxHostView, { ...props, ref: view })
}
