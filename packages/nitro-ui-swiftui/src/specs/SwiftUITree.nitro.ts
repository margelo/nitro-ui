import { iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/SwiftUITree'

export type SwiftUIStackAxis = 'vertical' | 'horizontal' | 'layered'
export type SwiftUIAlignment = 'topLeading' | 'top' | 'topTrailing' | 'leading' | 'center' | 'trailing' | 'bottomLeading' | 'bottom' | 'bottomTrailing'
export type SwiftUITextStyle = 'largeTitle' | 'title' | 'title2' | 'title3' | 'headline' | 'subheadline' | 'body' | 'callout' | 'footnote' | 'caption' | 'caption2'
export type SwiftUIFontWeight = 'ultraLight' | 'thin' | 'light' | 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy' | 'black'
export type SwiftUIImageScale = 'small' | 'medium' | 'large'
export type SwiftUIFontDesign = 'default' | 'rounded' | 'monospaced' | 'serif'
export type SwiftUIDateStyle = 'relative' | 'timer' | 'time' | 'date' | 'offset'

/** `.font(...)`: a Dynamic Type style, or a fixed size that no longer scales. */
export interface SwiftUIFont {
  /** A custom font's PostScript or family name. It scales with `style`, or with body text without one. */
  family?: string
  style?: SwiftUITextStyle
  size?: number
  weight?: SwiftUIFontWeight
  design?: SwiftUIFontDesign
}

/** `.frame(...)`. A maximum of `Infinity` fills the available space. */
export interface SwiftUIFrame {
  width?: number
  height?: number
  maxWidth?: number
  maxHeight?: number
  alignment?: SwiftUIAlignment
}

export type SwiftUIGradientKind = 'linear' | 'radial' | 'angular'
export type SwiftUIUnitPoint = 'topLeading' | 'top' | 'topTrailing' | 'leading' | 'center' | 'trailing' | 'bottomLeading' | 'bottom' | 'bottomTrailing'

/** A linear, radial or angular gradient. `stops` are 0 to 1, one per color; without them colors are spread evenly. */
export interface SwiftUIGradient {
  kind: SwiftUIGradientKind
  colors: string[]
  stops?: number[]
  /** Linear gradients run from `startPoint` to `endPoint`. Defaults: top to bottom. */
  startPoint?: SwiftUIUnitPoint
  endPoint?: SwiftUIUnitPoint
}

export interface SwiftUIShadow {
  color?: string
  radius: number
  x?: number
  y?: number
}

export interface SwiftUIBorder {
  color: string
  width: number
}

export interface SwiftUIOffset {
  x: number
  y: number
}

export type SwiftUIRedactionReason = 'placeholder' | 'privacy' | 'invalidated'
export type SwiftUIContentTransition = 'numericText' | 'opacity' | 'interpolate'
export type SwiftUIRenderingMode = 'fullColor' | 'accented' | 'vibrant'

/** Modifiers in the order native code applies them. Colors are `#RRGGBB`, `#RRGGBBAA` or a semantic name. */
export interface SwiftUIModifiers {
  padding?: number
  frame?: SwiftUIFrame
  foregroundStyle?: string
  /** A gradient fill for text and symbols. Overrides `foregroundStyle`. */
  foregroundGradient?: SwiftUIGradient
  background?: string
  /** Drawn behind the view, over `background`. */
  backgroundGradient?: SwiftUIGradient
  border?: SwiftUIBorder
  cornerRadius?: number
  shadow?: SwiftUIShadow
  opacity?: number
  /** Degrees, clockwise. */
  rotation?: number
  offset?: SwiftUIOffset
  /** `.contentTransition(...)`: how text changes between timeline entries. */
  contentTransition?: SwiftUIContentTransition
  /** `.widgetAccentable()`: draws the view in the accent group when a widget is tinted. */
  widgetAccentable?: boolean
  /** `.privacySensitive()`: redacts the view while the device is locked. */
  privacySensitive?: boolean
  redacted?: SwiftUIRedactionReason
  unredacted?: boolean
  /** `.invalidatableContent()`: marks content that goes stale while an interactive widget updates. iOS 17. */
  invalidatableContent?: boolean
  /** Draws the view only in these widget rendering modes, such as `fullColor` on the home screen. */
  renderingModes?: SwiftUIRenderingMode[]
}

// Nitro can't express recursive types, so a tree is a flat node table and stacks
// refer to their children by index. Each node has a required field the others lack,
// which tells the variant cases apart.

export interface SwiftUIStackNode {
  axis: SwiftUIStackAxis
  alignment: SwiftUIAlignment
  spacing?: number
  /** When true, Android Glance draws this vertical stack as a scrollable LazyColumn. */
  scrollable?: boolean
  /** Indices into the tree's nodes. */
  children: number[]
  modifiers: SwiftUIModifiers
}

export interface SwiftUITextNode {
  text: string
  font: SwiftUIFont
  lineLimit?: number
  strikethrough: boolean
  modifiers: SwiftUIModifiers
}

export interface SwiftUIDateNode {
  /** Milliseconds since the Unix epoch. */
  date: number
  dateStyle: SwiftUIDateStyle
  font: SwiftUIFont
  modifiers: SwiftUIModifiers
}

export interface SwiftUIImageNode {
  /** An SF Symbol name. */
  systemName: string
  font: SwiftUIFont
  /** `.imageScale(...)`: the symbol's size relative to the font. */
  imageScale?: SwiftUIImageScale
  modifiers: SwiftUIModifiers
}

export interface SwiftUISpacerNode {
  minLength: number
}

/** `button` and `toggle` run App Intents, which a later change adds. Until then they draw only their label. */
export type SwiftUIControlKind = 'link' | 'button' | 'toggle'
export type SwiftUIToggleStyle = 'switch' | 'checkbox'

/** A view that wraps its children and reacts to taps, such as `Link`. */
export interface SwiftUIControlNode {
  control: SwiftUIControlKind
  /** The absolute URL a `link` opens. */
  url?: string
  /**
   * What a `button` or `toggle` does, as a string its host understands. Hosts install the views
   * that perform actions; without one, the control draws only its label.
   */
  action?: string
  /** Whether a `toggle` is on. */
  isOn?: boolean
  /** Control appearance on Android Glance: `switch` (default) or `checkbox`. */
  toggleStyle?: SwiftUIToggleStyle
  /** Indices into the tree's nodes, drawn as the control's label. */
  children: number[]
  modifiers: SwiftUIModifiers
}

export type SwiftUIShapeKind = 'rectangle' | 'roundedRectangle' | 'capsule' | 'circle' | 'ellipse' | 'divider'

/** A shape that fills or strokes the space it gets, or a `Divider`. */
export interface SwiftUIShapeNode {
  shape: SwiftUIShapeKind
  /** For `roundedRectangle`. */
  cornerRadius?: number
  fill?: string
  fillGradient?: SwiftUIGradient
  /** Strokes the outline instead of filling, when set. */
  stroke?: string
  lineWidth?: number
  modifiers: SwiftUIModifiers
}

export type SwiftUIProgressKind = 'linear' | 'circular' | 'gauge' | 'gaugeCircular' | 'gaugeCapacity'

/**
 * `ProgressView` or `Gauge`. With `startDate` and `endDate`, a linear or circular progress view
 * advances on screen by itself, without new timeline entries.
 */
export interface SwiftUIProgressNode {
  progress: SwiftUIProgressKind
  value?: number
  /** The value at completion. Defaults to 1. */
  total?: number
  /** Milliseconds since the Unix epoch. */
  startDate?: number
  endDate?: number
  tint?: string
  /** Text under a linear progress view, or in the middle of a circular gauge. */
  label?: string
  modifiers: SwiftUIModifiers
}

export type SwiftUIBitmapSource = 'bundle' | 'file'
export type SwiftUIContentMode = 'fit' | 'fill'

/** A bitmap image: a file in the app bundle, or a file anywhere the process can read, such as an App Group. */
export interface SwiftUIBitmapNode {
  bitmap: SwiftUIBitmapSource
  /** A path relative to the main bundle for `bundle`, or an absolute path for `file`. */
  path: string
  /** Scales the image to its frame. Without it, the image keeps its pixel size. */
  contentMode?: SwiftUIContentMode
  /** Draws the image as a template that `foregroundStyle` colors. */
  template?: boolean
  modifiers: SwiftUIModifiers
}

export type SwiftUIChartKind = 'bar' | 'line' | 'area' | 'point'

export interface SwiftUIChartPoint {
  /** The category or x-axis label. */
  label: string
  value: number
  /** Points with the same series share a color and, for lines, a line. */
  series?: string
}

/** A Swift Charts chart of one mark kind. Axes are hidden unless `showAxes` is set, which suits widgets. */
export interface SwiftUIChartNode {
  chart: SwiftUIChartKind
  points: SwiftUIChartPoint[]
  color?: string
  showAxes?: boolean
  modifiers: SwiftUIModifiers
}

export type SwiftUINode =
  | SwiftUIStackNode
  | SwiftUITextNode
  | SwiftUIDateNode
  | SwiftUIImageNode
  | SwiftUISpacerNode
  | SwiftUIControlNode
  | SwiftUIShapeNode
  | SwiftUIProgressNode
  | SwiftUIBitmapNode
  | SwiftUIChartNode

/**
 * An immutable SwiftUI view tree that native code can draw, for example in a widget.
 * Other Nitro modules pass it across their own boundaries: Nitro shares HybridObjects
 * between modules, but would generate a second, incompatible copy of the node structs.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridSwiftUITree' } })
export declare class SwiftUITree extends HybridObject {
  /** @param root The index of the root node in `nodes`. */
  public constructor(nodes: SwiftUINode[], root: number)

  readonly nodes: SwiftUINode[]
  readonly root: number
}
