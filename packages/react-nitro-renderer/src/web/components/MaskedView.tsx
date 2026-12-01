import { useLayoutEffect, type RefAttributes } from 'react'
import type { MaskedView as MaskedViewSpec } from '../../specs/MaskedView.nitro'
import type { MaskedViewProps, ScrollViewContentProps } from '../../types/ComponentProps'
import { viewCss, type CSS } from '../css'
import { MaskedView as MaskedViewHybrid } from '../hybrids/views'
import { adoptElement } from '../hybrids/registry'
import type { WebView } from '../hybrids/WebView'
import { styleSheetText } from '../styleSheet'
import { animationStartEvent } from '../animation/Animator'
import { disabledAttribute, useHostView, withoutPointerEvents } from './host'

function maskedView(element: HTMLElement): MaskedViewHybrid {
  return adoptElement(element, () => new MaskedViewHybrid(), (view: WebView) => view instanceof MaskedViewHybrid)
}

const maskLayerStyle: CSS = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, pointerEvents: 'none', visibility: 'hidden' }
const xhtml = 'http://www.w3.org/1999/xhtml'

function cloneAt(original: Element, root: Element, cloneRoot: Element): Element | undefined {
  const path: number[] = []
  let node: Element | null = original
  while (node !== null && node !== root) {
    const parent: Element | null = node.parentElement
    if (parent === null) return undefined
    path.unshift(Array.from(parent.children).indexOf(node))
    node = parent
  }
  let target: Element | undefined = cloneRoot
  for (const index of path) target = target?.children.item(index) ?? undefined
  return target
}

/** Copies the current value of running animations into the clone, since serialized markup only has the final styles. */
function bakeAnimations(layer: HTMLElement, clone: HTMLElement): void {
  if (typeof layer.getAnimations !== 'function') return
  for (const animation of layer.getAnimations({ subtree: true })) {
    const effect = animation.effect
    if (effect instanceof KeyframeEffect === false || effect.target === null) continue
    const target = cloneAt(effect.target, layer, clone)
    if (target instanceof HTMLElement === false) continue
    const computed = getComputedStyle(effect.target)
    for (const keyframe of effect.getKeyframes()) {
      for (const property of Object.keys(keyframe)) {
        if (property === 'offset' || property === 'easing' || property === 'composite' || property === 'computedOffset') continue
        const name = property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
        target.style.setProperty(name, computed.getPropertyValue(name))
      }
    }
  }
}

/** Renders the mask layer's DOM into an SVG image the host uses as its CSS mask. */
function maskImage(layer: HTMLElement, width: number, height: number): string {
  const clone = document.createElementNS(xhtml, 'div')
  clone.setAttribute('style', `position:relative;width:${width}px;height:${height}px;overflow:hidden;font-family:system-ui,-apple-system,sans-serif`)
  const content = layer.cloneNode(true)
  if (content instanceof HTMLElement) {
    bakeAnimations(layer, content)
    content.style.visibility = 'visible'
  }
  clone.append(content)
  const markup = new XMLSerializer().serializeToString(clone)
  const css = styleSheetText.replace(/[<>&]/g, (character) => character === '<' ? '&lt;' : character === '>' ? '&gt;' : '&amp;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%"><style>${css}</style>${markup}</foreignObject></svg>`
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`
}

function NativeMaskedViewHost(props: ScrollViewContentProps & RefAttributes<MaskedViewSpec>) {
  const [attach, view] = useHostView(maskedView, props.ref, props.gestureRecognizers)
  useLayoutEffect(() => {
    const host = view.current?.element
    const layer = host?.firstElementChild
    if (host === undefined || layer instanceof HTMLElement === false) return
    let frame = 0
    const update = () => {
      frame = 0
      const width = host.offsetWidth
      const height = host.offsetHeight
      const image = width > 0 && height > 0 ? maskImage(layer, width, height) : 'linear-gradient(transparent, transparent)'
      host.style.setProperty('mask-image', image)
      host.style.setProperty('-webkit-mask-image', image)
      host.style.setProperty('mask-size', '100% 100%')
      host.style.setProperty('-webkit-mask-size', '100% 100%')
      host.style.setProperty('mask-repeat', 'no-repeat')
      host.style.setProperty('-webkit-mask-repeat', 'no-repeat')
    }
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }
    update()
    const mutations = new MutationObserver(schedule)
    mutations.observe(layer, { subtree: true, childList: true, attributes: true, characterData: true })
    const resizes = new ResizeObserver(schedule)
    resizes.observe(host)
    resizes.observe(layer)
    let following = 0
    const follow = () => {
      following = 0
      update()
      if (typeof layer.getAnimations === 'function' && layer.getAnimations({ subtree: true }).length > 0) following = requestAnimationFrame(follow)
    }
    const onAnimation = () => {
      if (following === 0) following = requestAnimationFrame(follow)
    }
    layer.addEventListener(animationStartEvent, onAnimation)
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame)
      if (following !== 0) cancelAnimationFrame(following)
      layer.removeEventListener(animationStartEvent, onAnimation)
      mutations.disconnect()
      resizes.disconnect()
    }
  }, [view])
  const css = viewCss(props.layout, props.style)
  return (
    <div className="rn" style={props.isUserInteractionEnabled === false ? withoutPointerEvents(css) : css} aria-disabled={disabledAttribute(props.isUserInteractionEnabled, props.gestureRecognizers !== undefined)} ref={attach}>
      {props.children}
    </div>
  )
}

/**
 * Host view underlying {@linkcode MaskedView}. Its first child supplies the alpha mask;
 * later children supply content.
 */
export const NativeMaskedView = NativeMaskedViewHost

/**
 * Reveals children through the alpha of {@linkcode MaskedViewProps.maskElement}.
 * The mask fills the view, does not participate in content layout, and cannot receive touches.
 */
export function MaskedView({ maskElement, children, ...props }: MaskedViewProps & RefAttributes<MaskedViewSpec>) {
  return (
    <NativeMaskedViewHost {...props}>
      <div className="rn" style={maskLayerStyle}>{maskElement}</div>
      {children}
    </NativeMaskedViewHost>
  )
}
