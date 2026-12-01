import { useLayoutEffect } from 'react'
import type { ScrollViewProps } from '../../types/ComponentProps'
import type { LayoutStyleProps } from '../../types/LayoutStyleProps'
import { viewCss, type CSS } from '../css'
import { adoptElement } from '../hybrids/registry'
import { ScrollView as ScrollViewHybrid } from '../hybrids/views'
import type { WebView } from '../hybrids/WebView'
import { disabledAttribute, useHostView, withLayoutDefaults, withoutPointerEvents } from './host'

function scrollView(element: HTMLElement): ScrollViewHybrid {
  return adoptElement(element, () => new ScrollViewHybrid(), (view: WebView) => view instanceof ScrollViewHybrid)
}

const defaultLayout: LayoutStyleProps = { flex: 1 }
const scrollable = new WeakMap<CSS, CSS>()

/** Removes clipping from a layout so the element keeps its scrolling overflow. */
export function scrollContainerCss(css: CSS): CSS {
  if (css.overflow === undefined) return css
  const cached = scrollable.get(css)
  if (cached !== undefined) return cached
  const next: CSS = { ...css }
  delete next.overflow
  scrollable.set(css, next)
  return next
}

/** A scrolling container holding one {@linkcode ScrollViewContent}. The ref exposes the native-compatible scroll view. */
export function ScrollView(props: ScrollViewProps) {
  const { layout, style, gestureRecognizers, isUserInteractionEnabled, children } = props
  const { showsVerticalScrollIndicator, showsHorizontalScrollIndicator, contentInsetAdjustmentBehavior } = props
  const [attach, view] = useHostView(scrollView, undefined, gestureRecognizers)

  // Applied through the view, like native prop setters, so React never replaces classes that gestures add.
  useLayoutEffect(() => {
    const current = view.current
    if (current === null) return
    current.showsVerticalScrollIndicator = showsVerticalScrollIndicator ?? true
    current.showsHorizontalScrollIndicator = showsHorizontalScrollIndicator ?? true
    current.contentInsetAdjustmentBehavior = contentInsetAdjustmentBehavior ?? 'automatic'
  }, [view, showsVerticalScrollIndicator, showsHorizontalScrollIndicator, contentInsetAdjustmentBehavior])

  const css = scrollContainerCss(viewCss(withLayoutDefaults(defaultLayout, layout), style))
  return (
    <div className="rn rn-scroll" style={isUserInteractionEnabled === false ? withoutPointerEvents(css) : css} aria-disabled={disabledAttribute(isUserInteractionEnabled, gestureRecognizers !== undefined)} ref={attach}>
      {children}
    </div>
  )
}
