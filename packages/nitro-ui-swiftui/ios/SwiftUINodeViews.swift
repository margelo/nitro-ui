import Charts
public import SwiftUI
import UIKit
import WidgetKit

// Views for shapes, progress, bitmaps and charts, and the modifiers beyond layout and color.

struct SwiftUIShapeView: View {
  let node: SwiftUIShapeNode

  var body: some View {
    switch node.shape {
    case .divider:
      if let color = node.fill ?? node.modifiers.foregroundStyle {
        Divider().overlay(Color(nitroColor: color)).nitroModifiers(node.modifiers)
      } else {
        Divider().nitroModifiers(node.modifiers)
      }
    case .rectangle:
      styled(Rectangle())
    case .roundedrectangle:
      styled(RoundedRectangle(cornerRadius: CGFloat(node.cornerRadius ?? 0), style: .continuous))
    case .capsule:
      styled(Capsule(style: .continuous))
    case .circle:
      styled(Circle())
    case .ellipse:
      styled(Ellipse())
    }
  }

  @ViewBuilder
  private func styled<S: Shape>(_ shape: S) -> some View {
    if let stroke = node.stroke {
      shape.stroke(Color(nitroColor: stroke), lineWidth: CGFloat(node.lineWidth ?? 1))
        .nitroModifiers(node.modifiers)
    } else if let gradient = node.fillGradient {
      shape.fill(AnyShapeStyle(gradient))
        .nitroModifiers(node.modifiers)
    } else {
      shape.fill(node.fill.map { Color(nitroColor: $0) } ?? Color.primary)
        .nitroModifiers(node.modifiers)
    }
  }
}

struct SwiftUIProgressView: View {
  let node: SwiftUIProgressNode

  private var total: Double {
    guard let raw = node.total, raw.isFinite, raw > 0 else { return 1 }
    return raw
  }
  private var value: Double {
    guard let raw = node.value, raw.isFinite else { return 0 }
    return min(max(raw, 0), total)
  }
  private var tint: Color? { node.tint.map { Color(nitroColor: $0) } }

  var body: some View {
    content
      .tint(tint)
      .nitroModifiers(node.modifiers)
  }

  @ViewBuilder
  private var content: some View {
    switch node.progress {
    case .linear:
      if let interval = timerInterval {
        ProgressView(timerInterval: interval, countsDown: false) { label }
      } else {
        ProgressView(value: value, total: total) { label }
      }
    case .circular:
      if let interval = timerInterval {
        ProgressView(timerInterval: interval, countsDown: false) { label }.progressViewStyle(.circular)
      } else {
        ProgressView(value: value, total: total) { label }.progressViewStyle(.circular)
      }
    case .gauge:
      Gauge(value: value, in: 0...total) { label }
        .gaugeStyle(.accessoryLinear)
    case .gaugecircular:
      Gauge(value: value, in: 0...total) { EmptyView() } currentValueLabel: { label }
        .gaugeStyle(.accessoryCircular)
    case .gaugecapacity:
      Gauge(value: value, in: 0...total) { EmptyView() } currentValueLabel: { label }
        .gaugeStyle(.accessoryCircularCapacity)
    }
  }

  @ViewBuilder
  private var label: some View {
    if let text = node.label {
      Text(text)
    }
  }

  private var timerInterval: ClosedRange<Date>? {
    guard let start = node.startDate, let end = node.endDate, start.isFinite, end.isFinite, end > start else { return nil }
    return Date(milliseconds: start)...Date(milliseconds: end)
  }
}

struct SwiftUIBitmapView: View {
  let node: SwiftUIBitmapNode

  var body: some View {
    if let image = loadImage() {
      sized(Image(uiImage: image).renderingMode(node.template == true ? .template : .original))
        .nitroModifiers(node.modifiers, clipped: node.contentMode == .fill)
    } else {
      // A missing file keeps the frame, so the layout doesn't jump when it appears later.
      Color.clear.nitroModifiers(node.modifiers)
    }
  }

  @ViewBuilder
  private func sized(_ image: Image) -> some View {
    switch node.contentMode {
    case .fit:
      image.resizable().aspectRatio(contentMode: .fit)
    case .fill:
      image.resizable().aspectRatio(contentMode: .fill)
    case nil:
      image
    }
  }

