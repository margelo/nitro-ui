import { browser } from 'nitro-ui-web'
import type { MaskedView } from '../src/specs/MaskedView.nitro'
import type { View } from '../src/specs/View.nitro'
import { WebView } from './View'

const xhtml = 'http://www.w3.org/1999/xhtml'

/**
 * Masks the children after the first with the first child's alpha. Browsers can only mask with an image,
 * so the mask subtree is serialized into an SVG `foreignObject` and used as the CSS mask image.
 * Canvases inside the mask, such as images, draw from their current pixels; mask animations show their end state.
 */
export class WebMaskedView extends WebView implements MaskedView {
  readonly #maskHost = document.createElement('div')
  readonly #content = document.createElement('div')
  #children: WebView[] = []
  #observer: MutationObserver | undefined
  #frameRequest: number | undefined

  constructor() {
    super()
    this.#maskHost.setAttribute('aria-hidden', 'true')
    // Laid out like a child so its subtree has sizes, but never painted.
    this.#maskHost.style.cssText = 'position:absolute;inset:0;visibility:hidden;pointer-events:none;'
    this.#content.style.cssText = 'position:absolute;inset:0;'
    this.element.append(this.#maskHost, this.#content)
  }

  protected override get childContainer() {
    return this.#content
  }

  override appendChild(child: View) {
    const view = this.acceptChild(child)
    this.#children = this.#children.filter((candidate) => candidate !== view)
    this.#children.push(view)
    super.appendChild(child)
    this.#updateMask()
  }

  override insertBefore(child: View, beforeChild: View) {
    const view = this.acceptChild(child)
    const before = this.acceptChild(beforeChild)
    if (view === before) return
    if (this.#children.includes(before) === false) throw new Error('Mask sibling is missing.')
    this.#children = this.#children.filter((candidate) => candidate !== view)
    this.#children.splice(this.#children.indexOf(before), 0, view)
    // Sets the parent; updateMask then restores the order of every child.
    super.appendChild(child)
    this.#updateMask()
  }

  override removeChild(child: View) {
    const view = this.acceptChild(child)
    this.#children = this.#children.filter((candidate) => candidate !== view)
    super.removeChild(child)
    this.#updateMask()
  }

  protected override frameChanged() {
    this.#scheduleMask()
  }

  #updateMask() {
    const [mask, ...content] = this.#children
    this.#content.append(...content.map((view) => view.element))
    this.#maskHost.replaceChildren()
    this.#observer?.disconnect()
    if (mask === undefined) {
      this.#content.style.removeProperty('mask-image')
      this.#content.style.removeProperty('-webkit-mask-image')
      return
    }
    this.#maskHost.append(mask.element)
    if (this.#observer === undefined) this.#observer = new MutationObserver(() => this.#scheduleMask())
    this.#observer.observe(this.#maskHost, { subtree: true, childList: true, attributes: true, characterData: true })
    this.#scheduleMask()
  }

  #scheduleMask() {
    if (this.#frameRequest !== undefined) return
    this.#frameRequest = browser.requestAnimationFrame(() => {
      this.#frameRequest = undefined
      this.#drawMask()
    })
  }

  #drawMask() {
    const mask = this.#maskHost.firstElementChild
    const { width, height } = this.frame
    if (mask === null || width <= 0 || height <= 0) return
    const clone = mask.cloneNode(true)
    if ((clone instanceof HTMLElement) === false) return
    clone.style.visibility = 'visible'
    inlineCanvases(mask, clone)
    const wrapper = document.createElement('div')
    wrapper.setAttribute('xmlns', xhtml)
    wrapper.style.cssText = `position:relative;width:${width}px;height:${height}px;font-family:${getComputedStyle(this.element).fontFamily};`
    wrapper.append(clone)
    const markup = new XMLSerializer().serializeToString(wrapper)
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${markup}</foreignObject></svg>`
    const url = `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`
    const style = this.#content.style
    style.setProperty('mask-image', url)
    style.setProperty('-webkit-mask-image', url)
    style.setProperty('mask-size', '100% 100%')
    style.setProperty('-webkit-mask-size', '100% 100%')
    style.setProperty('mask-repeat', 'no-repeat')
    style.setProperty('-webkit-mask-repeat', 'no-repeat')
  }
}

/** Replaces canvases in a cloned subtree with images of their current pixels, since serialization drops canvas contents. */
function inlineCanvases(source: Element, clone: Element) {
  const sources = source.querySelectorAll('canvas')
  const clones = clone.querySelectorAll('canvas')
  for (const [index, canvas] of sources.entries()) {
    const copy = clones.item(index)
    if (copy === null) continue
    const image = document.createElement('img')
    image.src = canvas.toDataURL()
    image.style.cssText = copy.style.cssText
    image.className = copy.className
    copy.replaceWith(image)
  }
}
