import type { ContentInsetAdjustmentBehavior, ScrollView } from '../src/specs/ScrollView.nitro'
import type { ScrollViewContent } from '../src/specs/ScrollViewContent.nitro'
import type { Frame } from '../src/specs/Frame'
import type { View } from '../src/specs/View.nitro'
import { WebView } from './View'

/**
 * A scrolling viewport. The border and background stay on the outer element while the content scrolls
 * inside, and the absolutely positioned content view sets the scrollable size.
 */
export class WebScrollView extends WebView implements ScrollView {
  readonly #scroller = document.createElement('div')
  #showsVertical = true
  #showsHorizontal = true
  contentInsetAdjustmentBehavior: ContentInsetAdjustmentBehavior = 'automatic'
  isNestedScrollingEnabled?: boolean

  constructor() {
    super()
    this.#scroller.className = 'nitro-scroll'
    this.#scroller.style.cssText = 'position:absolute;inset:0;border-radius:inherit;'
    this.element.append(this.#scroller)
  }

  protected override get childContainer() {
    return this.#scroller
  }

  protected override acceptChild(child: View): WebView {
    if ((child instanceof WebScrollViewContent) === false) {
      throw new Error('Unsupported child View type for WebScrollView. Expected ScrollViewContent.')
    }
    return child
  }

  get showsVerticalScrollIndicator() {
    return this.#showsVertical
  }

  set showsVerticalScrollIndicator(value: boolean) {
    this.#showsVertical = value
    this.updateIndicators()
  }

  get showsHorizontalScrollIndicator() {
    return this.#showsHorizontal
  }

  set showsHorizontalScrollIndicator(value: boolean) {
    this.#showsHorizontal = value
    this.updateIndicators()
  }

  /** Browsers can't hide one axis's scroll bar, so hide them when a scrolling axis asks for it. */
  updateIndicators(content?: Frame) {
    const frame = this.frame
    const size = content ?? { x: 0, y: 0, width: 0, height: 0 }
    const scrollsVertically = size.height > frame.height
    const scrollsHorizontally = size.width > frame.width
    const hidden = (scrollsVertically && this.#showsVertical === false) || (scrollsHorizontally && this.#showsHorizontal === false) ||
      (this.#showsVertical === false && this.#showsHorizontal === false)
    this.#scroller.classList.toggle('nitro-hidden-scrollbars', hidden)
  }
}

export class WebScrollViewContent extends WebView implements ScrollViewContent {
  override setFrame(frame: Frame) {
    const parent = this.parentView
    if ((parent instanceof WebScrollView) === false) {
      throw new Error('<ScrollViewContent> must be the direct and only child of <ScrollView>!')
    }
    super.setFrame(frame)
    parent.updateIndicators(frame)
  }
}
