import { useContext, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { RendererContext } from '../contexts/RendererContext'
import { applyLayoutProps } from '../LayoutPropSetters'
import type { ViewRef } from '../components/View'
import type { LayoutStyleProps } from '../types/LayoutStyleProps'
import { useRootContext } from './useRootContext'

export interface KeyboardGeometry {
  /** How far the docked keyboard reaches above the bottom edge of the screen's root view, in points. */
  height: number
  /** The height the keyboard is moving to. Equal to `height` while the keyboard rests. */
  targetHeight: number
}

/**
 * Layout that follows the keyboard along a path the caller decides.
 *
 * `layout` maps the keyboard's height to the layout of one view. iOS calls it for every keyframe of a keyboard
 * transition before the transition starts, and animates the view through the frames that result. Android calls it
 * on every frame. Either way no component renders while the keyboard moves, so `layout` must only depend on its
 * argument and on values from the last render.
 *
 * Pass the result to the view: `<View {...useKeyboardLayout(...)} />`.
 */
export function useKeyboardLayout(layout: (keyboard: KeyboardGeometry) => LayoutStyleProps): {
  ref: RefObject<ViewRef | null>
  layout: LayoutStyleProps
} {
  const controller = useRootContext()
  const renderer = useContext(RendererContext)
  const [keyboard, setKeyboard] = useState<KeyboardGeometry>(() => {
    const height = controller.keyboardHeight
    return { height: height, targetHeight: height }
  })
  const view = useRef<ViewRef>(null)
  const rendered = layout(keyboard)
  const current = useRef({ layout: layout, applied: rendered })

  useLayoutEffect(() => {
    // React has just applied the rendered layout.
    current.current = { layout: layout, applied: rendered }
  })

  useLayoutEffect(() => {
    const subscription = controller.addOnKeyboardHeightChangedListener((height, targetHeight) => {
      const next: KeyboardGeometry = { height: height, targetHeight: targetHeight }
      const target = view.current
      if (target !== null && renderer !== undefined) {
        const nextLayout = current.current.layout(next)
        applyLayoutProps(target, nextLayout, current.current.applied)
        current.current.applied = nextLayout
        // The frames of this pass belong to the keyframe that is being laid out.
        renderer.flushLayout()
      }
      // React takes over again once the keyboard rests.
      if (height === targetHeight) setKeyboard(next)
    })
    return subscription.remove
  }, [controller, renderer])

  return { ref: view, layout: rendered }
}
