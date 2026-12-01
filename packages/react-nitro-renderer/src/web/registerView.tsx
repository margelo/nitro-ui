import { createElement, useCallback, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode, type RefAttributes } from 'react'
import type { ReconcilerElementType } from '../types/ReactNitroReconcilerHostConfig'
import type { ViewDefinitionMap, ViewPropsMap } from '../types/ViewPropsUpdater'
import { arePropArraysEqual } from '../utils/arePropArraysEqual'
import { assignRef } from './components/host'
import { WebView } from './hybrids/WebView'

type ViewFactoryMap = {
  [Type in ReconcilerElementType]: (props: ViewPropsMap[Type]) => ViewDefinitionMap[Type]['view']
}

type ViewPropSetterMap = {
  [Type in ReconcilerElementType]: {
    [PropName in keyof ViewPropsMap[Type]]: (
      view: ViewDefinitionMap[Type]['view'],
      propValue: ViewPropsMap[Type][PropName],
      previousPropValue?: ViewPropsMap[Type][PropName],
    ) => void
  }
}

type HostComponent<Type extends ReconcilerElementType> = ComponentType<
  ViewPropsMap[Type] & RefAttributes<ViewDefinitionMap[Type]['view']>
>

const skipped = new Set(['children', 'ref', 'key'])

function isReactNode(value: unknown): value is ReactNode {
  return typeof value !== 'function' && typeof value !== 'symbol'
}

function applyProps(view: WebView, setters: object, props: object, previous: object | undefined): void {
  if (previous !== undefined) {
    for (const key of Object.keys(previous)) {
      if (key in props || skipped.has(key)) continue
      const previousValue: unknown = Reflect.get(previous, key)
      if (previousValue === undefined) continue
      const setter: unknown = Reflect.get(setters, key)
      if (typeof setter === 'function') Reflect.apply(setter, undefined, [view, undefined, previousValue])
    }
  }
  for (const key of Object.keys(props)) {
    if (skipped.has(key)) continue
    const setter: unknown = Reflect.get(setters, key)
    if (typeof setter !== 'function') continue
    const value: unknown = Reflect.get(props, key)
    const previousValue: unknown = previous === undefined ? undefined : Reflect.get(previous, key)
    if (previous !== undefined && value === previousValue) continue
    if (Array.isArray(value) && Array.isArray(previousValue) && arePropArraysEqual(value, previousValue)) continue
    Reflect.apply(setter, undefined, [view, value, previousValue])
  }
}

/**
 * Registers a host view and returns its component. On the web the component renders an element that the
 * factory's view adopts, then applies {@linkcode propSetters} after each commit like the native renderer does.
 */
export function registerView<Type extends ReconcilerElementType>(
  type: Type,
  factory: ViewFactoryMap[NoInfer<Type>],
  propSetters?: Partial<ViewPropSetterMap[NoInfer<Type>]>,
): HostComponent<Type> {
  const setters: object = propSetters ?? {}
  function Host(props: ViewPropsMap[Type] & RefAttributes<ViewDefinitionMap[Type]['view']>) {
    const [created] = useState(() => factory(props))
    const view = WebView.from(created)
    const previous = useRef<object | undefined>(undefined)
    const ref = props.ref
    const attach = useCallback((element: HTMLElement | null) => {
      if (element === null) return
      view.adopt(element)
      return assignRef(ref, created)
    }, [view, created, ref])
    useLayoutEffect(() => {
      applyProps(view, setters, props, previous.current)
      previous.current = props
      view.afterUpdate()
    })
    useLayoutEffect(() => () => view.setGestureRecognizers(undefined), [view])
    const children: unknown = Reflect.get(props, 'children')
    return createElement(view.hostTagName, { className: view.hostClassName, ref: attach, 'data-rn-type': type }, isReactNode(children) ? children : null)
  }
  Host.displayName = type
  return Host
}