  private func loadImage() -> UIImage? {
    switch node.bitmap {
    case .bundle:
      let base = Bundle.main.bundleURL.standardizedFileURL
      let target = base.appendingPathComponent(node.path).standardizedFileURL
      if target.path.hasPrefix(base.path + "/"), let image = UIImage(contentsOfFile: target.path) {
        return image
      }
      // In-app widget previews run inside the host app, while widget bundle assets live in embedded .appex extensions.
      if let plugInsURL = Bundle.main.builtInPlugInsURL,
        let entries = try? FileManager.default.contentsOfDirectory(at: plugInsURL, includingPropertiesForKeys: nil) {
        for entry in entries where entry.pathExtension == "appex" {
          let extBase = entry.standardizedFileURL
          let extTarget = extBase.appendingPathComponent(node.path).standardizedFileURL
          if extTarget.path.hasPrefix(extBase.path + "/"), let image = UIImage(contentsOfFile: extTarget.path) {
            return image
          }
        }
      }
      return nil
    case .file:
      return UIImage(contentsOfFile: node.path)
    }
  }
}

struct SwiftUIChartView: View {
  let node: SwiftUIChartNode

  var body: some View {
    let finitePoints = node.points.filter { $0.value.isFinite }
    let points = Array(finitePoints.enumerated())
    let hasSeries = finitePoints.contains { $0.series != nil }
    Chart(points, id: \.offset) { item in
      styledMark(item.element, hasSeries: hasSeries)
    }
    .chartLegend(hasSeries && node.showAxes == true ? .automatic : .hidden)
    .chartXAxis(node.showAxes == true ? .automatic : .hidden)
    .chartYAxis(node.showAxes == true ? .automatic : .hidden)
    .nitroModifiers(node.modifiers)
  }

  @ChartContentBuilder
  private func styledMark(_ point: SwiftUIChartPoint, hasSeries: Bool) -> some ChartContent {
    if hasSeries {
      mark(point).foregroundStyle(by: .value("Series", point.series ?? ""))
    } else {
      mark(point).foregroundStyle(node.color.map { Color(nitroColor: $0) } ?? Color.accentColor)
    }
  }

  @ChartContentBuilder
  private func mark(_ point: SwiftUIChartPoint) -> some ChartContent {
    switch node.chart {
    case .bar:
      BarMark(x: .value("Label", point.label), y: .value("Value", point.value))
    case .line:
      LineMark(x: .value("Label", point.label), y: .value("Value", point.value))
    case .area:
      AreaMark(x: .value("Label", point.label), y: .value("Value", point.value))
    case .point:
      PointMark(x: .value("Label", point.label), y: .value("Value", point.value))
    }
  }
}

