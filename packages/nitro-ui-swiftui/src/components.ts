import type {
  SwiftUIAlignment,
  SwiftUIBitmapSource,
  SwiftUIBorder,
  SwiftUIChartKind,
  SwiftUIChartPoint,
  SwiftUIContentMode,
  SwiftUIContentTransition,
  SwiftUIDateStyle,
  SwiftUIFont,
  SwiftUIFrame,
  SwiftUIGradient,
  SwiftUIGradientKind,
  SwiftUIImageScale,
  SwiftUIModifiers,
  SwiftUINode,
  SwiftUIOffset,
  SwiftUIProgressKind,
  SwiftUIRedactionReason,
  SwiftUIRenderingMode,
  SwiftUIShadow,
  SwiftUIShapeKind,
  SwiftUIStackNode,
  SwiftUIToggleStyle,
  SwiftUIUnitPoint,
} from './specs/SwiftUITree.nitro'

/** A single hex color (`#RRGGBB` or `#RRGGBBAA`) or a SwiftUI / Material You semantic color. */
export type SwiftUIStaticColor =
  | `#${string}`
  | 'primary'
  | 'onPrimary'
  | 'secondary'
  | 'onSecondary'
  | 'tertiary'
  | 'accent'
  | 'background'
  | 'onBackground'
  | 'surface'
  | 'onSurface'
  | 'surfaceVariant'
  | 'onSurfaceVariant'
  | 'primaryContainer'
  | 'onPrimaryContainer'
  | 'secondaryContainer'
  | 'onSecondaryContainer'
  | 'tertiaryContainer'
  | 'onTertiaryContainer'
  | 'outline'
  | 'inverseSurface'
  | 'inverseOnSurface'
  | 'error'
  | 'onError'
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'mint'
  | 'teal'
  | 'blue'
  | 'indigo'
  | 'purple'
  | 'pink'
  | 'gray'
  | 'white'
  | 'black'
  | 'clear'

/** A color pair that adapts natively between light and dark appearance without re-running JavaScript. */
export interface SwiftUIAdaptiveColor {
  readonly light: SwiftUIStaticColor
  readonly dark: SwiftUIStaticColor
}

/** A hex color (`#RRGGBB` or `#RRGGBBAA`), a semantic color, or an adaptive `{ light, dark }` pair. */
export type SwiftUIColor = SwiftUIStaticColor | SwiftUIAdaptiveColor

/** Encodes a `SwiftUIColor` into the native wire representation (`dynamic:<light>|<dark>` for adaptive pairs). */
export function serializeSwiftUIColor(color: SwiftUIColor): string {
  if (typeof color === 'string') return color
  return `dynamic:${color.light}|${color.dark}`
}

export interface SwiftUIGradientInput {
  kind: SwiftUIGradientKind
  colors: ReadonlyArray<SwiftUIColor>
  stops?: ReadonlyArray<number>
  startPoint?: SwiftUIUnitPoint
  endPoint?: SwiftUIUnitPoint
}

export interface SwiftUIBorderInput {
  color: SwiftUIColor
  width: number
}

export interface SwiftUIShadowInput {
  color?: SwiftUIColor
  radius: number
  x?: number
  y?: number
}

/** A described view. Stacks keep their children here until the tree is flattened for native code. */
export interface SwiftUIElement {
  node: SwiftUINode
  children: ReadonlyArray<SwiftUIElement>
}

/** `null`, `undefined` and booleans render nothing, so `cond && <Text />` works. */
export type SwiftUIChild = SwiftUIElement | ReadonlyArray<SwiftUIChild> | null | undefined | boolean
export type TextChild = string | number | ReadonlyArray<TextChild> | null | undefined | boolean

/** SwiftUI view modifiers, named as in SwiftUI. */
export interface ModifierProps {
  padding?: number
  frame?: SwiftUIFrame
  foregroundStyle?: SwiftUIColor
  foregroundGradient?: SwiftUIGradientInput
  background?: SwiftUIColor
  backgroundGradient?: SwiftUIGradientInput
  border?: SwiftUIBorderInput
  cornerRadius?: number
  shadow?: SwiftUIShadowInput
  opacity?: number
  rotation?: number
  offset?: SwiftUIOffset
  contentTransition?: SwiftUIContentTransition
  widgetAccentable?: boolean
  privacySensitive?: boolean
  redacted?: SwiftUIRedactionReason
  unredacted?: boolean
  invalidatableContent?: boolean
  renderingModes?: SwiftUIRenderingMode[]
}

export interface VStackProps extends ModifierProps {
  alignment?: 'leading' | 'center' | 'trailing'
  spacing?: number
  scrollable?: boolean
  children?: SwiftUIChild
}

