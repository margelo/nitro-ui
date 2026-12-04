import { registerHybridClass, type StaticMembers } from 'nitro-ui-web'
import type { Application } from '../src/specs/Application.nitro'
import type { Fonts } from '../src/specs/Fonts.nitro'
import type { ImageFactory } from '../src/specs/Image/ImageFactory.nitro'
import type { Keyboard } from '../src/specs/Keyboard.nitro'
import { WebAnimator } from './animation'
import { WebApplication, WebAppearance, WebFonts, WebKeyboard, WebScreen, WebViewController, WebWindow, WebWindowScene } from './app'
import { WebGestureRecognizer, WebLongPressGestureRecognizer, WebPanGestureRecognizer, WebTapGestureRecognizer } from './gestures'
import { WebImage, WebImageFactory, WebImageLoader, WebImageView } from './images'
import { WebLabel } from './Label'
import { WebListView } from './ListView'
import { WebMaskedView } from './MaskedView'
import { WebScrollView, WebScrollViewContent } from './ScrollView'
import { WebTextInput } from './TextInput'
import { WebContainerView, WebView } from './View'

export { WebContainerView, WebView, type WebViewOptions } from './View'
export { setAnimatableStyle } from './animation'
export { WebViewController } from './app'
export { systemFontFamily } from './dom'
export { WebImage, WebImageLoader } from './images'
export { addLayoutRoot, relayoutAll, type LayoutRoot } from './relayout'
export { windowSafeAreaInsets } from './safeArea'

registerHybridClass('renderer.Animator', WebAnimator)
registerHybridClass('renderer.Appearance', WebAppearance)
registerHybridClass('renderer.Application', WebApplication satisfies StaticMembers<typeof Application>)
registerHybridClass('renderer.ContainerView', WebContainerView)
registerHybridClass('renderer.Fonts', WebFonts satisfies StaticMembers<typeof Fonts>)
registerHybridClass('renderer.GestureRecognizer', WebGestureRecognizer)
registerHybridClass('renderer.Image', WebImage)
registerHybridClass('renderer.ImageFactory', WebImageFactory satisfies StaticMembers<typeof ImageFactory>)
registerHybridClass('renderer.ImageLoader', WebImageLoader)
registerHybridClass('renderer.ImageView', WebImageView)
registerHybridClass('renderer.Keyboard', WebKeyboard satisfies StaticMembers<typeof Keyboard>)
registerHybridClass('renderer.Label', WebLabel)
registerHybridClass('renderer.ListView', WebListView)
registerHybridClass('renderer.LongPressGestureRecognizer', WebLongPressGestureRecognizer)
registerHybridClass('renderer.MaskedView', WebMaskedView)
registerHybridClass('renderer.PanGestureRecognizer', WebPanGestureRecognizer)
registerHybridClass('renderer.Screen', WebScreen)
registerHybridClass('renderer.ScrollView', WebScrollView)
registerHybridClass('renderer.ScrollViewContent', WebScrollViewContent)
registerHybridClass('renderer.TapGestureRecognizer', WebTapGestureRecognizer)
registerHybridClass('renderer.TextInput', WebTextInput)
registerHybridClass('renderer.View', WebView)
registerHybridClass('renderer.ViewController', WebViewController)
registerHybridClass('renderer.Window', WebWindow)
registerHybridClass('renderer.WindowScene', WebWindowScene)
