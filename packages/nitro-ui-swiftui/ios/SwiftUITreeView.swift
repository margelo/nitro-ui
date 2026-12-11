public import SwiftUI
import UIKit

/// Draws a ``SwiftUITree`` that JavaScript described. Hosts such as WidgetKit embed it like any SwiftUI view.
public struct SwiftUITreeView: View {
  private let nodes: [SwiftUINode]
  private let root: Int

  public init(tree: any HybridSwiftUITreeSpec) {
    self.nodes = tree.nodes
    self.root = Int(exactly: tree.root) ?? -1
  }

  public var body: some View {
    SwiftUINodeView(nodes: nodes, index: root)
  }
}

/// Builds the views that perform a tree's `button` and `toggle` actions. Hosts install it with
/// `.environment(\.nitroControlActions, ...)`, since only they know what an action means: a widget
/// wraps the label in `Button(intent:)`. Without it, controls draw only their labels.
public struct SwiftUIControlActions {
  public let button: (_ action: String, _ label: AnyView) -> AnyView
  public let toggle: (_ action: String, _ isOn: Bool, _ label: AnyView) -> AnyView

  public init(
    button: @escaping (_ action: String, _ label: AnyView) -> AnyView,
    toggle: @escaping (_ action: String, _ isOn: Bool, _ label: AnyView) -> AnyView
  ) {
    self.button = button
    self.toggle = toggle
  }
}

private struct SwiftUIControlActionsKey: EnvironmentKey {
  static let defaultValue: SwiftUIControlActions? = nil
}

extension EnvironmentValues {
  public var nitroControlActions: SwiftUIControlActions? {
    get { self[SwiftUIControlActionsKey.self] }
    set { self[SwiftUIControlActionsKey.self] = newValue }
  }
}

struct SwiftUINodeView: View {
  let nodes: [SwiftUINode]
  let index: Int
  @Environment(\.nitroControlActions) private var actions

  var body: some View {
    if nodes.indices.contains(index) {
      switch nodes[index] {
      case .first(let stack):
        stackView(stack)
      case .second(let text):
        Text(text.text)
          .font(Font(text.font))
          .strikethrough(text.strikethrough)
          .lineLimit(text.lineLimit.flatMap { value in
            guard value.isFinite, value >= 0, value <= Double(Int.max) else { return nil }
            return Int(value)
          })
          .nitroModifiers(text.modifiers)
      case .third(let date):
        Text(Date(milliseconds: date.date), style: Text.DateStyle(date.dateStyle))
          .font(Font(date.font))
          .nitroModifiers(date.modifiers)
      case .fourth(let image):
        Image(systemName: image.systemName)
          .font(Font(image.font))
          .nitroImageScale(image.imageScale)
          .nitroModifiers(image.modifiers)
      case .fifth(let spacer):
        Spacer(minLength: spacer.minLength)
      case .sixth(let control):
        controlView(control)
      case .seventh(let shape):
        SwiftUIShapeView(node: shape)
      case .eigth(let progress):
        SwiftUIProgressView(node: progress)
      case .ninth(let bitmap):
        SwiftUIBitmapView(node: bitmap)
      case .tenth(let chart):
        SwiftUIChartView(node: chart)
      }
    }
  }

  @ViewBuilder
  private func stackView(_ stack: SwiftUIStackNode) -> some View {
    let spacing = stack.spacing.map { CGFloat($0) }
    let alignment = SwiftUI.Alignment(stack.alignment)
    switch stack.axis {
    case .vertical:
      VStack(alignment: alignment.horizontal, spacing: spacing) { children(stack) }
        .nitroModifiers(stack.modifiers)
    case .horizontal:
      HStack(alignment: alignment.vertical, spacing: spacing) { children(stack) }
        .nitroModifiers(stack.modifiers)
    case .layered:
      ZStack(alignment: alignment) { children(stack) }
        .nitroModifiers(stack.modifiers)
    }
  }

  private func children(_ stack: SwiftUIStackNode) -> some View {
    children(stack.children)
  }

  private func children(_ indices: [Double]) -> some View {
    ForEach(Array(indices.enumerated()), id: \.offset) { _, child in
      SwiftUINodeView(nodes: nodes, index: Int(exactly: child) ?? -1)
    }
  }

  @ViewBuilder
  private func controlView(_ control: SwiftUIControlNode) -> some View {
    switch control.control {
    case .link:
      if let url = control.url.flatMap(URL.init(string:)) {
        Link(destination: url) { children(control.children) }
          .nitroModifiers(control.modifiers)
      } else {
        // An invalid URL still draws its label, so the layout doesn't change.
        ZStack { children(control.children) }
          .nitroModifiers(control.modifiers)
      }
    case .button:
      if let actions, let action = control.action {
        actions.button(action, AnyView(children(control.children)))
          .nitroModifiers(control.modifiers)
      } else {
        ZStack { children(control.children) }
          .nitroModifiers(control.modifiers)
      }
    case .toggle:
      if let actions, let action = control.action {
        actions.toggle(action, control.isOn ?? false, AnyView(children(control.children)))
          .nitroModifiers(control.modifiers)
      } else {
        ZStack { children(control.children) }
          .nitroModifiers(control.modifiers)
      }
    }
  }
}

