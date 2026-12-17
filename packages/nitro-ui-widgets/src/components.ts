// The widget vocabulary: a small set of views that every widget platform can draw.
// On iOS each maps to nitro-ui-swiftui. Android will map the same views to Glance.
import { Platform } from 'nitro-ui-core'
import type { SymbolSource } from 'nitro-ui-renderer/symbols'
import {
  BitmapImage,
  Chart as SwiftUIChart,
  HStack,
  Image as SymbolImage,
  Button as SwiftUIButton,
  Link as SwiftUILink,
  ProgressView,
  Shape,
  Spacer as SwiftUISpacer,
  Text as SwiftUIText,
  Toggle as SwiftUIToggle,
  VStack,
  ZStack,
  type SwiftUIAdaptiveColor,
  type SwiftUIAlignment,
  type SwiftUIChild,
  type SwiftUIColor,
  type SwiftUIDateStyle,
  type SwiftUIElement,
  type SwiftUIFont,
  type SwiftUIFontWeight,
  type SwiftUIFrame,
  type SwiftUIGradientInput,
  type SwiftUIRenderingMode,
  type SwiftUIShapeKind,
  type SwiftUIStaticColor,
  type SwiftUITextStyle,
  type SwiftUIUnitPoint,
  type TextChild,
} from 'nitro-ui-swiftui'
import { AndroidWidgets } from './specs/AndroidWidgets.nitro'
import { Widgets as NativeWidgets } from './specs/WidgetProvider.nitro'
import { encodeAction } from './actions'
import { absoluteURL } from './urls'

/** A view described for the current platform's widget system. */
export type WidgetElement = SwiftUIElement
/** `null`, `undefined` and booleans render nothing, so `cond && <Text />` works. */
export type WidgetChild = SwiftUIChild
export type { TextChild }
/** A single hex color (`#RRGGBB` or `#RRGGBBAA`) or semantic color token. */
export type StaticWidgetColor = SwiftUIStaticColor
/** A `{ light, dark }` color pair that adapts natively between light and dark mode. */
export type AdaptiveColor = SwiftUIAdaptiveColor
/** A hex color (`#RRGGBB` or `#RRGGBBAA`), a semantic color such as `primary`, or an adaptive `{ light, dark }` pair. */
export type WidgetColor = SwiftUIColor
export type TextVariant = 'largeTitle' | 'title' | 'headline' | 'subheadline' | 'body' | 'callout' | 'footnote' | 'caption'
export type FontWeight = SwiftUIFontWeight
export type HorizontalPosition = 'start' | 'center' | 'end'
export type VerticalPosition = 'top' | 'center' | 'bottom'
export type BoxAlignment = 'topStart' | 'top' | 'topEnd' | 'start' | 'center' | 'end' | 'bottomStart' | 'bottom' | 'bottomEnd'
export type DateFormat = SwiftUIDateStyle

/** A gradient between colors, top to bottom unless `direction` says otherwise. */
export interface WidgetGradient {
  colors: ReadonlyArray<WidgetColor>
  /** One position from 0 to 1 per color. Without them, colors are spread evenly. */
  stops?: ReadonlyArray<number>
  kind?: 'linear' | 'radial' | 'angular'
  direction?: 'vertical' | 'horizontal' | 'diagonal'
}

/** Rendering modes: `fullColor` on the home screen, `accented` when the user tints widgets, `vibrant` on the Lock Screen and in StandBy. */
export type RenderingMode = SwiftUIRenderingMode

export interface LayoutProps {
  padding?: number
  width?: number
  height?: number
  /** Takes the available width: `maxWidth: .infinity` in SwiftUI, `fillMaxWidth()` in Glance. */
  fillWidth?: boolean
  fillHeight?: boolean
  background?: WidgetColor
  /** Drawn behind the view, over `background`. */
  backgroundGradient?: WidgetGradient
  border?: { color: WidgetColor; width: number }
  cornerRadius?: number
  shadow?: { color?: WidgetColor; radius: number; x?: number; y?: number }
  opacity?: number
  /** Degrees, clockwise. */
  rotation?: number
  offset?: { x: number; y: number }
  /** Draws the view in the accent color when the user tints their widgets. */
  accentable?: boolean
  /** Hides the view's content while the device is locked, such as a balance on the Lock Screen. */
  privacySensitive?: boolean
  /** Draws the view only in these rendering modes, such as a photo only in `fullColor`. */
  renderingModes?: ReadonlyArray<RenderingMode>
}

