import type { Application as ApplicationSpec } from './specs/Application.nitro'
import type { Fonts as FontsSpec } from './specs/Fonts.nitro'
import type { ImageFactory as ImageFactorySpec } from './specs/Image/ImageFactory.nitro'
import type { ImageLoader as ImageLoaderSpec } from './specs/Image/ImageLoader.nitro'
import type { Label as LabelSpec } from './specs/Label.nitro'
import type { MaskedView as MaskedViewSpec } from './specs/MaskedView.nitro'
import type { Screen as ScreenSpec } from './specs/Screen.nitro'
import type { ScrollView as ScrollViewSpec } from './specs/ScrollView.nitro'
import type { ScrollViewContent as ScrollViewContentSpec } from './specs/ScrollViewContent.nitro'
import type { TextInput as TextInputSpec } from './specs/TextInput/TextInput.nitro'
import type { View as ViewSpec } from './specs/View.nitro'
import type { ViewController as ViewControllerSpec } from './specs/ViewController.nitro'
import type { Window as WindowSpec } from './specs/Window.nitro'
import type { WindowScene as WindowSceneSpec } from './specs/WindowScene.nitro'
import { Fonts as WebFonts } from './web/Fonts'
import { ImageFactory as WebImageFactory, ImageLoader as WebImageLoader } from './web/image/ImageLoader'
import { TextInput as WebTextInput } from './web/hybrids/TextInput'
import { Label as WebLabel, MaskedView as WebMaskedView, ScrollView as WebScrollView, ScrollViewContent as WebScrollViewContent } from './web/hybrids/views'
import { WebView } from './web/hybrids/WebView'
import {
  Application as WebApplication,
  Screen as WebScreen,
  ViewController as WebViewController,
  Window as WebWindow,
  WindowScene as WebWindowScene,
} from './web/root/root'

export const Application: typeof ApplicationSpec = WebApplication
export type Application = ApplicationSpec
export const Label: typeof LabelSpec = WebLabel
export type Label = LabelSpec
export const MaskedView: typeof MaskedViewSpec = WebMaskedView
export type MaskedView = MaskedViewSpec
export const TextInput: typeof TextInputSpec = WebTextInput
export type TextInput = TextInputSpec
export const Screen: typeof ScreenSpec = WebScreen
export type Screen = ScreenSpec
export const ScrollView: typeof ScrollViewSpec = WebScrollView
export type ScrollView = ScrollViewSpec
export const ScrollViewContent: typeof ScrollViewContentSpec = WebScrollViewContent
export type ScrollViewContent = ScrollViewContentSpec
export const View: typeof ViewSpec = WebView
export type View = ViewSpec
export const ViewController: typeof ViewControllerSpec = WebViewController
export type ViewController = ViewControllerSpec
export const Window: typeof WindowSpec = WebWindow
export type Window = WindowSpec
export const WindowScene: typeof WindowSceneSpec = WebWindowScene
export type WindowScene = WindowSceneSpec
export const Fonts: typeof FontsSpec = WebFonts
export type Fonts = FontsSpec
export type { Image } from './specs/Image/Image.nitro'
export const ImageFactory: typeof ImageFactorySpec = WebImageFactory
export type ImageFactory = ImageFactorySpec
export const ImageLoader: typeof ImageLoaderSpec = WebImageLoader
export type ImageLoader = ImageLoaderSpec
export type { ImageLoaderOptions, ImageSource } from './specs/Image/ImageLoader.nitro'