extension SwiftUI.UnitPoint {
  init(_ point: SwiftUIUnitPoint) {
    switch point {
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

extension AnyShapeStyle {
  init(_ gradient: SwiftUIGradient) {
    let colors = gradient.colors.map { Color(nitroColor: $0) }
    let stops: Gradient
    if let locations = gradient.stops, locations.count == colors.count {
      stops = Gradient(stops: zip(colors, locations).map { Gradient.Stop(color: $0, location: CGFloat($1)) })
    } else {
      stops = Gradient(colors: colors)
    }
    switch gradient.kind {
    case .linear:
      let start = gradient.startPoint.map(UnitPoint.init) ?? .top
      let end = gradient.endPoint.map(UnitPoint.init) ?? .bottom
      self.init(LinearGradient(gradient: stops, startPoint: start, endPoint: end))
    case .radial:
      self.init(EllipticalGradient(gradient: stops, center: gradient.startPoint.map(UnitPoint.init) ?? .center))
    case .angular:
      self.init(AngularGradient(gradient: stops, center: gradient.startPoint.map(UnitPoint.init) ?? .center))
    }
  }
}

struct NitroEffects: ViewModifier {
  let modifiers: SwiftUIModifiers

  func body(content: Content) -> some View {
    content
      .nitroRotation(modifiers.rotation)
      .nitroOffset(modifiers.offset)
      .nitroContentTransition(modifiers.contentTransition)
      .nitroWidgetAccentable(modifiers.widgetAccentable)
      .nitroPrivacySensitive(modifiers.privacySensitive)
      .nitroRedacted(modifiers.redacted)
      .nitroUnredacted(modifiers.unredacted)
      .nitroInvalidatableContent(modifiers.invalidatableContent)
      .nitroRenderingModes(modifiers.renderingModes)
  }
}

extension View {
  /// Modifiers that aren't layout or color, applied after them.
  func nitroEffects(_ modifiers: SwiftUIModifiers) -> ModifiedContent<Self, NitroEffects> {
    modifier(NitroEffects(modifiers: modifiers))
  }

  @ViewBuilder
  func nitroRenderingModes(_ modes: [SwiftUIRenderingMode]?) -> some View {
    if let modes {
      self.modifier(RenderingModeFilter(modes: modes))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroForegroundGradient(_ gradient: SwiftUIGradient?) -> some View {
    if let gradient {
      self.foregroundStyle(AnyShapeStyle(gradient))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroBackgroundGradient(_ gradient: SwiftUIGradient?) -> some View {
    if let gradient {
      self.background(Rectangle().fill(AnyShapeStyle(gradient)))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroBorder(_ border: SwiftUIBorder?, cornerRadius: Double?) -> some View {
    if let border {
      self.overlay(
        RoundedRectangle(cornerRadius: CGFloat(cornerRadius ?? 0), style: .continuous)
          .stroke(Color(nitroColor: border.color), lineWidth: CGFloat(border.width))
      )
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroShadow(_ shadow: SwiftUIShadow?) -> some View {
    if let shadow {
      self.shadow(
        color: shadow.color.map { Color(nitroColor: $0) } ?? Color.black.opacity(0.33),
        radius: CGFloat(shadow.radius),
        x: CGFloat(shadow.x ?? 0),
        y: CGFloat(shadow.y ?? 0)
      )
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroRotation(_ degrees: Double?) -> some View {
    if let degrees {
      self.rotationEffect(.degrees(degrees))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroOffset(_ offset: SwiftUIOffset?) -> some View {
    if let offset {
      self.offset(x: CGFloat(offset.x), y: CGFloat(offset.y))
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroContentTransition(_ transition: SwiftUIContentTransition?) -> some View {
    switch transition {
    case .numerictext:
      if #available(iOS 17.0, *) {
        self.contentTransition(.numericText())
      } else {
        self.contentTransition(.interpolate)
      }
    case .opacity:
      self.contentTransition(.opacity)
    case .interpolate:
      self.contentTransition(.interpolate)
    case nil:
      self
    }
  }

  @ViewBuilder
  func nitroWidgetAccentable(_ accentable: Bool?) -> some View {
    if let accentable {
      self.widgetAccentable(accentable)
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroPrivacySensitive(_ sensitive: Bool?) -> some View {
    if let sensitive {
      self.privacySensitive(sensitive)
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroRedacted(_ reason: SwiftUIRedactionReason?) -> some View {
    switch reason {
    case .placeholder:
      self.redacted(reason: .placeholder)
    case .privacy:
      self.redacted(reason: .privacy)
    case .invalidated:
      if #available(iOS 17.0, *) {
        self.redacted(reason: .invalidated)
      } else {
        self.redacted(reason: .placeholder)
      }
    case nil:
      self
    }
  }

  @ViewBuilder
  func nitroUnredacted(_ unredacted: Bool?) -> some View {
    if unredacted == true {
      self.unredacted()
    } else {
      self
    }
  }

  @ViewBuilder
  func nitroInvalidatableContent(_ invalidatable: Bool?) -> some View {
    if let invalidatable {
      if #available(iOS 17.0, *) {
        self.invalidatableContent(invalidatable)
      } else {
        self
      }
    } else {
      self
    }
  }
}

/// Hides a view in widget rendering modes it isn't meant for, such as a photo in the tinted mode.
struct RenderingModeFilter: ViewModifier {
  let modes: [SwiftUIRenderingMode]
  @Environment(\.widgetRenderingMode) private var renderingMode

  func body(content: Content) -> some View {
    if modes.contains(where: { $0.matches(renderingMode) }) == false {
      EmptyView()
    } else {
      content
    }
  }
}

extension SwiftUIRenderingMode {
  func matches(_ mode: WidgetRenderingMode) -> Bool {
    switch self {
    case .fullcolor: return mode == .fullColor
    case .accented: return mode == .accented
    case .vibrant: return mode == .vibrant
    }
  }
}