export interface TextStyleProps extends LayoutProps {
  /** A size that scales with the system text size. */
  variant?: TextVariant
  /** A fixed size in points. Overrides `variant`, so the text no longer scales. */
  size?: number
  weight?: FontWeight
  monospaced?: boolean
  /** A custom font's PostScript or family name. List its file in `fonts` in app.json. */
  fontFamily?: string
  color?: WidgetColor
  /** Fills the text with a gradient instead of `color`. */
  gradient?: WidgetGradient
  /** Animates digits when a number changes between timeline entries. */
  numericTransition?: boolean
}

export interface ColumnProps extends LayoutProps {
  /** Where children sit across the column. */
  alignment?: HorizontalPosition
  /** Where the content sits along the column when it fills more height than it needs. */
  justify?: VerticalPosition
  spacing?: number
  children?: WidgetChild
}

export interface RowProps extends LayoutProps {
  /** Where children sit across the row. */
  alignment?: VerticalPosition
  /** Where the content sits along the row when it fills more width than it needs. */
  justify?: HorizontalPosition
  spacing?: number
  children?: WidgetChild
}

export interface BoxProps extends LayoutProps {
  alignment?: BoxAlignment
  children?: WidgetChild
}

export interface TextProps extends TextStyleProps {
  maxLines?: number
  strikethrough?: boolean
  children?: TextChild
}

export interface DateTextProps extends TextStyleProps {
  date: Date
  /** `relative` and `timer` keep counting on screen without a new timeline entry. */
  format: DateFormat
}

export interface IconProps extends LayoutProps {
  /**
   * The symbol to draw, the same source `Image` from nitro-ui-renderer takes. Widgets draw SF Symbols
   * on iOS: `Platform.select({ ios: { sfSymbol: 'star.fill' }, android: { materialSymbol: 'star' } })`.
   */
  image: SymbolSource
  /** The point size. */
  size?: number
  color?: WidgetColor
}

export interface LinkProps extends LayoutProps {
  /**
   * The URL to open when the children are tapped: absolute, such as `myapp://events/42`, or a path
   * such as `/events/42` when app.json sets `scheme`. Small widgets ignore links: give the timeline
   * entry a `url` instead.
   */
  url: string
  children?: WidgetChild
}

export interface ButtonProps extends LayoutProps {
  /** The name of one of the widget's `actions`, which runs when the button is tapped. Then the widget reloads. */
  action: string
  /** Passed to the action, and to the app's `Widgets.addActionListener`, as JSON. Keep it small, such as an id. */
  payload?: unknown
  children?: WidgetChild
}

export interface ToggleProps extends ButtonProps {
  /** Whether the toggle is on. The widget flips it right away, then runs the action with the new value. */
  isOn: boolean
  /** Control style on Android Glance: `switch` (default) or `checkbox`. */
  style?: 'switch' | 'checkbox'
}

/** A vertically scrollable list of items on Android Glance (`LazyColumn`). Draws as a `Column` on iOS. */
export type ListProps = ColumnProps

/** An image file: one in `widgets/assets`, which the extension bundles, or one the app stored with `Widgets.preloadImages`. */
export type ImageSource = { asset: string } | { key: string }

export interface ImageProps extends LayoutProps {
  source: ImageSource
  /** Scales the image to its frame: `fit` shows all of it, `fill` covers the frame. Without it, the image keeps its pixel size. */
  contentMode?: 'fit' | 'fill'
  /** Draws the image's shape in `tint`, like a symbol. */
  tint?: WidgetColor
}

export interface ShapeProps extends LayoutProps {
  fill?: WidgetColor
  fillGradient?: WidgetGradient
  /** Draws the outline in this color instead of filling the shape. */
  stroke?: WidgetColor
  lineWidth?: number
}

export interface RectangleProps extends ShapeProps {
  /** Rounds the rectangle's own corners, unlike `cornerRadius`, which clips. */
  radius?: number
}

export interface DividerProps extends LayoutProps {
  color?: WidgetColor
}

export interface ProgressProps extends LayoutProps {
  /** From 0 to `total`. */
  value?: number
  /** Defaults to 1. */
  total?: number
  /** With `end`, the progress advances on screen by itself, without new timeline entries. */
  start?: Date
  end?: Date
  color?: WidgetColor
  label?: string
}

