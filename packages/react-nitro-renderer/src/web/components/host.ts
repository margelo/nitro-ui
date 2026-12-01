import { useCallback, useRef, type Ref, type RefCallback, type RefObject } from 'react'
import type { GestureRecognizer } from '../../specs/Gestures/GestureRecognizer.nitro'
import type { View as ViewSpec } from '../../specs/View.nitro'
import type { LayoutStyleProps } from '../../types/LayoutStyleProps'
import type { CSS } from '../css'
import type { WebView } from '../hybrids/WebView'

export type GestureFactory = (view: ViewSpec) => GestureRecognizer[]

export function assignRef<Value>(ref: Ref<Value> | undefined, value: Value): () => void {
  if (ref == null) return () => {}
  if (typeof ref === 'function') {
    const cleanup = ref(value)
    return typeof cleanup === 'function' ? cleanup : () => { ref(null) }
  }
  ref.current = value
  return () => {
    ref.current = null
  }
}

interface GestureBinding {
  readonly factory: GestureFactory
  attached: number
}

const bindings = new WeakMap<WebView, GestureBinding>()

/**
 * Attaches the recognizers a `gestureRecognizers` prop creates. Like the native prop setter, the factory runs again
 * only when the prop changes, so a re-attached ref keeps in-flight gestures. Detaching waits for the end of the commit.
 */
export function bindGestures(view: WebView, factory: GestureFactory | undefined): () => void {
  if (factory === undefined) return () => {}
  const existing = bindings.get(view)
  let binding: GestureBinding
  if (existing !== undefined && existing.factory === factory) {
    existing.attached++
    binding = existing
  } else {
    binding = { factory: factory, attached: 1 }
    bindings.set(view, binding)
    view.setGestureRecognizers(factory(view))
  }
  return () => {
    binding.attached--
    queueMicrotask(() => {
      if (bindings.get(view) !== binding || binding.attached > 0) return
      bindings.delete(view)
      view.setGestureRecognizers(undefined)
    })
  }
}

function attach<Public, View extends WebView & Public>(element: HTMLElement, create: (element: HTMLElement) => View, ref: Ref<Public> | undefined, gestures: GestureFactory | undefined): () => void {
  const view = create(element)
  const unbind = bindGestures(view, gestures)
  const release = assignRef<Public>(ref, view)
  return () => {
    unbind()
    release()
  }
}

const noRef = {}
const noGestures = {}
const refCache = new WeakMap<object, WeakMap<object, WeakMap<object, RefCallback<HTMLElement>>>>()

/**
 * Returns a stable ref callback that resolves the element to its view facade, attaches gesture recognizers
 * and forwards the view to the caller's ref. Returns undefined when neither is needed, so plain views cost nothing.
 */
export function hostRef<Public, View extends WebView & Public>(
  create: (element: HTMLElement) => View,
  ref: Ref<Public> | undefined,
  gestures: GestureFactory | undefined,
): RefCallback<HTMLElement> | undefined {
  if (ref == null && gestures === undefined) return undefined
  let byRef = refCache.get(create)
  if (byRef === undefined) {
    byRef = new WeakMap()
    refCache.set(create, byRef)
  }
  const refKey = ref ?? noRef
  let byGestures = byRef.get(refKey)
  if (byGestures === undefined) {
    byGestures = new WeakMap()
    byRef.set(refKey, byGestures)
  }
  const gestureKey = gestures ?? noGestures
  const cached = byGestures.get(gestureKey)
  if (cached !== undefined) return cached
  const callback: RefCallback<HTMLElement> = (element) => {
    if (element === null) return
    return attach(element, create, ref ?? undefined, gestures)
  }
  byGestures.set(gestureKey, callback)
  return callback
}

/** Hook form of {@linkcode hostRef} for components that also drive their view from effects. */
export function useHostView<Public, View extends WebView & Public>(
  create: (element: HTMLElement) => View,
  ref: Ref<Public> | undefined,
  gestures: GestureFactory | undefined,
): [RefCallback<HTMLElement>, RefObject<View | null>] {
  const viewRef = useRef<View | null>(null)
  const callback = useCallback((element: HTMLElement | null) => {
    if (element === null) return
    const release = attach<Public, View>(element, (target) => {
      const view = create(target)
      viewRef.current = view
      return view
    }, ref ?? undefined, gestures)
    return () => {
      release()
      viewRef.current = null
    }
  }, [create, ref, gestures])
  return [callback, viewRef]
}

/**
 * Tells assistive technology that a control ignores interaction, since `pointer-events` alone does not. Only
 * controls get it: on native, disabling interaction on a decorative view has no effect on accessibility.
 */
export function disabledAttribute(isUserInteractionEnabled: boolean | undefined, control: boolean): true | undefined {
  return isUserInteractionEnabled === false && control ? true : undefined
}

const interactive = new WeakMap<CSS, CSS>()

/**
 * Text ignores touches by default, like UILabel, unless interaction is enabled explicitly. Inheriting keeps an
 * ancestor's `isUserInteractionEnabled={false}` in effect, as on native.
 */
export function withPointerEvents(css: CSS): CSS {
  const cached = interactive.get(css)
  if (cached !== undefined) return cached
  const next: CSS = { ...css, pointerEvents: 'inherit' }
  interactive.set(css, next)
  return next
}

const pointerless = new WeakMap<CSS, CSS>()

export function withoutPointerEvents(css: CSS): CSS {
  const cached = pointerless.get(css)
  if (cached !== undefined) return cached
  const next: CSS = { ...css, pointerEvents: 'none' }
  pointerless.set(css, next)
  return next
}

const defaultsCache = new WeakMap<LayoutStyleProps, WeakMap<LayoutStyleProps, LayoutStyleProps>>()

/** Merges component layout defaults under the caller's layout, keeping the result stable for an unchanged layout object. */
export function withLayoutDefaults(defaults: LayoutStyleProps, layout: LayoutStyleProps | undefined): LayoutStyleProps {
  if (layout === undefined) return defaults
  let byLayout = defaultsCache.get(defaults)
  if (byLayout === undefined) {
    byLayout = new WeakMap()
    defaultsCache.set(defaults, byLayout)
  }
  const cached = byLayout.get(layout)
  if (cached !== undefined) return cached
  const merged: LayoutStyleProps = { ...defaults, ...layout }
  byLayout.set(layout, merged)
  return merged
}
