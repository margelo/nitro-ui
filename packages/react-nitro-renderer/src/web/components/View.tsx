import type { RefAttributes } from 'react'
import type { ContainerView as ContainerViewSpec } from '../../specs/ContainerView.nitro'
import type { Label as LabelSpec } from '../../specs/Label.nitro'
import type { ScrollViewContent as ScrollViewContentSpec } from '../../specs/ScrollViewContent.nitro'
import type { ScrollViewContentProps, TextProps } from '../../types/ComponentProps'
import type { ViewProps } from '../../types/ViewProps'
import { textCss, typographyCss, viewCss } from '../css'
import { adoptElement } from '../hybrids/registry'
import { ContainerView, Label, ScrollViewContent as ScrollViewContentView } from '../hybrids/views'
import type { WebView } from '../hybrids/WebView'
import { disabledAttribute, hostRef, withoutPointerEvents, withPointerEvents } from './host'

function containerView(element: HTMLElement): ContainerView {
  return adoptElement(element, () => new ContainerView(), (view: WebView) => view instanceof ContainerView)
}

function label(element: HTMLElement): Label {
  return adoptElement(element, () => new Label(), (view: WebView) => view instanceof Label)
}

function scrollViewContent(element: HTMLElement): ScrollViewContentView {
  return adoptElement(element, () => new ScrollViewContentView(), (view: WebView) => view instanceof ScrollViewContentView)
}

/** A flexbox container rendered as a `<div>`. The ref exposes the native-compatible view. */
export function View(props: ViewProps & RefAttributes<ContainerViewSpec>) {
  const css = viewCss(props.layout, props.style)
  return (
    <div
      className="rn"
      style={props.isUserInteractionEnabled === false ? withoutPointerEvents(css) : css}
      aria-disabled={disabledAttribute(props.isUserInteractionEnabled, props.gestureRecognizers !== undefined)}
      ref={hostRef(containerView, props.ref, props.gestureRecognizers)}
    >
      {props.children}
    </div>
  )
}

export function ScrollViewContent(props: ScrollViewContentProps & RefAttributes<ScrollViewContentSpec>) {
  const css = viewCss(props.layout, props.style)
  return (
    <div
      className="rn rn-scroll-content"
      style={props.isUserInteractionEnabled === false ? withoutPointerEvents(css) : css}
      aria-disabled={disabledAttribute(props.isUserInteractionEnabled, props.gestureRecognizers !== undefined)}
      ref={hostRef(scrollViewContent, props.ref, props.gestureRecognizers)}
    >
      {props.children}
    </div>
  )
}

/** Displays a string with the given typography. The ref exposes the native-compatible label. */
export function Text(props: TextProps & RefAttributes<LabelSpec>) {
  const children = props.children
  const content = children === undefined ? props.text : Array.isArray(children) ? children.join('') : children
  const css = textCss(viewCss(props.layout, props.style), typographyCss(props))
  return (
    <div
      className="rn rn-text"
      style={props.isUserInteractionEnabled === undefined ? css : props.isUserInteractionEnabled ? withPointerEvents(css) : withoutPointerEvents(css)}
      aria-disabled={disabledAttribute(props.isUserInteractionEnabled, props.gestureRecognizers !== undefined)}
      ref={hostRef(label, props.ref, props.gestureRecognizers)}
    >
      {content}
    </div>
  )
}