export interface GaugeProps extends LayoutProps {
  value: number
  /** Defaults to 1. */
  total?: number
  /** `linear` and `circular` suit the Lock Screen; `capacity` draws a ring that fills. */
  style?: 'linear' | 'circular' | 'capacity'
  color?: WidgetColor
  /** Text in the middle of a circular gauge. */
  label?: string
}

export interface ChartPoint {
  label: string
  value: number
  /** Points with the same series share a color, and for lines, a line. */
  series?: string
}

export interface ChartProps extends LayoutProps {
  kind: 'bar' | 'line' | 'area' | 'point'
  points: ReadonlyArray<ChartPoint>
  color?: WidgetColor
  showAxes?: boolean
}

export interface SpacerProps {
  /** The smallest space it leaves. */
  size?: number
}

// Views are described as SwiftUI nodes on both platforms. iOS draws them with SwiftUI, and Android
// translates the same node table into Glance composables.
function onWidgetPlatform<T>(make: () => T): T {
  // The bundler replaces Platform.OS, so other platforms' bundles keep only this error.
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') throw new Error('nitro-ui-widgets renders on iOS and Android.')
  return make()
}

const textStyles: Record<TextVariant, SwiftUITextStyle> = {
  largeTitle: 'largeTitle',
  title: 'title',
  headline: 'headline',
  subheadline: 'subheadline',
  body: 'body',
  callout: 'callout',
  footnote: 'footnote',
  caption: 'caption',
}

const horizontal: Record<HorizontalPosition, 'leading' | 'center' | 'trailing'> = { start: 'leading', center: 'center', end: 'trailing' }

const alignments: Record<BoxAlignment, SwiftUIAlignment> = {
  topStart: 'topLeading',
  top: 'top',
  topEnd: 'topTrailing',
  start: 'leading',
  center: 'center',
  end: 'trailing',
  bottomStart: 'bottomLeading',
  bottom: 'bottom',
  bottomEnd: 'bottomTrailing',
}

const positions: Record<VerticalPosition, Record<HorizontalPosition, SwiftUIAlignment>> = {
  top: { start: 'topLeading', center: 'top', end: 'topTrailing' },
  center: { start: 'leading', center: 'center', end: 'trailing' },
  bottom: { start: 'bottomLeading', center: 'bottom', end: 'bottomTrailing' },
}

function alignment(vertical: VerticalPosition, across: HorizontalPosition): SwiftUIAlignment {
  return positions[vertical][across]
}

function frame(props: LayoutProps, contentAlignment: SwiftUIAlignment): SwiftUIFrame | undefined {
  if (props.width === undefined && props.height === undefined && props.fillWidth !== true && props.fillHeight !== true) return undefined
  return {
    width: props.width,
    height: props.height,
    maxWidth: props.fillWidth === true ? Infinity : undefined,
    maxHeight: props.fillHeight === true ? Infinity : undefined,
    alignment: contentAlignment,
  }
}

const linearPoints: Record<NonNullable<WidgetGradient['direction']>, [SwiftUIUnitPoint, SwiftUIUnitPoint]> = {
  vertical: ['top', 'bottom'],
  horizontal: ['leading', 'trailing'],
  diagonal: ['topLeading', 'bottomTrailing'],
}

function gradient(value: WidgetGradient | undefined): SwiftUIGradientInput | undefined {
  if (value === undefined) return undefined
  const [defaultStart, defaultEnd] = linearPoints[value.direction ?? 'vertical']
  let stops: number[] | undefined
  if (value.stops !== undefined) {
    stops = [...value.stops]
  }
  let startPoint: SwiftUIUnitPoint | undefined
  let endPoint: SwiftUIUnitPoint | undefined
  if (value.kind === undefined || value.kind === 'linear') {
    startPoint = defaultStart
    endPoint = defaultEnd
  }
  return {
    kind: value.kind ?? 'linear',
    colors: [...value.colors],
    stops: stops,
    startPoint: startPoint,
    endPoint: endPoint,
  }
}

function layout(props: LayoutProps, contentAlignment: SwiftUIAlignment = 'center') {
  let renderingModes: SwiftUIRenderingMode[] | undefined
  if (props.renderingModes !== undefined) {
    renderingModes = [...props.renderingModes]
  }
  return {
    padding: props.padding,
    frame: frame(props, contentAlignment),
    background: props.background,
    backgroundGradient: gradient(props.backgroundGradient),
    border: props.border,
    cornerRadius: props.cornerRadius,
    shadow: props.shadow,
    opacity: props.opacity,
    rotation: props.rotation,
    offset: props.offset,
    widgetAccentable: props.accentable,
    privacySensitive: props.privacySensitive,
    renderingModes: renderingModes,
  }
}

