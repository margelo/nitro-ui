import { useLayoutEffect, type RefAttributes } from 'react'
import type { ImageView as ImageViewSpec, ResizeMode } from '../../specs/Image/ImageView.nitro'
import type { ImageProps } from '../../types/ComponentProps'
import { processColor } from '../../ColorValue'
import { colorToCss, viewCss, type CSS } from '../css'
import { ImageView } from '../hybrids/ImageView'
import { adoptElement } from '../hybrids/registry'
import type { WebView } from '../hybrids/WebView'
import { disabledAttribute, useHostView, withoutPointerEvents } from './host'

function imageView(element: HTMLElement): ImageView {
  return adoptElement(element, () => new ImageView(), (view: WebView) => view instanceof ImageView)
}

const sizes: Record<ResizeMode, string> = {
  cover: 'cover',
  contain: 'contain',
  center: 'auto',
  stretch: '100% 100%',
}
const sized = new WeakMap<CSS, Map<ResizeMode, CSS>>()

function resizedCss(css: CSS, mode: ResizeMode | undefined): CSS {
  if (mode === undefined || mode === 'cover') return css
  let byMode = sized.get(css)
  if (byMode === undefined) {
    byMode = new Map()
    sized.set(css, byMode)
  }
  const cached = byMode.get(mode)
  if (cached !== undefined) return cached
  const next: CSS = { ...css, backgroundSize: sizes[mode], '--rn-image-size': sizes[mode] }
  byMode.set(mode, next)
  return next
}

const tinted = new WeakMap<CSS, Map<string, CSS>>()

/** Adds the color that `.rn-image[data-rn-tinted]` paints through the image's alpha. */
function tintedCss(css: CSS, tint: string | undefined): CSS {
  if (tint === undefined) return css
  let byTint = tinted.get(css)
  if (byTint === undefined) {
    byTint = new Map()
    tinted.set(css, byTint)
  }
  const cached = byTint.get(tint)
  if (cached !== undefined) return cached
  const next: CSS = { ...css, '--rn-tint': tint }
  byTint.set(tint, next)
  return next
}

/** Displays an image or image loader. The ref exposes the native-compatible image view. */
export function Image(props: ImageProps & RefAttributes<ImageViewSpec>) {
  const { layout, style, image, resizeMode, decodeSize, recyclingKey, ref, gestureRecognizers, isUserInteractionEnabled } = props
  const [attach, view] = useHostView(imageView, ref, gestureRecognizers)

  useLayoutEffect(() => {
    view.current?.update(image, recyclingKey)
  }, [image, recyclingKey, view])

  useLayoutEffect(() => {
    const current = view.current
    if (current === null) return
    return () => {
      current.image = undefined
    }
  }, [view])

  useLayoutEffect(() => {
    const current = view.current
    if (current !== null) current.decodeSize = decodeSize
  }, [decodeSize, view])

  const tint = style?.tintColor === undefined ? undefined : colorToCss(processColor(style.tintColor))
  const css = tintedCss(resizedCss(viewCss(layout, style), resizeMode), tint)
  return (
    <div
      className="rn rn-image"
      style={isUserInteractionEnabled === false ? withoutPointerEvents(css) : css}
      data-rn-tinted={tint === undefined ? undefined : ''}
      aria-disabled={disabledAttribute(isUserInteractionEnabled, gestureRecognizers !== undefined)}
      ref={attach}
    />
  )
}
