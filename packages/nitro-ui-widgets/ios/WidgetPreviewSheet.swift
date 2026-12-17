#if DEBUG
internal import Combine
internal import Foundation
internal import NitroUISwiftUI
internal import SwiftUI
internal import UIKit

// MARK: - Decoded Catalog Models

struct PreviewWidgetGradient: Decodable, Equatable {
  let colors: [String]
  let stops: [Double]?
  let kind: String?
  let direction: String?
}

struct PreviewParameterOption: Decodable, Equatable, Identifiable {
  let value: String
  let title: String
  var id: String { value }
}

struct PreviewWidgetParameter: Decodable, Equatable, Identifiable {
  let name: String
  let title: String
  let type: String
  let defaultValue: String?
  let options: [PreviewParameterOption]?
  var id: String { name }
}

struct PreviewWidgetRecommendation: Decodable, Equatable, Identifiable {
  let description: String
  let configuration: [String: String]
  var id: String { description }
}

struct PreviewWidgetDescriptor: Decodable, Equatable, Identifiable {
  let kind: String
  let displayName: String
  let description: String
  let families: [String]
  let background: String?
  let backgroundGradient: PreviewWidgetGradient?
  let contentMarginsDisabled: Bool
  let containerBackgroundRemovable: Bool?
  let parameters: [PreviewWidgetParameter]
  let recommendations: [PreviewWidgetRecommendation]
  var id: String { kind }

  var widgetFamilies: [WidgetFamily] {
    let parsed = families.compactMap { WidgetFamily(fromString: $0) }
    return parsed.isEmpty ? [.small] : parsed
  }
}

struct PreviewInteractionEvent: Identifiable {
  enum Kind {
    case button
    case toggle
    case link
    case error
  }
  let id = UUID()
  let timestamp: String
  let widgetKind: String
  let kind: Kind
  let title: String
  let detail: String?
  let url: URL?
}

struct PreviewStatusFlash: Equatable {
  enum Tone: Equatable {
    case neutral
    case success
    case error
  }
  let id = UUID()
  let text: String
  let tone: Tone
  let url: URL?
}

enum PreviewAppearance: String, CaseIterable, Identifiable {
  case system = "System"
  case light = "Light"
  case dark = "Dark"
  var id: String { rawValue }
}

enum PreviewRenderingModeOption: String, CaseIterable, Identifiable {
  case fullColor = "Full Color"
  case accented = "Accented"
  case vibrant = "Vibrant"
  var id: String { rawValue }

  var wireValue: String {
    switch self {
    case .fullColor: return "fullColor"
    case .accented: return "accented"
    case .vibrant: return "vibrant"
    }
  }
}

enum PreviewDirectionOption: String, CaseIterable, Identifiable {
  case ltr = "LTR"
  case rtl = "RTL"
  var id: String { rawValue }

  var wireValue: String {
    switch self {
    case .ltr: return "ltr"
    case .rtl: return "rtl"
    }
  }

  var swiftUILayoutDirection: LayoutDirection {
    switch self {
    case .ltr: return .leftToRight
    case .rtl: return .rightToLeft
    }
  }
}

private enum PreviewRoute: Hashable {
  case stage
  case log
}

// MARK: - Dev Tooling Visual Tokens (matching nitro-ui-dev)

private enum PreviewStyle {
  static let cornerRadius: CGFloat = 16
  static let rowMinHeight: CGFloat = 52
  static let controlSize: CGFloat = 44

  static let canvas = Color(uiColor: .systemGray6)
  static let galleryBackground = Color(uiColor: .systemBackground)
  static let text = Color(uiColor: UIColor { traits in
    UIColor(white: traits.userInterfaceStyle == .dark ? 0.90 : 0.18, alpha: 1)
  })
  static let secondary = Color(uiColor: .secondaryLabel)
  static let tertiary = Color(uiColor: .tertiaryLabel)
  static let separator = Color(uiColor: .separator)
  static let fill = Color(uiColor: .tertiarySystemFill)
  static let groupBackground = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark ? UIColor(white: 0.16, alpha: 1) : .white
  })
  static let lockMat = Color(uiColor: UIColor { traits in
    traits.userInterfaceStyle == .dark ? UIColor(white: 0.17, alpha: 1) : UIColor(red: 0.90, green: 0.90, blue: 0.92, alpha: 1)
  })
  static let statusGreen = Color(uiColor: .systemGreen)
  static let statusError = Color(uiColor: .systemPink)
}

// MARK: - Family Metrics

private extension WidgetFamily {
  var previewSize: CGSize {
    switch self {
    case .small: return CGSize(width: 158, height: 158)
    case .medium: return CGSize(width: 338, height: 158)
    case .large: return CGSize(width: 338, height: 354)
    case .extralarge: return CGSize(width: 715, height: 354)
    case .accessorycircular: return CGSize(width: 72, height: 72)
    case .accessoryrectangular: return CGSize(width: 160, height: 72)
    case .accessoryinline: return CGSize(width: 234, height: 26)
    }
  }

  var previewCornerRadius: CGFloat {
    switch self {
    case .small, .medium, .large, .extralarge: return 22
    case .accessorycircular: return 36
    case .accessoryrectangular: return 12
    case .accessoryinline: return 13
    }
  }

  var previewDefaultPadding: CGFloat {
    switch self {
    case .small, .medium, .large, .extralarge: return 16
    case .accessorycircular, .accessoryrectangular: return 4
    case .accessoryinline: return 0
    }
  }

  var isLockScreenFamily: Bool {
    switch self {
    case .accessorycircular, .accessoryrectangular, .accessoryinline: return true
    default: return false
    }
  }

  var displayLabel: String {
    switch self {
    case .small: return "Small"
    case .medium: return "Medium"
    case .large: return "Large"
    case .extralarge: return "Extra Large"
    case .accessorycircular: return "Circular"
    case .accessoryrectangular: return "Rectangular"
    case .accessoryinline: return "Inline"
    }
  }
}

// MARK: - Preview Store

@MainActor
final class WidgetPreviewStore: ObservableObject {
  typealias RenderHandler = (
    _ kind: String,
    _ family: WidgetFamily,
    _ mode: WidgetPreviewMode,
    _ colorScheme: WidgetColorScheme,
    _ entryIndex: Int,
    _ configurationJson: String,
    _ environmentJson: String
  ) async throws -> IOSWidgetPreviewRenderResult
  typealias ActionHandler = (_ kind: String, _ encodedAction: String, _ value: Bool?) async throws -> String

  @Published var widgets: [PreviewWidgetDescriptor] = []
  @Published var selectedKind: String = ""
  @Published var selectedFamilyIndex: Int = 0
  @Published var mode: WidgetPreviewMode = .timeline
  @Published var appearance: PreviewAppearance = .system
  @Published var renderingMode: PreviewRenderingModeOption = .fullColor
  @Published var showsContainerBackground: Bool = true
  @Published var direction: PreviewDirectionOption = .ltr
  @Published var entryIndex: Int = 0
  @Published var configurations: [String: [String: String]] = [:]
  @Published var rendered: [String: IOSWidgetPreviewRenderResult] = [:]
  @Published var loadingKeys: Set<String> = []
  @Published var events: [PreviewInteractionEvent] = []
  @Published var statusFlash: PreviewStatusFlash?
  @Published var hotReloadBadgeVisible: Bool = false

  var systemColorScheme: ColorScheme = .light
  var isOnGallery: Bool = true
  private var renderHandler: RenderHandler?
  private var actionHandler: ActionHandler?
  private var openURLHandler: ((URL) -> Void)?
  private var dismissHandler: (() -> Void)?
  private var renderTokens: [String: Int] = [:]
  private var statusTask: Task<Void, Never>?
  private var hotReloadTask: Task<Void, Never>?