export interface HStackProps extends ModifierProps {
  alignment?: 'top' | 'center' | 'bottom'
  spacing?: number
  children?: SwiftUIChild
}

export interface ZStackProps extends ModifierProps {
  alignment?: SwiftUIAlignment
  children?: SwiftUIChild
}

interface TextStyleProps extends ModifierProps {
  font?: SwiftUIFont
}

/** `Text("…")`, or `Text(date, style:)`, which keeps counting on screen for `relative` and `timer`. */
export type TextProps = TextStyleProps & (
  | { children?: TextChild; lineLimit?: number; strikethrough?: boolean; date?: undefined }
  | { date: Date; dateStyle: SwiftUIDateStyle; children?: undefined }
)

export interface ImageProps extends ModifierProps {
  /** An SF Symbol name. */
  systemName: string
  font?: SwiftUIFont
  imageScale?: SwiftUIImageScale
}

export interface LinkProps extends ModifierProps {
  /** An absolute URL, such as `myapp://events/42`. */
  destination: string
  children?: SwiftUIChild
}

export interface ButtonProps extends ModifierProps {
  /** Passed to the host's button view, which performs it, such as a widget's App Intent. */
  action: string
  children?: SwiftUIChild
}

export interface ToggleProps extends ModifierProps {
  /** Passed to the host's toggle view, with the new value. */
  action: string
  isOn: boolean
  toggleStyle?: SwiftUIToggleStyle
  children?: SwiftUIChild
}

export interface SpacerProps {
  minLength?: number
}

export interface ShapeProps extends ModifierProps {
  shape: SwiftUIShapeKind
  /** For `roundedRectangle`. */
  shapeCornerRadius?: number
  fill?: SwiftUIColor
  fillGradient?: SwiftUIGradientInput
  /** Strokes the outline in this color instead of filling the shape. */
  stroke?: SwiftUIColor
  lineWidth?: number
}

export interface ProgressViewProps extends ModifierProps {
  kind: SwiftUIProgressKind
  value?: number
  total?: number
  /** With `end`, a linear or circular progress view advances by itself between the dates. */
  start?: Date
  end?: Date
  tint?: SwiftUIColor
  label?: string
}

export interface BitmapImageProps extends ModifierProps {
  source: SwiftUIBitmapSource
  path: string
  contentMode?: SwiftUIContentMode
  template?: boolean
}

export interface ChartProps extends ModifierProps {
  kind: SwiftUIChartKind
  points: ReadonlyArray<SwiftUIChartPoint>
  color?: SwiftUIColor
  showAxes?: boolean
}

function optionalColor(color: SwiftUIColor | undefined): string | undefined {
  if (color === undefined) return undefined
  return serializeSwiftUIColor(color)
}

function serializeGradient(value: SwiftUIGradientInput | undefined): SwiftUIGradient | undefined {
  if (value === undefined) return undefined
  return {
    kind: value.kind,
    colors: value.colors.map(serializeSwiftUIColor),
    stops: value.stops === undefined ? undefined : [...value.stops],
    startPoint: value.startPoint,
    endPoint: value.endPoint,
  }
}

function serializeBorder(value: SwiftUIBorderInput | undefined): SwiftUIBorder | undefined {
  if (value === undefined) return undefined
  return {
    color: serializeSwiftUIColor(value.color),
    width: value.width,
  }
}

function serializeShadow(value: SwiftUIShadowInput | undefined): SwiftUIShadow | undefined {
  if (value === undefined) return undefined
  return {
    color: optionalColor(value.color),
    radius: value.radius,
    x: value.x,
    y: value.y,
  }
}

function modifiers(props: ModifierProps): SwiftUIModifiers {
  return {
    padding: props.padding,
    frame: props.frame,
    foregroundStyle: optionalColor(props.foregroundStyle),
    foregroundGradient: serializeGradient(props.foregroundGradient),
    background: optionalColor(props.background),
    backgroundGradient: serializeGradient(props.backgroundGradient),
    border: serializeBorder(props.border),
    cornerRadius: props.cornerRadius,
    shadow: serializeShadow(props.shadow),
    opacity: props.opacity,
    rotation: props.rotation,
    offset: props.offset,
    contentTransition: props.contentTransition,
    widgetAccentable: props.widgetAccentable,
    privacySensitive: props.privacySensitive,
    redacted: props.redacted,
    unredacted: props.unredacted,
    invalidatableContent: props.invalidatableContent,
    renderingModes: props.renderingModes,
  }
}

function isChildArray(child: SwiftUIElement | ReadonlyArray<SwiftUIChild>): child is ReadonlyArray<SwiftUIChild> {
  return Array.isArray(child)
}

