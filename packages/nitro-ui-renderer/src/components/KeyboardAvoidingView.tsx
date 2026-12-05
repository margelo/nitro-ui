import { useContext, useLayoutEffect, useRef, useState } from 'react'
import { RendererContext } from '../contexts/RendererContext'
import { useKeyboardLayout } from '../hooks/useKeyboardLayout'
import { useRootContext } from '../hooks/useRootContext'
import { useSafeAreaInsets } from '../hooks/useSafeAreaInsets'
import type { LayoutStyleProps } from '../types/LayoutStyleProps'
import { View, type ViewProps, type ViewRef } from './View'

export interface KeyboardAvoidingViewProps extends ViewProps {
  /** Layout of the children inside the visible area. */
  contentLayout?: Omit<LayoutStyleProps, 'position' | 'top' | 'right' | 'bottom' | 'left' | 'width' | 'height'>
}

/** Fits its content above the docked keyboard and the bottom safe area. Defaults to `flex: 1`. */
export function KeyboardAvoidingView({ children, layout, contentLayout, ...props }: KeyboardAvoidingViewProps) {
  const controller = useRootContext()
  const renderer = useContext(RendererContext)
  const { bottom: safeAreaBottom } = useSafeAreaInsets()
  const ref = useRef<ViewRef>(null)
  const [bounds, setBounds] = useState({ height: 0, bottomGap: 0 })

  useLayoutEffect(() => {
    const view = ref.current
    if (view === null || renderer === undefined) return

    const root = controller.view
    let previous: typeof bounds | undefined
    const updateBounds = () => {
      const { height } = view.getFrame()
      const rootFrame = root.getFrameInWindow()
      const frame = view.getFrameInWindow()
      const bottomGap = rootFrame.y + rootFrame.height - (frame.y + frame.height)
      if (previous?.height === height && previous.bottomGap === bottomGap) return
      previous = { height: height, bottomGap: bottomGap }
      setBounds(previous)
    }

    const removeLayoutListener = renderer.addLayoutListener(updateBounds)
    updateBounds()
    return removeLayoutListener
  }, [controller, renderer])

  const content = useKeyboardLayout((keyboard) => {
    // The content rests on the safe area until the keyboard reaches it, then stays on top of the keyboard.
    const covered = Math.max(safeAreaBottom, keyboard.height) - bounds.bottomGap
    const bottomInset = Math.min(bounds.height, Math.max(0, covered))
    return { ...contentLayout, position: 'absolute', top: 0, right: 0, bottom: bottomInset, left: 0 }
  })

  return (
    <View {...props} ref={ref} layout={{ flex: 1, ...layout }}>
      {/* Keep the measured bounds fixed while the keyboard changes the space inside them. */}
      <View {...content}>
        {children}
      </View>
    </View>
  )
}