  var selectedWidget: PreviewWidgetDescriptor? {
    if let match = widgets.first(where: { $0.kind == selectedKind }) {
      return match
    }
    return widgets.first
  }

  var effectiveColorScheme: ColorScheme {
    switch appearance {
    case .system: return systemColorScheme
    case .light: return .light
    case .dark: return .dark
    }
  }

  var widgetColorScheme: WidgetColorScheme {
    effectiveColorScheme == .dark ? .dark : .light
  }

  func configure(
    widgets: [PreviewWidgetDescriptor],
    render: @escaping RenderHandler,
    performAction: @escaping ActionHandler,
    openURL: @escaping (URL) -> Void,
    onDismiss: @escaping () -> Void
  ) {
    self.renderHandler = render
    self.actionHandler = performAction
    self.openURLHandler = openURL
    self.dismissHandler = onDismiss
    applyWidgets(widgets, isHotReload: false)
  }

  func applyWidgets(_ nextWidgets: [PreviewWidgetDescriptor], isHotReload: Bool) {
    widgets = nextWidgets
    if nextWidgets.contains(where: { $0.kind == selectedKind }) == false {
      selectedKind = nextWidgets.first?.kind ?? ""
      selectedFamilyIndex = 0
      entryIndex = 0
    } else if let current = selectedWidget, selectedFamilyIndex >= current.widgetFamilies.count {
      selectedFamilyIndex = 0
    }
    rendered.removeAll()
    if isHotReload {
      flashHotReload()
    }
    if nextWidgets.count == 1 || !isOnGallery {
      refreshSelectedWidget()
    } else {
      refreshGalleryThumbnails()
    }
  }

  func dismiss() {
    dismissHandler?()
  }

  func selectWidget(kind: String) {
    selectedKind = kind
    selectedFamilyIndex = 0
    entryIndex = 0
    refreshSelectedWidget()
  }

  func toggleLightDark() {
    appearance = effectiveColorScheme == .dark ? .light : .dark
    refreshVisible()
  }

  func togglePlaceholder() {
    mode = mode == .timeline ? .placeholder : .timeline
    refreshSelectedWidget()
  }

  func refreshVisible() {
    if widgets.count > 1 && isOnGallery {
      refreshGalleryThumbnails()
    } else {
      refreshSelectedWidget()
    }
  }

  func cacheKey(kind: String, family: WidgetFamily) -> String {
    "\(kind)::\(family.stringValue)"
  }

  func configuration(for kind: String) -> [String: String] {
    configurations[kind] ?? [:]
  }

  func setParameter(_ name: String, value: String?, for kind: String) {
    var map = configurations[kind] ?? [:]
    if let value {
      map[name] = value
    } else {
      map.removeValue(forKey: name)
    }
    if map.isEmpty {
      configurations.removeValue(forKey: kind)
    } else {
      configurations[kind] = map
    }
    refreshWidget(kind: kind)
  }

  func applyRecommendation(_ recommendation: PreviewWidgetRecommendation, for kind: String) {
    configurations[kind] = recommendation.configuration
    refreshWidget(kind: kind)
    flashStatus(recommendation.description, tone: .neutral, url: nil, seconds: 2.2)
  }

  func resetParameters(for kind: String) {
    configurations.removeValue(forKey: kind)
    refreshWidget(kind: kind)
  }

  func refreshSelectedWidget() {
    guard let widget = selectedWidget else { return }
    refreshWidget(kind: widget.kind)
  }

  func refreshWidget(kind: String) {
    guard let widget = widgets.first(where: { $0.kind == kind }) else { return }
    for family in widget.widgetFamilies {
      load(kind: kind, family: family)
    }
  }

  func refreshGalleryThumbnails() {
    for widget in widgets {
      let family = widget.widgetFamilies.first ?? .small
      load(kind: widget.kind, family: family)
    }
  }

  func loadIfNeeded(kind: String, family: WidgetFamily) {
    let key = cacheKey(kind: kind, family: family)
    if rendered[key] == nil && loadingKeys.contains(key) == false {
      load(kind: kind, family: family)
    }
  }

  func load(kind: String, family: WidgetFamily) {
    guard let renderHandler else { return }
    let key = cacheKey(kind: kind, family: family)
    let nextToken = (renderTokens[key] ?? 0) + 1
    renderTokens[key] = nextToken
    loadingKeys.insert(key)

    let currentMode = mode
    let currentColorScheme = widgetColorScheme
    let currentEntry = entryIndex
    let configJson = encodeConfiguration(configurations[kind] ?? [:])
    let envJson = encodeEnvironment()

    Task { @MainActor [weak self] in
      guard let self else { return }
      do {
        let result = try await renderHandler(kind, family, currentMode, currentColorScheme, currentEntry, configJson, envJson)
        guard self.renderTokens[key] == nextToken else { return }
        self.rendered[key] = result
        self.loadingKeys.remove(key)
      } catch {
        guard self.renderTokens[key] == nextToken else { return }
        self.rendered[key] = IOSWidgetPreviewRenderResult(
          tree: nil,
          redacted: true,
          url: nil,
          date: nil,
          entryCount: 0,
          relevanceScore: nil,
          error: error.localizedDescription
        )
        self.loadingKeys.remove(key)
      }
    }
  }

  func performAction(kind: String, encodedAction: String, value: Bool?) {
    guard let actionHandler else { return }
    UIImpactFeedbackGenerator(style: .light).impactOccurred()

    Task { @MainActor [weak self] in
      guard let self else { return }
      do {
        let responseJson = try await actionHandler(kind, encodedAction, value)
        self.appendActionLog(kind: kind, encodedAction: encodedAction, value: value, responseJson: responseJson)
        self.refreshWidget(kind: kind)
      } catch {
        self.appendEvent(
          widgetKind: kind,
          kind: .error,
          title: "Action failed",
          detail: error.localizedDescription,
          url: nil
        )
        self.flashStatus(error.localizedDescription, tone: .error, url: nil, seconds: 3.5)
      }
    }
  }

  func recordLink(_ url: URL, kind: String) {
    UISelectionFeedbackGenerator().selectionChanged()
    appendEvent(widgetKind: kind, kind: .link, title: "Link tapped", detail: url.absoluteString, url: url)
    flashStatus(url.absoluteString, tone: .neutral, url: url, seconds: 5.0)
  }

  func openExternalURL(_ url: URL) {
    openURLHandler?(url)
  }

  func clearEvents() {
    events.removeAll()
    statusFlash = nil
  }