extension SwiftUI.Alignment {
  init(_ alignment: SwiftUIAlignment) {
    switch alignment {
    case .topleading: self = .topLeading
    case .top: self = .top
    case .toptrailing: self = .topTrailing
    case .leading: self = .leading
    case .center: self = .center
    case .trailing: self = .trailing
    case .bottomleading: self = .bottomLeading
    case .bottom: self = .bottom
    case .bottomtrailing: self = .bottomTrailing
    }
  }
}

extension Text.DateStyle {
  init(_ style: SwiftUIDateStyle) {
    switch style {
    case .relative: self = .relative
    case .timer: self = .timer
    case .time: self = .time
    case .date: self = .date
    case .offset: self = .offset
    }
  }
}

extension Font {
  init?(_ font: SwiftUIFont) {
    let weight = font.weight.map(Font.Weight.init)
    let design = font.design.map(Font.Design.init)
    if let family = font.family {
      let style = font.style.map(Font.TextStyle.init) ?? .body
      let base: Font
      if let size = font.size {
        base = .custom(family, fixedSize: CGFloat(size))
      } else {
        // The size at the default text size: `relativeTo:` applies the user's Dynamic Type setting once.
        let defaultSize = UITraitCollection(preferredContentSizeCategory: .large)
        let size = UIFont.preferredFont(forTextStyle: UIFont.TextStyle(style), compatibleWith: defaultSize).pointSize
        base = .custom(family, size: size, relativeTo: style)
      }
      self = weight.map { base.weight($0) } ?? base
    } else if let size = font.size {
      self = .system(size: size, weight: weight, design: design)
    } else if let style = font.style {
      self = .system(Font.TextStyle(style), design: design, weight: weight)
    } else if weight != nil || design != nil {
      self = .system(.body, design: design, weight: weight)
    } else {
      return nil
    }
  }
}

extension UIFont.TextStyle {
  init(_ style: Font.TextStyle) {
    switch style {
    case .largeTitle: self = .largeTitle
    case .title: self = .title1
    case .title2: self = .title2
    case .title3: self = .title3
    case .headline: self = .headline
    case .subheadline: self = .subheadline
    case .callout: self = .callout
    case .footnote: self = .footnote
    case .caption: self = .caption1
    case .caption2: self = .caption2
    default: self = .body
    }
  }
}

extension Font.Weight {
  init(_ weight: SwiftUIFontWeight) {
    switch weight {
    case .ultralight: self = .ultraLight
    case .thin: self = .thin
    case .light: self = .light
    case .regular: self = .regular
    case .medium: self = .medium
    case .semibold: self = .semibold
    case .bold: self = .bold
    case .heavy: self = .heavy
    case .black: self = .black
    }
  }
}

extension Image.Scale {
  init(_ scale: SwiftUIImageScale) {
    switch scale {
    case .small: self = .small
    case .medium: self = .medium
    case .large: self = .large
    }
  }
}

extension Font.Design {
  init(_ design: SwiftUIFontDesign) {
    switch design {
    case .default: self = .default
    case .rounded: self = .rounded
    case .monospaced: self = .monospaced
    case .serif: self = .serif
    }
  }
}

extension Font.TextStyle {
  init(_ style: SwiftUITextStyle) {
    switch style {
    case .largetitle: self = .largeTitle
    case .title: self = .title
    case .title2: self = .title2
    case .title3: self = .title3
    case .headline: self = .headline
    case .subheadline: self = .subheadline
    case .body: self = .body
    case .callout: self = .callout
    case .footnote: self = .footnote
    case .caption: self = .caption
    case .caption2: self = .caption2
    }
  }
}

extension Date {
  init(milliseconds: Double) {
    self.init(timeIntervalSince1970: milliseconds / 1000)
  }
}

extension Color {
  /// Parses `#RRGGBB`, `#RRGGBBAA`, `dynamic:<light>|<dark>`, or a semantic color name. Unknown names are clear.
  public init(nitroColor name: String) {
    if name.hasPrefix("dynamic:") {
      let body = name.dropFirst("dynamic:".count)
      if let separator = body.firstIndex(of: "|") {
        let lightName = String(body[..<separator])
        let darkName = String(body[body.index(after: separator)...])
        self = Color(uiColor: UIColor { traits in
          let chosen = traits.userInterfaceStyle == .dark ? darkName : lightName
          return UIColor(Color(nitroStaticColor: chosen)).resolvedColor(with: traits)
        })
        return
      }
    }
    self.init(nitroStaticColor: name)
  }