export function flattenChildren(child: SwiftUIChild, into: SwiftUIElement[] = []): SwiftUIElement[] {
  if (child === null || child === undefined || typeof child === 'boolean') return into
  if (isChildArray(child)) {
    for (const nested of child) flattenChildren(nested, into)
    return into
  }
  into.push(child)
  return into
}

function text(child: TextChild): string {
  if (child === null || child === undefined || typeof child === 'boolean') return ''
  if (typeof child === 'string') return child
  if (typeof child === 'number') return String(child)
  return child.map(text).join('')
}

function stack(
  axis: SwiftUIStackNode['axis'],
  alignment: SwiftUIAlignment,
  spacing: number | undefined,
  props: ModifierProps & { scrollable?: boolean; children?: SwiftUIChild }
): SwiftUIElement {
  const node: SwiftUIStackNode = {
    axis: axis,
    alignment: alignment,
    spacing: spacing,
    scrollable: props.scrollable,
    children: [],
    modifiers: modifiers(props),
  }
  return { node: node, children: flattenChildren(props.children) }
}

function leaf(node: SwiftUINode): SwiftUIElement {
  return { node: node, children: [] }
}

export function VStack(props: VStackProps): SwiftUIElement {
  return stack('vertical', props.alignment ?? 'center', props.spacing, props)
}

export function HStack(props: HStackProps): SwiftUIElement {
  return stack('horizontal', props.alignment ?? 'center', props.spacing, props)
}

export function ZStack(props: ZStackProps): SwiftUIElement {
  return stack('layered', props.alignment ?? 'center', undefined, props)
}

export function Text(props: TextProps): SwiftUIElement {
  const font = props.font ?? {}
  if (props.date !== undefined) {
    return leaf({ date: props.date.getTime(), dateStyle: props.dateStyle, font: font, modifiers: modifiers(props) })
  }
  return leaf({ text: text(props.children), font: font, lineLimit: props.lineLimit, strikethrough: props.strikethrough ?? false, modifiers: modifiers(props) })
}

export function Image(props: ImageProps): SwiftUIElement {
  return leaf({ systemName: props.systemName, font: props.font ?? {}, imageScale: props.imageScale, modifiers: modifiers(props) })
}

/** `Link(destination:)`: opens the URL when its children are tapped. */
export function Link(props: LinkProps): SwiftUIElement {
  return { node: { control: 'link', url: props.destination, children: [], modifiers: modifiers(props) }, children: flattenChildren(props.children) }
}

/** `Button(intent:)` in widgets: performs `action` when tapped. The children are its label. */
export function Button(props: ButtonProps): SwiftUIElement {
  return { node: { control: 'button', action: props.action, children: [], modifiers: modifiers(props) }, children: flattenChildren(props.children) }
}

/** `Toggle(isOn:intent:)` in widgets: flips `isOn` right away, then performs `action` with the new value. */
export function Toggle(props: ToggleProps): SwiftUIElement {
  return {
    node: { control: 'toggle', action: props.action, isOn: props.isOn, toggleStyle: props.toggleStyle, children: [], modifiers: modifiers(props) },
    children: flattenChildren(props.children),
  }
}

export function Spacer(props: SpacerProps): SwiftUIElement {
  return leaf({ minLength: props.minLength ?? 0 })
}

/** A shape, such as `Capsule()` or `Circle()`, or a `Divider()`. */
export function Shape(props: ShapeProps): SwiftUIElement {
  return leaf({
    shape: props.shape,
    cornerRadius: props.shapeCornerRadius,
    fill: optionalColor(props.fill),
    fillGradient: serializeGradient(props.fillGradient),
    stroke: optionalColor(props.stroke),
    lineWidth: props.lineWidth,
    modifiers: modifiers(props),
  })
}

/** `ProgressView` or `Gauge`. */
export function ProgressView(props: ProgressViewProps): SwiftUIElement {
  return leaf({
    progress: props.kind,
    value: props.value,
    total: props.total,
    startDate: props.start?.getTime(),
    endDate: props.end?.getTime(),
    tint: optionalColor(props.tint),
    label: props.label,
    modifiers: modifiers(props),
  })
}

/** `Image(uiImage:)` from a file in the bundle or at an absolute path. */
export function BitmapImage(props: BitmapImageProps): SwiftUIElement {
  return leaf({ bitmap: props.source, path: props.path, contentMode: props.contentMode, template: props.template, modifiers: modifiers(props) })
}

/** A Swift Charts chart with one kind of mark. */
export function Chart(props: ChartProps): SwiftUIElement {
  return leaf({ chart: props.kind, points: [...props.points], color: optionalColor(props.color), showAxes: props.showAxes, modifiers: modifiers(props) })
}

/** Groups children without adding a view. */
export function Fragment(props: { children?: SwiftUIChild }): ReadonlyArray<SwiftUIElement> {
  return flattenChildren(props.children)
}