  private func flashHotReload() {
    hotReloadTask?.cancel()
    hotReloadBadgeVisible = true
    flashStatus("Hot Reloaded", tone: .success, url: nil, seconds: 2.0)
    hotReloadTask = Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: 2_000_000_000)
      guard Task.isCancelled == false else { return }
      self?.hotReloadBadgeVisible = false
    }
  }

  private func flashStatus(_ text: String, tone: PreviewStatusFlash.Tone, url: URL?, seconds: Double) {
    statusTask?.cancel()
    let flash = PreviewStatusFlash(text: text, tone: tone, url: url)
    withAnimation(.easeInOut(duration: 0.18)) {
      statusFlash = flash
    }
    statusTask = Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
      guard Task.isCancelled == false else { return }
      if self?.statusFlash?.id == flash.id {
        withAnimation(.easeInOut(duration: 0.2)) {
          self?.statusFlash = nil
        }
      }
    }
  }

  private func appendActionLog(kind: String, encodedAction: String, value: Bool?, responseJson: String) {
    var name = encodedAction
    var detailParts: [String] = []
    var isError = false
    if let data = responseJson.data(using: .utf8),
       let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
      if let parsedName = json["name"] as? String {
        name = parsedName
      }
      if let ok = json["ok"] as? Bool, ok == false {
        isError = true
      }
      if let error = json["error"] as? String {
        detailParts.append(error)
      }
      if let val = value {
        detailParts.append("value=\(val)")
      }
      if let payload = json["payload"], !(payload is NSNull),
         JSONSerialization.isValidJSONObject(payload),
         let payloadData = try? JSONSerialization.data(withJSONObject: payload),
         let payloadString = String(data: payloadData, encoding: .utf8) {
        detailParts.append(payloadString)
      } else if let payload = json["payload"], !(payload is NSNull) {
        detailParts.append("\(payload)")
      }
    } else if let val = value {
      detailParts.append("value=\(val)")
    }
    let detail = detailParts.isEmpty ? nil : detailParts.joined(separator: " · ")
    let eventKind: PreviewInteractionEvent.Kind = isError ? .error : (value == nil ? .button : .toggle)
    appendEvent(widgetKind: kind, kind: eventKind, title: name, detail: detail, url: nil)
    let summary = detail != nil ? "\(name) · \(detail!)" : name
    flashStatus(summary, tone: isError ? .error : .neutral, url: nil, seconds: 2.8)
  }

  private func appendEvent(
    widgetKind: String,
    kind: PreviewInteractionEvent.Kind,
    title: String,
    detail: String?,
    url: URL?
  ) {
    let formatter = DateFormatter()
    formatter.dateFormat = "HH:mm:ss"
    let entry = PreviewInteractionEvent(
      timestamp: formatter.string(from: Date()),
      widgetKind: widgetKind,
      kind: kind,
      title: title,
      detail: detail,
      url: url
    )
    events.insert(entry, at: 0)
    if events.count > 25 {
      events.removeLast(events.count - 25)
    }
  }

  private func encodeConfiguration(_ map: [String: String]) -> String {
    guard map.isEmpty == false,
          let data = try? JSONSerialization.data(withJSONObject: map),
          let string = String(data: data, encoding: .utf8) else {
      return "{}"
    }
    return string
  }

  private func encodeEnvironment() -> String {
    let locale = Locale.current
    let format = DateFormatter.dateFormat(fromTemplate: "j", options: 0, locale: locale) ?? ""
    let payload: [String: Any] = [
      "renderingMode": renderingMode.wireValue,
      "showsContainerBackground": showsContainerBackground,
      "layoutDirection": direction.wireValue,
      "locale": locale.identifier(.bcp47),
      "timeZone": TimeZone.current.identifier,
      "uses24HourClock": !format.contains("a"),
    ]
    guard let data = try? JSONSerialization.data(withJSONObject: payload),
          let string = String(data: data, encoding: .utf8) else {
      return "{}"
    }
    return string
  }
}

// MARK: - Window Presenter (App-Extension Safe)

@MainActor
final class WidgetPreviewPresenter: NSObject, UISheetPresentationControllerDelegate {
  static let shared = WidgetPreviewPresenter()

  private var window: UIWindow?
  private weak var previousKeyWindow: UIWindow?
  private var activeScene: UIWindowScene?
  private var store: WidgetPreviewStore?
  private var onCloseCallback: (() -> Void)?

  var isOpen: Bool { window != nil }

  func open(
    widgetsJson: String,
    render: @escaping WidgetPreviewStore.RenderHandler,
    performAction: @escaping WidgetPreviewStore.ActionHandler,
    onClose: @escaping () -> Void
  ) {
    let decoded = decodeWidgets(widgetsJson)
    if let existingStore = store, window != nil {
      onCloseCallback = onClose
      existingStore.configure(
        widgets: decoded,
        render: render,
        performAction: performAction,
        openURL: { [weak self] url in self?.openURL(url) },
        onDismiss: { [weak self] in self?.close() }
      )
      return
    }

    guard let scene = foregroundWindowScene() else { return }
    let previewStore = WidgetPreviewStore()
    previewStore.systemColorScheme = scene.traitCollection.userInterfaceStyle == .dark ? .dark : .light
    previewStore.isOnGallery = decoded.count > 1
    previewStore.configure(
      widgets: decoded,
      render: render,
      performAction: performAction,
      openURL: { [weak self] url in self?.openURL(url) },
      onDismiss: { [weak self] in self?.close() }
    )

    let host = UIHostingController(rootView: WidgetPreviewSheetView(store: previewStore))
    host.modalPresentationStyle = .pageSheet
    if let sheet = host.sheetPresentationController {
      sheet.detents = [.large()]
      sheet.prefersGrabberVisible = true
    }
    host.presentationController?.delegate = self

    previousKeyWindow = scene.windows.first(where: { $0.isKeyWindow })
    activeScene = scene
    let overlayWindow = UIWindow(windowScene: scene)
    overlayWindow.windowLevel = .alert + 1
    overlayWindow.backgroundColor = .clear
    let root = UIViewController()
    root.view.backgroundColor = .clear
    overlayWindow.rootViewController = root

    self.window = overlayWindow
    self.store = previewStore
    self.onCloseCallback = onClose

    overlayWindow.makeKeyAndVisible()
    root.present(host, animated: true)
  }

  func update(widgetsJson: String) {
    guard let store, window != nil else { return }
    store.applyWidgets(decodeWidgets(widgetsJson), isHotReload: true)
  }

  func close() {
    guard let window else { return }
    let callback = onCloseCallback
    onCloseCallback = nil
    window.rootViewController?.dismiss(animated: false)
    window.isHidden = true
    self.window = nil
    self.store = nil
    self.activeScene = nil
    if let previousKeyWindow, previousKeyWindow.isHidden == false {
      previousKeyWindow.makeKey()
    } else if let fallback = foregroundWindowScene()?.windows.first(where: { $0.windowLevel == .normal && $0.isHidden == false }) {
      fallback.makeKey()
    }
    previousKeyWindow = nil
    callback?()
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    close()
  }

  private func openURL(_ url: URL) {
    activeScene?.open(url, options: nil, completionHandler: nil)
  }

  private func decodeWidgets(_ json: String) -> [PreviewWidgetDescriptor] {
    guard let data = json.data(using: .utf8) else { return [] }
    return (try? JSONDecoder().decode([PreviewWidgetDescriptor].self, from: data)) ?? []
  }

  /// Resolves the active foreground `UIWindowScene` without referencing `UIApplication.shared` directly,
  /// so this target stays safe to link into WidgetKit extensions.
  private func foregroundWindowScene() -> UIWindowScene? {
    let selector = NSSelectorFromString("sharedApplication")
    guard UIApplication.responds(to: selector),
          let unmanaged = UIApplication.perform(selector),
          let app = unmanaged.takeUnretainedValue() as? UIApplication else {
      return nil
    }
    let scenes = app.connectedScenes.compactMap { $0 as? UIWindowScene }
    return scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first
  }
}

// MARK: - Glass & Native Chrome Primitives (matching ErrorViewController)

private struct DevGlassBackground: UIViewRepresentable {
  let cornerRadius: CGFloat

  func makeUIView(context: Context) -> UIVisualEffectView {
    let view = UIVisualEffectView()
    if #available(iOS 26, *) {
      view.effect = UIGlassEffect(style: .regular)
    } else {
      view.effect = UIBlurEffect(style: .systemThinMaterial)
    }
    view.layer.cornerRadius = cornerRadius
    view.layer.cornerCurve = .continuous
    view.clipsToBounds = true
    view.isUserInteractionEnabled = false
    return view
  }

  func updateUIView(_ uiView: UIVisualEffectView, context: Context) {
    if uiView.layer.cornerRadius != cornerRadius {
      uiView.layer.cornerRadius = cornerRadius
    }
  }
}

