import type { WebView } from './WebView'

const views = new WeakMap<Element, WebView>()

export function viewForElement(element: Element): WebView | undefined {
  return views.get(element)
}

export function registerElement(element: Element, view: WebView): void {
  views.set(element, view)
}

/** Returns the view facade for a rendered element, creating it on first use. */
export function adoptElement<View extends WebView>(element: HTMLElement, create: () => View, isView: (view: WebView) => view is View): View {
  const existing = views.get(element)
  if (existing !== undefined && isView(existing)) return existing
  const view = create()
  view.adopt(element)
  return view
}
