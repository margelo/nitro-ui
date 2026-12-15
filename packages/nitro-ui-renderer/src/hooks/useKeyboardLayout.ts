import { useContext, useMemo, useState } from 'react'
import { RendererContext } from '../contexts/RendererContext'
import {
  KeyboardLayoutBinding,
  keyboardFollower,
  type KeyboardGeometry,
  type KeyboardLayoutProps,
  type KeyboardStyleProps,
} from '../KeyboardLayoutBinding'
import { useRootContext } from './useRootContext'

export type { KeyboardGeometry, KeyboardLayoutProps, KeyboardStyleProps }

/**
 * Layout and style that follow the keyboard along a path the caller decides.
 *
 * `layout` maps the keyboard's height to the props of a view that depend on it: layout props, and the style props in
 * {@linkcode KeyboardStyleProps}. Spread the result into the view's `layout`, its `style`, or both, next to the props
 * that do not depend on the keyboard: `<View layout={{ flex: 1, ...keyboard }} style={{ opacity: 1, ...keyboard }} />`.
 * Each prop takes its own keys from the result, and they take precedence over the props next to them. The results of
 * several hooks can go into one prop: where they return the same key, the result that is spread last decides it.
 *
 * iOS calls `layout` for every keyframe of a keyboard transition before the transition starts, and animates the view
 * through the frames and style values that result. Android calls it on every frame. Either way no component renders
 * while the keyboard moves, so `layout` must only depend on its argument and on values from the last render.
 */
export function useKeyboardLayout(layout: (keyboard: KeyboardGeometry) => KeyboardLayoutProps): KeyboardLayoutProps {
  const controller = useRootContext()
  const flushLayout = useContext(RendererContext)?.flushLayout
  if (flushLayout === undefined) {
    throw new Error('useKeyboardLayout must be used inside a NitroUI root created by renderRoot().')
  }
  // Results of this hook share a key, and results of other hooks have their own, so several can go into one prop.
  const [key] = useState(() => Symbol('useKeyboardLayout'))
  // A new function makes new props, so the views get it even where the props around them are memoized.
  return useMemo(() => {
    const follower = keyboardFollower(controller, flushLayout)
    return new KeyboardLayoutBinding(follower, layout, key).props()
  }, [controller, flushLayout, layout, key])
}