private struct GlassCircleButton: UIViewRepresentable {
  let systemImage: String
  let label: String
  var active: Bool = false
  var disabled: Bool = false
  let action: () -> Void

  @MainActor
  final class Coordinator {
    var action: () -> Void
    init(action: @escaping () -> Void) { self.action = action }
    @objc func tapped() { action() }
  }

  func makeCoordinator() -> Coordinator {
    Coordinator(action: action)
  }

  func makeUIView(context: Context) -> UIButton {
    let button = UIButton(type: .system)
    button.addTarget(context.coordinator, action: #selector(Coordinator.tapped), for: .touchUpInside)
    applyConfiguration(to: button)
    return button
  }

  func updateUIView(_ uiView: UIButton, context: Context) {
    context.coordinator.action = action
    applyConfiguration(to: uiView)
  }

  func sizeThatFits(_ proposal: ProposedViewSize, uiView: UIButton, context: Context) -> CGSize? {
    CGSize(width: PreviewStyle.controlSize, height: PreviewStyle.controlSize)
  }

  private func applyConfiguration(to button: UIButton) {
    var config: UIButton.Configuration
    if #available(iOS 26, *) {
      config = .glass()
    } else {
      config = .gray()
    }
    config.cornerStyle = .capsule
    config.image = UIImage(systemName: systemImage)
    config.preferredSymbolConfigurationForImage = .init(pointSize: 15, weight: .semibold)
    config.baseForegroundColor = active
      ? UIColor { UIColor(white: $0.userInterfaceStyle == .dark ? 0.90 : 0.18, alpha: 1) }
      : .secondaryLabel
    button.configuration = config
    button.isEnabled = !disabled
    button.accessibilityLabel = label
  }
}

// MARK: - Root Sheet (Gallery -> Quiet Stage -> Parameters)

struct WidgetPreviewSheetView: View {
  @ObservedObject var store: WidgetPreviewStore
  @Environment(\.colorScheme) private var envColorScheme
  @State private var path: [PreviewRoute] = []

  var body: some View {
    NavigationStack(path: $path) {
      rootView
        .navigationDestination(for: PreviewRoute.self) { route in
          switch route {
          case .stage:
            QuietStageView(store: store, path: $path, isRoot: false)
          case .log:
            InteractionLogView(store: store)
          }
        }
    }
    .tint(PreviewStyle.secondary)
    .onAppear {
      store.systemColorScheme = envColorScheme
      store.isOnGallery = store.widgets.count > 1 && path.isEmpty
    }
    .onChange(of: path) { nextPath in
      store.isOnGallery = store.widgets.count > 1 && nextPath.isEmpty
      if store.isOnGallery {
        store.refreshGalleryThumbnails()
      }
    }
    .onChange(of: envColorScheme) { next in
      store.systemColorScheme = next
      if store.appearance == .system {
        store.refreshVisible()
      }
    }
  }

  @ViewBuilder
  private var rootView: some View {
    if store.widgets.isEmpty {
      emptyState
    } else if store.widgets.count == 1 {
      QuietStageView(store: store, path: $path, isRoot: true)
    } else {
      WidgetGalleryView(store: store, path: $path)
    }
  }

  private var emptyState: some View {
    VStack(spacing: 12) {
      HStack {
        Spacer()
        GlassCircleButton(systemImage: "xmark", label: "Close widget preview") {
          store.dismiss()
        }
      }
      .padding(.horizontal, 20)
      .padding(.top, 20)
      Spacer()
      Image(systemName: "square.grid.2x2")
        .font(.system(size: 36, weight: .light))
        .foregroundStyle(PreviewStyle.secondary)
      Text("No Widgets Found")
        .font(.system(size: 17, weight: .semibold))
        .foregroundStyle(PreviewStyle.text)
      Text("Add a *.widget.tsx file to your widgets/ folder and save to preview it here.")
        .font(.system(size: 14))
        .foregroundStyle(PreviewStyle.secondary)
        .multilineTextAlignment(.center)
        .padding(.horizontal, 36)
      Spacer()
    }
    .background(PreviewStyle.galleryBackground.ignoresSafeArea())
    .toolbar(.hidden, for: .navigationBar)
  }
}

// MARK: - Screen 1: 04 Gallery

private struct WidgetGalleryView: View {
  @ObservedObject var store: WidgetPreviewStore
  @Binding var path: [PreviewRoute]

  private let columns = [
    GridItem(.flexible(), spacing: 16),
    GridItem(.flexible(), spacing: 16),
  ]

  var body: some View {
    VStack(spacing: 0) {
      HStack(alignment: .center, spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text("Widgets")
            .font(.system(size: 20, weight: .semibold))
            .foregroundStyle(PreviewStyle.text)
          if store.hotReloadBadgeVisible {
            Text("Hot Reloaded")
              .font(.system(size: 14))
              .foregroundStyle(PreviewStyle.statusGreen)
          } else {
            Text("\(store.widgets.count) widgets · \(store.effectiveColorScheme == .dark ? "dark" : "light")")
              .font(.system(size: 14))
              .foregroundStyle(PreviewStyle.secondary)
          }
        }
        Spacer()
        GlassCircleButton(
          systemImage: "circle.lefthalf.filled",
          label: "Toggle light and dark appearance",
          active: store.appearance != .system
        ) {
          store.toggleLightDark()
        }
        GlassCircleButton(systemImage: "xmark", label: "Close widget preview") {
          store.dismiss()
        }
      }
      .padding(.horizontal, 20)
      .padding(.top, 22)
      .padding(.bottom, 16)

      ScrollView {
        LazyVGrid(columns: columns, spacing: 20) {
          ForEach(store.widgets) { widget in
            let firstFamily = widget.widgetFamilies.first ?? .small
            let key = store.cacheKey(kind: widget.kind, family: firstFamily)
            let result = store.rendered[key]

            Button {
              store.selectWidget(kind: widget.kind)
              path.append(.stage)
            } label: {
              VStack(alignment: .leading, spacing: 8) {
                GeometryReader { proxy in
                  let side = proxy.size.width
                  ZStack {
                    if firstFamily.isLockScreenFamily {
                      RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .fill(PreviewStyle.lockMat)
                    }
                    WidgetCardView(
                      widget: widget,
                      family: firstFamily,
                      result: result,
                      colorScheme: store.effectiveColorScheme,
                      renderingMode: store.renderingMode,
                      showsContainerBackground: store.showsContainerBackground,
                      layoutDirection: store.direction.swiftUILayoutDirection,
                      availableWidth: side,
                      availableHeight: side,
                      interactive: false,
                      showShadow: false,
                      fillAvailable: !firstFamily.isLockScreenFamily,
                      onButton: { _ in },
                      onToggle: { _, _ in },
                      onLink: { _ in }
                    )
                  }
                  .frame(width: side, height: side)
                }
                .aspectRatio(1, contentMode: .fit)

                Text(widget.displayName)
                  .font(.system(size: 14, weight: .regular))
                  .foregroundStyle(PreviewStyle.text)
                  .lineLimit(1)
              }
            }
            .buttonStyle(.plain)
            .onAppear {
              store.loadIfNeeded(kind: widget.kind, family: firstFamily)
            }
          }
        }
        .padding(.horizontal, 20)
        .padding(.bottom, 28)
      }
    }
    .background(PreviewStyle.galleryBackground.ignoresSafeArea())
    .toolbar(.hidden, for: .navigationBar)
  }
}

// MARK: - Screen 2: 01 Quiet Stage