function font(props: TextStyleProps): SwiftUIFont {
  let style: SwiftUIFont['style']
  if (props.variant !== undefined) {
    style = textStyles[props.variant]
  }
  return {
    family: props.fontFamily,
    style: style,
    size: props.size,
    weight: props.weight,
    design: props.monospaced === true ? 'monospaced' : undefined,
  }
}

export function Column(props: ColumnProps): WidgetElement {
  return onWidgetPlatform(() => VStack({
    ...layout(props, alignment(props.justify ?? 'center', props.alignment ?? 'center')),
    alignment: horizontal[props.alignment ?? 'center'],
    spacing: props.spacing,
    children: props.children,
  }))
}

/** A scrollable vertical list on Android Glance (`LazyColumn`). On iOS widgets, renders as a `Column`. */
export function List(props: ListProps): WidgetElement {
  return onWidgetPlatform(() => VStack({
    ...layout(props, alignment(props.justify ?? 'top', props.alignment ?? 'start')),
    alignment: horizontal[props.alignment ?? 'start'],
    spacing: props.spacing,
    scrollable: true,
    children: props.children,
  }))
}

export function Row(props: RowProps): WidgetElement {
  return onWidgetPlatform(() => HStack({
    ...layout(props, alignment(props.alignment ?? 'center', props.justify ?? 'center')),
    alignment: props.alignment ?? 'center',
    spacing: props.spacing,
    children: props.children,
  }))
}

export function Box(props: BoxProps): WidgetElement {
  const position = alignments[props.alignment ?? 'center']
  return onWidgetPlatform(() => ZStack({ ...layout(props, position), alignment: position, children: props.children }))
}

export function Text(props: TextProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUIText({
    ...layout(props),
    font: font(props),
    foregroundStyle: props.color,
    foregroundGradient: gradient(props.gradient),
    contentTransition: props.numericTransition === true ? 'numericText' : undefined,
    lineLimit: props.maxLines,
    strikethrough: props.strikethrough,
    children: props.children,
  }))
}

export function DateText(props: DateTextProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUIText({
    ...layout(props),
    font: font(props),
    foregroundStyle: props.color,
    foregroundGradient: gradient(props.gradient),
    contentTransition: props.numericTransition === true ? 'numericText' : undefined,
    date: props.date,
    dateStyle: props.format,
  }))
}

export function Icon(props: IconProps): WidgetElement {
  return onWidgetPlatform(() => {
    if (Platform.OS === 'android') return androidIcon(props)
    const source = props.image
    if (!('sfSymbol' in source)) {
      throw new Error(`Widgets draw SF Symbols on iOS, but this Icon has the Material Symbol "${source.materialSymbol}". Pass { sfSymbol } on iOS, for example with Platform.select.`)
    }
    return SymbolImage({
      ...layout(props),
      systemName: source.sfSymbol,
      font: { size: props.size, weight: source.weight },
      imageScale: source.scale,
      foregroundStyle: props.color,
    })
  })
}

// The app's bundler replaces `{ materialSymbol }` with an ImageLoader carrying `resourceName`.
function androidIcon(props: IconProps): WidgetElement {
  const source: unknown = props.image
  let resourceName: string | undefined
  if (typeof source === 'string') {
    resourceName = source
  } else if (typeof source === 'object' && source !== null) {
    const candidate: unknown = Reflect.get(source, 'resourceName')
    if (typeof candidate === 'string') resourceName = candidate
  }
  if (resourceName === undefined) {
    throw new Error('Android widgets draw Material Symbols. Pass { materialSymbol } on Android, for example with Platform.select, and add "nitro-ui-material-symbols/bundler" to bundler.plugins in app.json.')
  }
  return SymbolImage({ ...layout(props), systemName: `android-drawable:${resourceName}`, font: { size: props.size }, foregroundStyle: props.color })
}

export function Link(props: LinkProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUILink({ ...layout(props), destination: absoluteURL(props.url, 'A Link'), children: props.children }))
}

/**
 * Runs one of the widget's `actions` when tapped, without opening the app, on iOS 17 and later.
 * Earlier versions draw only the children. The children are the button's label.
 */