  private init(nitroStaticColor name: String) {
    let hex = name.dropFirst()
    if name.hasPrefix("#"), hex.count == 6 || hex.count == 8, hex.allSatisfy(\.isHexDigit), let value = UInt64(hex, radix: 16) {
      let rgba = hex.count == 8 ? value : (value << 8) | 0xFF
      self = Color(
        .sRGB,
        red: Double((rgba >> 24) & 0xFF) / 255,
        green: Double((rgba >> 16) & 0xFF) / 255,
        blue: Double((rgba >> 8) & 0xFF) / 255,
        opacity: Double(rgba & 0xFF) / 255
      )
      return
    }
    switch name {
    case "primary": self = .primary
    case "onPrimary": self = .white
    case "secondary": self = .secondary
    case "onSecondary": self = .white
    case "tertiary": self = Color(uiColor: .tertiaryLabel)
    case "accent": self = .accentColor
    case "background": self = Color(uiColor: .systemBackground)
    case "onBackground": self = .primary
    case "surface": self = Color(uiColor: .secondarySystemBackground)
    case "onSurface": self = .primary
    case "surfaceVariant": self = Color(uiColor: .tertiarySystemBackground)
    case "onSurfaceVariant": self = .secondary
    case "primaryContainer": self = .accentColor.opacity(0.18)
    case "onPrimaryContainer": self = .accentColor
    case "secondaryContainer": self = Color(uiColor: .secondarySystemFill)
    case "onSecondaryContainer": self = .primary
    case "tertiaryContainer": self = Color(uiColor: .tertiarySystemFill)
    case "onTertiaryContainer": self = .primary
    case "outline": self = Color(uiColor: .separator)
    case "inverseSurface": self = Color(uiColor: .label)
    case "inverseOnSurface": self = Color(uiColor: .systemBackground)
    case "error": self = .red
    case "onError": self = .white
    case "red": self = .red
    case "orange": self = .orange
    case "yellow": self = .yellow
    case "green": self = .green
    case "mint": self = .mint
    case "teal": self = .teal
    case "blue": self = .blue
    case "indigo": self = .indigo
    case "purple": self = .purple
    case "pink": self = .pink
    case "gray": self = .gray
    case "white": self = .white
    case "black": self = .black
    default: self = .clear
    }
  }
}

struct NitroModifiers: ViewModifier {
  let modifiers: SwiftUIModifiers
  let clipped: Bool

  func body(content: Content) -> some View {
    content
      .nitroPadding(modifiers.padding)
      .nitroFrame(modifiers.frame)
      .nitroClipped(clipped)
      .nitroForeground(modifiers.foregroundStyle)
      .nitroForegroundGradient(modifiers.foregroundGradient)
      .nitroBackground(modifiers.background)
      .nitroBackgroundGradient(modifiers.backgroundGradient)
      .nitroCornerRadius(modifiers.cornerRadius)
      .nitroBorder(modifiers.border, cornerRadius: modifiers.cornerRadius)
      .nitroShadow(modifiers.shadow)
      .nitroOpacity(modifiers.opacity)
      .nitroEffects(modifiers)
  }
}

extension View {
  /// Applies modifiers in the order `SwiftUIModifiers` declares them.
  func nitroModifiers(_ modifiers: SwiftUIModifiers, clipped: Bool = false) -> ModifiedContent<Self, NitroModifiers> {
    modifier(NitroModifiers(modifiers: modifiers, clipped: clipped))
  }

  @ViewBuilder
  func nitroClipped(_ clipped: Bool) -> some View {
    if clipped {
      self.clipped()
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroPadding(_ padding: Double?) -> some View {
    if let padding {
      self.padding(CGFloat(padding))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroImageScale(_ scale: SwiftUIImageScale?) -> some View {
    if let scale {
      self.imageScale(Image.Scale(scale))
    } else {
      self
    }
  }

  /// Leaves the inherited style alone when unset, so a stack's color reaches its children.
  @ViewBuilder
  func nitroForeground(_ color: String?) -> some View {
    if let color {
      self.foregroundStyle(Color(nitroColor: color))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroBackground(_ color: String?) -> some View {
    if let color {
      self.background(Color(nitroColor: color))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroCornerRadius(_ radius: Double?) -> some View {
    if let radius {
      self.clipShape(RoundedRectangle(cornerRadius: CGFloat(radius), style: .continuous))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroOpacity(_ opacity: Double?) -> some View {
    if let opacity {
      self.opacity(opacity)
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroFrame(_ frame: SwiftUIFrame?) -> some View {
    if let frame {
      let alignment = frame.alignment.map { SwiftUI.Alignment($0) } ?? .center
      self
        .frame(width: frame.width.map { CGFloat($0) }, height: frame.height.map { CGFloat($0) }, alignment: alignment)
        .frame(maxWidth: frame.maxWidth.map { CGFloat($0) }, maxHeight: frame.maxHeight.map { CGFloat($0) }, alignment: alignment)
    } else {
      self
    }
  }
}