private struct QuietStageView: View {
  @ObservedObject var store: WidgetPreviewStore
  @Binding var path: [PreviewRoute]
  let isRoot: Bool
  @State private var showParameters: Bool = false

  private let layoutSpring = Animation.spring(response: 0.42, dampingFraction: 0.86)

  var body: some View {
    Group {
      if let widget = store.selectedWidget {
        stageBody(for: widget)
      } else {
        PreviewStyle.canvas.ignoresSafeArea()
      }
    }
    .background(PreviewStyle.canvas.ignoresSafeArea())
    .navigationBarTitleDisplayMode(.inline)
    .toolbar(.visible, for: .navigationBar)
    .onChange(of: store.selectedKind) { _ in
      if showParameters, store.selectedWidget?.parameters.isEmpty ?? true {
        withAnimation(layoutSpring) {
          showParameters = false
        }
      }
    }
    .toolbar {
      if isRoot {
        ToolbarItem(placement: .topBarLeading) {
          Button {
            store.dismiss()
          } label: {
            Image(systemName: "xmark")
              .font(.system(size: 15, weight: .medium))
          }
          .accessibilityLabel("Close widget preview")
        }
      }

      ToolbarItem(placement: .principal) {
        if let widget = store.selectedWidget {
          if store.widgets.count > 1 {
            Menu {
              ForEach(store.widgets) { candidate in
                Button {
                  store.selectWidget(kind: candidate.kind)
                } label: {
                  if candidate.kind == widget.kind {
                    Label(candidate.displayName, systemImage: "checkmark")
                  } else {
                    Text(candidate.displayName)
                  }
                }
              }
            } label: {
              HStack(spacing: 5) {
                Text(widget.displayName)
                  .font(.system(size: 17, weight: .semibold))
                  .foregroundStyle(PreviewStyle.text)
                  .lineLimit(1)
                Image(systemName: "chevron.down")
                  .font(.system(size: 11, weight: .semibold))
                  .foregroundStyle(PreviewStyle.secondary)
              }
            }
          } else {
            Text(widget.displayName)
              .font(.system(size: 17, weight: .semibold))
              .foregroundStyle(PreviewStyle.text)
              .lineLimit(1)
          }
        }
      }

      ToolbarItem(placement: .topBarTrailing) {
        if let widget = store.selectedWidget {
          if showParameters {
            Button {
              withAnimation(layoutSpring) {
                showParameters = false
              }
            } label: {
              Image(systemName: "checkmark")
                .font(.system(size: 15, weight: .semibold))
            }
            .accessibilityLabel("Done editing parameters")
          } else {
            inspectorMenu(for: widget)
          }
        }
      }
    }
  }