export function Button(props: ButtonProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUIButton({ ...layout(props), action: encodeAction(props.action, props.payload), children: props.children }))
}

/** A switch or checkbox with the children as its label. Runs the action with the new value. */
export function Toggle(props: ToggleProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUIToggle({
    ...layout(props),
    action: encodeAction(props.action, props.payload),
    isOn: props.isOn,
    toggleStyle: props.style,
    children: props.children,
  }))
}

let imagesDirectory: string | undefined

// Preloaded images live in the App Group on iOS and in the app's files on Android, whose paths only native code knows.
function preloadedImagePath(key: string): string {
  if (key.length === 0 || key === '.' || key === '..') {
    throw new Error(`The image key "${key}" is not valid.`)
  }
  if (imagesDirectory === undefined && Platform.OS === 'android') imagesDirectory = AndroidWidgets.getImagesDirectory()
  if (imagesDirectory === undefined) {
    const container = NativeWidgets.getAppGroupPath()
    if (container === undefined) throw new Error(`The image "${key}" needs an App Group. Set ios.appGroup in app.json.`)
    imagesDirectory = `${container}/NitroWidgetImages`
  }
  return `${imagesDirectory}/${encodeURIComponent(key)}`
}

function bundleAssetPath(asset: string): string {
  const segments = asset.split('/')
  if (asset.length === 0 || asset.startsWith('/') || segments.includes('..') || segments.includes('.')) {
    throw new Error(`The widget image asset "${asset}" must be a relative path inside widgets/assets.`)
  }
  return `NitroWidgetAssets/${asset}`
}

export function Image(props: ImageProps): WidgetElement {
  return onWidgetPlatform(() => {
    const source = props.source
    const common = { ...layout(props), contentMode: props.contentMode, template: props.tint !== undefined, foregroundStyle: props.tint }
    if ('asset' in source) return BitmapImage({ ...common, source: 'bundle', path: bundleAssetPath(source.asset) })
    return BitmapImage({ ...common, source: 'file', path: preloadedImagePath(source.key) })
  })
}

function shape(kind: SwiftUIShapeKind, props: ShapeProps, radius?: number): WidgetElement {
  return onWidgetPlatform(() => Shape({
    ...layout(props),
    shape: kind,
    shapeCornerRadius: radius,
    fill: props.fill,
    fillGradient: gradient(props.fillGradient),
    stroke: props.stroke,
    lineWidth: props.lineWidth,
  }))
}

export function Rectangle(props: RectangleProps): WidgetElement {
  return shape(props.radius === undefined ? 'rectangle' : 'roundedRectangle', props, props.radius)
}

export function Circle(props: ShapeProps): WidgetElement {
  return shape('circle', props)
}

export function Capsule(props: ShapeProps): WidgetElement {
  return shape('capsule', props)
}

export function Divider(props: DividerProps): WidgetElement {
  return onWidgetPlatform(() => Shape({ ...layout(props), shape: 'divider', foregroundStyle: props.color }))
}

/** A bar that fills from `value`, or between `start` and `end` by itself. */
export function ProgressBar(props: ProgressProps): WidgetElement {
  return onWidgetPlatform(() => ProgressView({ ...layout(props), kind: 'linear', value: props.value, total: props.total, start: props.start, end: props.end, tint: props.color, label: props.label }))
}

/** A ring that fills from `value`, or between `start` and `end` by itself. */
export function ProgressRing(props: ProgressProps): WidgetElement {
  return onWidgetPlatform(() => ProgressView({ ...layout(props), kind: 'circular', value: props.value, total: props.total, start: props.start, end: props.end, tint: props.color, label: props.label }))
}

const gaugeKinds = { linear: 'gauge', circular: 'gaugeCircular', capacity: 'gaugeCapacity' } as const

export function Gauge(props: GaugeProps): WidgetElement {
  return onWidgetPlatform(() => ProgressView({ ...layout(props), kind: gaugeKinds[props.style ?? 'circular'], value: props.value, total: props.total, tint: props.color, label: props.label }))
}

export function Chart(props: ChartProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUIChart({ ...layout(props), kind: props.kind, points: props.points, color: props.color, showAxes: props.showAxes }))
}

export function Spacer(props: SpacerProps): WidgetElement {
  return onWidgetPlatform(() => SwiftUISpacer({ minLength: props.size }))
}