  private func stageBody(for widget: PreviewWidgetDescriptor) -> some View {
    let families = widget.widgetFamilies
    let safeIndex = min(max(store.selectedFamilyIndex, 0), max(families.count - 1, 0))
    let activeFamily = families[safeIndex]
    let activeResult = store.rendered[store.cacheKey(kind: widget.kind, family: activeFamily)]

    return GeometryReader { outer in
      let toolbarFootprint: CGFloat = 88
      let fullStageHeight = max(outer.size.height - toolbarFootprint, 200)
      let compactStageHeight: CGFloat = activeFamily.previewSize.height > 184 ? 196 : 178
      let stageHeight = showParameters ? compactStageHeight : fullStageHeight
      let cardMaxHeight = showParameters ? 176 : max(fullStageHeight - 32, 120)

      VStack(spacing: 0) {
        TabView(selection: $store.selectedFamilyIndex) {
          ForEach(Array(families.enumerated()), id: \.offset) { index, family in
            let result = store.rendered[store.cacheKey(kind: widget.kind, family: family)]
            ZStack {
              WidgetCardView(
                widget: widget,
                family: family,
                result: result,
                colorScheme: store.effectiveColorScheme,
                renderingMode: store.renderingMode,
                showsContainerBackground: store.showsContainerBackground,
                layoutDirection: store.direction.swiftUILayoutDirection,
                availableWidth: max(outer.size.width - 40, 120),
                availableHeight: cardMaxHeight,
                interactive: true,
                showShadow: true,
                onButton: { encodedAction in
                  store.performAction(kind: widget.kind, encodedAction: encodedAction, value: nil)
                },
                onToggle: { encodedAction, nextValue in
                  store.performAction(kind: widget.kind, encodedAction: encodedAction, value: nextValue)
                },
                onLink: { url in
                  store.recordLink(url, kind: widget.kind)
                }
              )
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .tag(index)
          }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .frame(height: stageHeight)

        statusFootnote(
          index: safeIndex,
          count: families.count,
          result: activeResult
        )
        .frame(minHeight: 20)
        .padding(.horizontal, 20)
        .padding(.bottom, showParameters ? 8 : 12)

        if showParameters {
          parametersDrawer(for: widget)
            .frame(maxHeight: .infinity)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        } else {
          bottomToolbar(safeIndex: safeIndex, count: families.count)
            .padding(.horizontal, 16)
            .padding(.bottom, 12)
            .transition(.move(edge: .bottom).combined(with: .opacity))
        }
      }
      .frame(width: outer.size.width, height: outer.size.height, alignment: .top)
      .animation(layoutSpring, value: showParameters)
      .animation(layoutSpring, value: safeIndex)
    }
  }

  @ViewBuilder
  private func statusFootnote(
    index: Int,
    count: Int,
    result: IOSWidgetPreviewRenderResult?
  ) -> some View {
    if let error = result?.error, error.isEmpty == false {
      Text(error)
        .font(.footnote)
        .foregroundStyle(PreviewStyle.statusError)
        .multilineTextAlignment(.center)
        .lineLimit(2)
    } else if let flash = store.statusFlash {
      HStack(spacing: 8) {
        Text(flash.text)
          .font(flash.url != nil ? .system(size: 12, design: .monospaced) : .footnote)
          .foregroundStyle(flashColor(for: flash.tone))
          .lineLimit(1)
          .truncationMode(.middle)
        if let url = flash.url {
          Button("Open") {
            store.openExternalURL(url)
          }
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(PreviewStyle.text)
          .padding(.horizontal, 9)
          .padding(.vertical, 3)
          .background(PreviewStyle.fill)
          .clipShape(Capsule())
          .buttonStyle(.plain)
        }
      }
    } else if count > 1 {
      HStack(spacing: 8) {
        ForEach(0..<count, id: \.self) { dotIndex in
          Button {
            withAnimation(.easeInOut(duration: 0.2)) {
              store.selectedFamilyIndex = dotIndex
            }
          } label: {
            Circle()
              .fill(dotIndex == index ? PreviewStyle.text : PreviewStyle.tertiary)
              .frame(width: 7, height: 7)
              .padding(3)
              .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .accessibilityLabel("Size \(dotIndex + 1) of \(count)")
        }
      }
    } else {
      Color.clear.frame(height: 13)
    }
  }

  private func flashColor(for tone: PreviewStatusFlash.Tone) -> Color {
    switch tone {
    case .neutral: return PreviewStyle.secondary
    case .success: return PreviewStyle.statusGreen
    case .error: return PreviewStyle.statusError
    }
  }

  private func bottomToolbar(safeIndex: Int, count: Int) -> some View {
    HStack {
      if count > 1 {
        GlassCircleButton(
          systemImage: "chevron.left",
          label: "Previous size",
          disabled: safeIndex <= 0
        ) {
          withAnimation(.easeInOut(duration: 0.2)) {
            store.selectedFamilyIndex = max(safeIndex - 1, 0)
          }
        }
      } else {
        Color.clear.frame(width: PreviewStyle.controlSize, height: PreviewStyle.controlSize)
      }

      Spacer()

      HStack(spacing: 4) {
        toolbarIconButton(
          systemImage: "circle.lefthalf.filled",
          label: "Toggle appearance",
          active: store.appearance != .system
        ) {
          store.toggleLightDark()
        }
        toolbarIconButton(
          systemImage: "rectangle.dashed",
          label: "Toggle placeholder",
          active: store.mode == .placeholder
        ) {
          store.togglePlaceholder()
        }
        toolbarIconButton(
          systemImage: "arrow.clockwise",
          label: "Reload widget",
          active: false
        ) {
          store.refreshSelectedWidget()
        }
      }
      .padding(.horizontal, 10)
      .frame(height: PreviewStyle.controlSize)
      .background(DevGlassBackground(cornerRadius: PreviewStyle.controlSize / 2))
      .clipShape(Capsule())

      Spacer()

      if count > 1 {
        GlassCircleButton(
          systemImage: "chevron.right",
          label: "Next size",
          disabled: safeIndex >= count - 1
        ) {
          withAnimation(.easeInOut(duration: 0.2)) {
            store.selectedFamilyIndex = min(safeIndex + 1, count - 1)
          }
        }
      } else {
        Color.clear.frame(width: PreviewStyle.controlSize, height: PreviewStyle.controlSize)
      }
    }
  }

  private func toolbarIconButton(
    systemImage: String,
    label: String,
    active: Bool,
    action: @escaping () -> Void
  ) -> some View {
    Button(action: action) {
      Image(systemName: systemImage)
        .font(.system(size: 16, weight: active ? .semibold : .medium))
        .foregroundStyle(active ? PreviewStyle.text : PreviewStyle.secondary)
        .frame(width: 40, height: 36)
        .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityLabel(label)
  }

  private func inspectorMenu(for widget: PreviewWidgetDescriptor) -> some View {
    let families = widget.widgetFamilies
    let safeIndex = min(max(store.selectedFamilyIndex, 0), max(families.count - 1, 0))
    let activeFamily = families[safeIndex]
    let activeResult = store.rendered[store.cacheKey(kind: widget.kind, family: activeFamily)]
    let entryCount = Int(activeResult?.entryCount ?? 0)
    let relevanceText = activeResult?.relevanceScore.map { " · Relevance \(Int($0))" } ?? ""
    let sizeInfo = "\(activeFamily.displayLabel) · \(Int(activeFamily.previewSize.width))×\(Int(activeFamily.previewSize.height))pt\(relevanceText)"

    return Menu {
      Section(sizeInfo) {
        if widget.parameters.isEmpty == false {
          Button {
            withAnimation(layoutSpring) {
              showParameters = true
            }
          } label: {
            Label("Edit Parameters", systemImage: "slider.horizontal.3")
          }
        }

        if widget.recommendations.isEmpty == false {
          Menu {
            ForEach(widget.recommendations) { rec in
              Button {
                store.applyRecommendation(rec, for: widget.kind)
              } label: {
                Text(rec.description)
              }
            }
            if store.configuration(for: widget.kind).isEmpty == false {
              Divider()
              Button("Reset to Defaults") {
                store.resetParameters(for: widget.kind)
              }
            }
          } label: {
            Label("Presets", systemImage: "sparkles")
          }
        }
      }

      Menu {
        ForEach(PreviewAppearance.allCases) { option in
          Button {
            store.appearance = option
            store.refreshSelectedWidget()
          } label: {
            if store.appearance == option {
              Label(option.rawValue, systemImage: "checkmark")
            } else {
              Text(option.rawValue)
            }
          }
        }
      } label: {
        Label("Appearance: \(store.appearance.rawValue)", systemImage: "circle.lefthalf.filled")
      }

      Menu {
        ForEach(PreviewRenderingModeOption.allCases) { option in
          Button {
            store.renderingMode = option
            store.refreshSelectedWidget()
          } label: {
            if store.renderingMode == option {
              Label(option.rawValue, systemImage: "checkmark")
            } else {
              Text(option.rawValue)
            }
          }
        }
      } label: {
        Label("Rendering: \(store.renderingMode.rawValue)", systemImage: "paintpalette")
      }

      Button {
        store.showsContainerBackground.toggle()
        store.refreshSelectedWidget()
      } label: {
        Label(
          "Container Background",
          systemImage: store.showsContainerBackground ? "checkmark" : "square.dashed"
        )
      }

      Button {
        store.direction = store.direction == .ltr ? .rtl : .ltr
        store.refreshSelectedWidget()
      } label: {
        Label(
          "Right to Left",
          systemImage: store.direction == .rtl ? "checkmark" : "text.alignright"
        )
      }

      if store.mode == .timeline && entryCount > 1 {
        Menu {
          ForEach(0..<entryCount, id: \.self) { idx in
            Button {
              store.entryIndex = idx
              store.refreshSelectedWidget()
            } label: {
              if store.entryIndex == idx {
                Label("Entry \(idx + 1) of \(entryCount)", systemImage: "checkmark")
              } else {
                Text("Entry \(idx + 1) of \(entryCount)")
              }
            }
          }
        } label: {
          Label(
            "Timeline Entry (\(min(store.entryIndex + 1, entryCount))/\(entryCount))",
            systemImage: "clock"
          )
        }
      }

      Divider()

      Button {
        path.append(.log)
      } label: {
        Label(
          store.events.isEmpty ? "Interaction Log" : "Interaction Log (\(store.events.count))",
          systemImage: "list.bullet"
        )
      }

      if !isRoot {
        Button(role: .destructive) {
          store.dismiss()
        } label: {
          Label("Close Preview", systemImage: "xmark")
        }
      }
    } label: {
      Image(systemName: "slider.horizontal.3")
        .font(.system(size: 15, weight: .medium))
    }
    .accessibilityLabel("Widget options")
  }
  private func parametersDrawer(for widget: PreviewWidgetDescriptor) -> some View {
    let config = store.configuration(for: widget.kind)
    let hasOverrides = config.isEmpty == false

    return VStack(spacing: 0) {
      Divider().opacity(0.4)

      ScrollView {
        VStack(spacing: 22) {
          if widget.recommendations.isEmpty == false {
            VStack(alignment: .leading, spacing: 8) {
              Text("PRESETS")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(PreviewStyle.secondary)
                .padding(.horizontal, 16)

              VStack(spacing: 0) {
                ForEach(Array(widget.recommendations.enumerated()), id: \.element.id) { index, rec in
                  if index > 0 {
                    Divider().padding(.leading, 16)
                  }
                  Button {
                    store.applyRecommendation(rec, for: widget.kind)
                  } label: {
                    HStack(spacing: 12) {
                      Image(systemName: "sparkles")
                        .font(.system(size: 15))
                        .foregroundStyle(PreviewStyle.secondary)
                        .frame(width: 20)
                      Text(rec.description)
                        .font(.system(size: 16))
                        .foregroundStyle(PreviewStyle.text)
                      Spacer()
                    }
                    .padding(.horizontal, 16)
                    .frame(minHeight: PreviewStyle.rowMinHeight)
                    .contentShape(Rectangle())
                  }
                  .buttonStyle(.plain)
                }
              }
              .background(PreviewStyle.groupBackground)
              .clipShape(RoundedRectangle(cornerRadius: PreviewStyle.cornerRadius, style: .continuous))
            }
          }

          VStack(alignment: .leading, spacing: 8) {
            HStack {
              Text("PARAMETERS")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(PreviewStyle.secondary)
              Spacer()
              if hasOverrides {
                Button("Reset") {
                  store.resetParameters(for: widget.kind)
                }
                .font(.system(size: 13, weight: .medium))
                .foregroundStyle(PreviewStyle.text)
                .buttonStyle(.plain)
              }
            }
            .padding(.horizontal, 16)

            VStack(spacing: 0) {
              ForEach(Array(widget.parameters.enumerated()), id: \.element.id) { index, parameter in
                if index > 0 {
                  Divider().padding(.leading, 16)
                }
                ParameterRowView(
                  parameter: parameter,
                  value: config[parameter.name] ?? parameter.defaultValue,
                  onChange: { nextValue in
                    store.setParameter(parameter.name, value: nextValue, for: widget.kind)
                  }
                )
              }
            }
            .background(PreviewStyle.groupBackground)
            .clipShape(RoundedRectangle(cornerRadius: PreviewStyle.cornerRadius, style: .continuous))
          }
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 18)
      }
      .scrollDismissesKeyboard(.interactively)
    }
  }
}

// MARK: - Screen 4: Interaction Log

private struct InteractionLogView: View {
  @ObservedObject var store: WidgetPreviewStore

  var body: some View {
    Group {
      if store.events.isEmpty {
        VStack(spacing: 8) {
          Spacer()
          Text("No interactions yet")
            .font(.system(size: 16, weight: .medium))
            .foregroundStyle(PreviewStyle.text)
          Text("Tap buttons, toggles, or links inside a widget to record events here.")
            .font(.system(size: 14))
            .foregroundStyle(PreviewStyle.secondary)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 36)
          Spacer()
        }
        .frame(maxWidth: .infinity)
      } else {
        ScrollView {
          VStack(spacing: 0) {
            ForEach(Array(store.events.enumerated()), id: \.element.id) { index, event in
              if index > 0 {
                Divider().padding(.leading, 16)
              }
              HStack(alignment: .center, spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                  HStack(spacing: 6) {
                    Text(event.title)
                      .font(.system(size: 16))
                      .foregroundStyle(event.kind == .error ? PreviewStyle.statusError : PreviewStyle.text)
                    Spacer()
                    Text(event.timestamp)
                      .font(.system(size: 12, design: .monospaced))
                      .foregroundStyle(PreviewStyle.tertiary)
                  }
                  if let detail = event.detail {
                    Text(detail)
                      .font(.system(size: 13, design: .monospaced))
                      .foregroundStyle(PreviewStyle.secondary)
                      .lineLimit(2)
                  }
                }
                if let url = event.url {
                  Button("Open") {
                    store.openExternalURL(url)
                  }
                  .font(.system(size: 13, weight: .medium))
                  .foregroundStyle(PreviewStyle.text)
                  .padding(.horizontal, 10)
                  .padding(.vertical, 5)
                  .background(PreviewStyle.fill)
                  .clipShape(Capsule())
                  .buttonStyle(.plain)
                }
              }
              .padding(.horizontal, 16)
              .padding(.vertical, 12)
              .frame(minHeight: PreviewStyle.rowMinHeight)
            }
          }
          .background(PreviewStyle.groupBackground)
          .clipShape(RoundedRectangle(cornerRadius: PreviewStyle.cornerRadius, style: .continuous))
          .padding(.horizontal, 20)
          .padding(.vertical, 20)
        }
      }
    }
    .background(PreviewStyle.canvas.ignoresSafeArea())
    .navigationTitle("Interaction Log")
    .navigationBarTitleDisplayMode(.inline)
    .toolbar {
      ToolbarItem(placement: .topBarTrailing) {
        if store.events.isEmpty == false {
          Button("Clear") {
            store.clearEvents()
          }
          .font(.system(size: 16))
          .foregroundStyle(PreviewStyle.text)
        }
      }
    }
  }
}

// MARK: - Single Widget Card Surface

private struct WidgetCardView: View {
  let widget: PreviewWidgetDescriptor
  let family: WidgetFamily
  let result: IOSWidgetPreviewRenderResult?
  let colorScheme: ColorScheme
  let renderingMode: PreviewRenderingModeOption
  let showsContainerBackground: Bool
  let layoutDirection: LayoutDirection
  let availableWidth: CGFloat
  let availableHeight: CGFloat
  let interactive: Bool
  let showShadow: Bool
  var fillAvailable: Bool = false
  let onButton: (String) -> Void
  let onToggle: (String, Bool) -> Void
  let onLink: (URL) -> Void

  var body: some View {
    let nativeSize = family.previewSize
    let fitScale = min(availableWidth / nativeSize.width, availableHeight / nativeSize.height)
    let scale = fillAvailable ? fitScale : min(1.0, fitScale)
    let padding: CGFloat = widget.contentMarginsDisabled ? 0 : family.previewDefaultPadding
    let backgroundRemoved = !showsContainerBackground && (widget.containerBackgroundRemovable ?? true)

    let card = ZStack {
      if backgroundRemoved {
        Color.white.opacity(0.08)
      } else {
        widgetBackdrop
      }
      if let tree = result?.tree {
        SwiftUITreeView(tree: tree)
          .padding(padding)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .redacted(reason: result?.redacted == true ? .placeholder : [])
          .saturation(renderingMode == .fullColor ? 1.0 : 0.15)
          .colorMultiply(renderingMode == .accented ? Color.accentColor.opacity(0.92) : .white)
      } else {
        ProgressView()
          .frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .frame(width: nativeSize.width, height: nativeSize.height)
    .clipShape(RoundedRectangle(cornerRadius: family.previewCornerRadius, style: .continuous))
    .overlay(
      RoundedRectangle(cornerRadius: family.previewCornerRadius, style: .continuous)
        .stroke(
          backgroundRemoved
            ? Color.white.opacity(0.2)
            : Color.primary.opacity(colorScheme == .dark ? 0.08 : 0.06),
          lineWidth: 0.5
        )
    )
    .shadow(
      color: showShadow ? Color.black.opacity(family.isLockScreenFamily || backgroundRemoved ? 0.10 : 0.09) : .clear,
      radius: showShadow ? (family.isLockScreenFamily ? 6 : 16) : 0,
      x: 0,
      y: showShadow ? (family.isLockScreenFamily ? 2 : 7) : 0
    )
    .tint(nil)
    .environment(\.colorScheme, colorScheme)
    .environment(\.layoutDirection, layoutDirection)
    .environment(\.openURL, OpenURLAction { url in
      if interactive {
        onLink(url)
      }
      return .handled
    })
    .environment(\.nitroControlActions, interactive ? controlActions : nil)
    .scaleEffect(scale)
    .frame(width: nativeSize.width * scale, height: nativeSize.height * scale)

    if family.isLockScreenFamily || backgroundRemoved {
      card
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(Color.black.opacity(0.72))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    } else {
      card
    }
  }

  private var controlActions: SwiftUIControlActions {
    SwiftUIControlActions(
      button: { encodedAction, label in
        AnyView(
          Button {
            onButton(encodedAction)
          } label: {
            label
          }
          .buttonStyle(.plain)
        )
      },
      toggle: { encodedAction, isOn, label in
        AnyView(
          Toggle(
            isOn: Binding(
              get: { isOn },
              set: { next in onToggle(encodedAction, next) }
            )
          ) {
            label
          }
        )
      }
    )
  }

  @ViewBuilder
  private var widgetBackdrop: some View {
    if family.isLockScreenFamily {
      Color.white.opacity(0.12)
    } else if let gradient = widget.backgroundGradient {
      gradientView(gradient)
    } else if let background = widget.background {
      Color(nitroColor: background)
    } else {
      Color(uiColor: .systemBackground)
    }
  }

  @ViewBuilder
  private func gradientView(_ gradient: PreviewWidgetGradient) -> some View {
    let colors = gradient.colors.map { Color(nitroColor: $0) }
    let stops: Gradient = {
      if let locations = gradient.stops, locations.count == colors.count {
        return Gradient(stops: zip(colors, locations).map { Gradient.Stop(color: $0, location: CGFloat($1)) })
      }
      return Gradient(colors: colors)
    }()
    switch gradient.kind {
    case "radial":
      RadialGradient(gradient: stops, center: .center, startRadius: 0, endRadius: 240)
    case "angular":
      AngularGradient(gradient: stops, center: .center)
    default:
      let points: (UnitPoint, UnitPoint) = {
        switch gradient.direction {
        case "horizontal": return (.leading, .trailing)
        case "diagonal": return (.topLeading, .bottomTrailing)
        default: return (.top, .bottom)
        }
      }()
      LinearGradient(gradient: stops, startPoint: points.0, endPoint: points.1)
    }
  }
}

// MARK: - Inset-Grouped Parameter Row

private struct ParameterRowView: View {
  let parameter: PreviewWidgetParameter
  let value: String?
  let onChange: (String?) -> Void

  @State private var expandedArray: Bool = false

  var body: some View {
    switch parameter.type {
    case "boolean":
      HStack {
        Text(parameter.title)
          .font(.system(size: 16))
          .foregroundStyle(PreviewStyle.text)
        Spacer()
        Toggle("", isOn: Binding(
          get: { value == "true" },
          set: { onChange($0 ? "true" : "false") }
        ))
        .labelsHidden()
        .tint(PreviewStyle.statusGreen)
      }
      .padding(.horizontal, 16)
      .frame(minHeight: PreviewStyle.rowMinHeight)

    case "enum", "dynamic", "entity":
      if let options = parameter.options, options.isEmpty == false {
        let currentTitle = options.first(where: { $0.value == value })?.title ?? "Unset"
        HStack {
          Text(parameter.title)
            .font(.system(size: 16))
            .foregroundStyle(PreviewStyle.text)
          Spacer()
          Menu {
            Button {
              onChange(nil)
            } label: {
              if value == nil || value?.isEmpty == true {
                Label("Unset", systemImage: "checkmark")
              } else {
                Text("Unset")
              }
            }
            ForEach(options) { option in
              Button {
                onChange(option.value)
              } label: {
                if option.value == value {
                  Label(option.title, systemImage: "checkmark")
                } else {
                  Text(option.title)
                }
              }
            }
          } label: {
            HStack(spacing: 5) {
              Text(currentTitle)
                .font(.system(size: 16))
                .foregroundStyle(PreviewStyle.secondary)
              Image(systemName: "chevron.up.chevron.down")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(PreviewStyle.tertiary)
            }
          }
        }
        .padding(.horizontal, 16)
        .frame(minHeight: PreviewStyle.rowMinHeight)
      } else {
        textFieldRow
      }

    case "enumArray":
      if let options = parameter.options, options.isEmpty == false {
        let selected = decodeStringArray(value)
        let summary = selected.isEmpty
          ? "None"
          : options.filter { selected.contains($0.value) }.map(\.title).joined(separator: ", ")

        VStack(spacing: 0) {
          Button {
            withAnimation(.easeInOut(duration: 0.18)) {
              expandedArray.toggle()
            }
          } label: {
            HStack(spacing: 8) {
              Text(parameter.title)
                .font(.system(size: 16))
                .foregroundStyle(PreviewStyle.text)
              Spacer()
              Text(summary)
                .font(.system(size: 16))
                .foregroundStyle(PreviewStyle.secondary)
                .lineLimit(1)
              Image(systemName: expandedArray ? "chevron.up" : "chevron.down")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(PreviewStyle.tertiary)
            }
            .padding(.horizontal, 16)
            .frame(minHeight: PreviewStyle.rowMinHeight)
            .contentShape(Rectangle())
          }
          .buttonStyle(.plain)

          if expandedArray {
            ForEach(options) { option in
              let isSelected = selected.contains(option.value)
              Divider().padding(.leading, 32)
              Button {
                var updated = selected
                if isSelected {
                  updated.removeAll { $0 == option.value }
                } else {
                  updated.append(option.value)
                }
                if let data = try? JSONSerialization.data(withJSONObject: updated),
                   let encoded = String(data: data, encoding: .utf8) {
                  onChange(encoded)
                }
              } label: {
                HStack {
                  Text(option.title)
                    .font(.system(size: 15))
                    .foregroundStyle(PreviewStyle.text)
                  Spacer()
                  if isSelected {
                    Image(systemName: "checkmark")
                      .font(.system(size: 14, weight: .semibold))
                      .foregroundStyle(PreviewStyle.text)
                  }
                }
                .padding(.leading, 32)
                .padding(.trailing, 16)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }
        }
      }

    case "number":
      let numericValue = Double(value ?? "") ?? 0
      HStack(spacing: 10) {
        Text(parameter.title)
          .font(.system(size: 16))
          .foregroundStyle(PreviewStyle.text)
        Spacer()
        TextField("0", text: Binding(
          get: { value ?? "" },
          set: { onChange($0.isEmpty ? nil : $0) }
        ))
        .font(.system(size: 16, design: .monospaced))
        .foregroundStyle(PreviewStyle.secondary)
        .keyboardType(.numbersAndPunctuation)
        .multilineTextAlignment(.trailing)
        .frame(width: 64)

        Stepper("", value: Binding(
          get: { numericValue },
          set: { next in
            let formatted = next.truncatingRemainder(dividingBy: 1) == 0 ? String(Int(next)) : String(next)
            onChange(formatted)
          }
        ), step: 1)
        .labelsHidden()
      }
      .padding(.horizontal, 16)
      .frame(minHeight: PreviewStyle.rowMinHeight)

    case "contact", "location", "file":
      HStack {
        Text(parameter.title)
          .font(.system(size: 16))
          .foregroundStyle(PreviewStyle.text)
        Spacer()
        Button(value == nil ? "Set Sample" : "Clear") {
          if value != nil {
            onChange(nil)
          } else {
            onChange(sampleJSON(for: parameter.type))
          }
        }
        .font(.system(size: 15))
        .foregroundStyle(PreviewStyle.secondary)
        .buttonStyle(.plain)
      }
      .padding(.horizontal, 16)
      .frame(minHeight: PreviewStyle.rowMinHeight)

    default:
      textFieldRow
    }
  }

  private var textFieldRow: some View {
    HStack(spacing: 12) {
      Text(parameter.title)
        .font(.system(size: 16))
        .foregroundStyle(PreviewStyle.text)
      Spacer()
      TextField(parameter.defaultValue ?? "Unset", text: Binding(
        get: { value ?? "" },
        set: { onChange($0.isEmpty ? nil : $0) }
      ))
      .font(.system(size: 16))
      .foregroundStyle(PreviewStyle.secondary)
      .multilineTextAlignment(.trailing)
      .frame(maxWidth: 190)
    }
    .padding(.horizontal, 16)
    .frame(minHeight: PreviewStyle.rowMinHeight)
  }

  private func decodeStringArray(_ raw: String?) -> [String] {
    guard let raw, let data = raw.data(using: .utf8),
          let parsed = try? JSONSerialization.jsonObject(with: data) as? [String] else {
      return []
    }
    return parsed
  }

  private func sampleJSON(for type: String) -> String {
    switch type {
    case "contact":
      return "{\"displayName\":\"Jane Appleseed\",\"handle\":\"jane@example.com\"}"
    case "location":
      return "{\"name\":\"Apple Park\",\"locality\":\"Cupertino\",\"country\":\"US\",\"latitude\":37.3346,\"longitude\":-122.009}"
    case "file":
      return "{\"filename\":\"report.pdf\",\"mimeType\":\"application/pdf\"}"
    default:
      return "{}"
    }
  }
}
#endif
