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
    case .accessorycircular: return "Lock Screen Circular"
    case .accessoryrectangular: return "Lock Screen Rectangular"
    case .accessoryinline: return "Lock Screen Inline"
    }
  }
}

// MARK: - Preview Store & Controller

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
  @Published var showGallery: Bool = false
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
  @Published var latestLinkBanner: (url: URL, kind: String)?
  @Published var hotReloadBadgeVisible: Bool = false
  @Published var runningAction: Bool = false

  var systemColorScheme: ColorScheme = .light
  private var renderHandler: RenderHandler?
  private var actionHandler: ActionHandler?
  private var openURLHandler: ((URL) -> Void)?
  private var dismissHandler: (() -> Void)?
  private var renderTokens: [String: Int] = [:]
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
      flashHotReloadBadge()
    }
    refreshSelectedWidget()
    if showGallery {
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
    showGallery = false
    refreshSelectedWidget()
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
    configurations[kind] = map
    refreshWidget(kind: kind)
  }

  func applyRecommendation(_ recommendation: PreviewWidgetRecommendation, for kind: String) {
    configurations[kind] = recommendation.configuration
    refreshWidget(kind: kind)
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
    let feedback = UIImpactFeedbackGenerator(style: .light)
    feedback.impactOccurred()
    runningAction = true

    Task { @MainActor [weak self] in
      guard let self else { return }
      defer { self.runningAction = false }
      do {
        let responseJson = try await actionHandler(kind, encodedAction, value)
        self.appendActionLog(kind: kind, encodedAction: encodedAction, value: value, responseJson: responseJson)
        self.refreshWidget(kind: kind)
      } catch {
        self.appendEvent(
          widgetKind: kind,
          kind: .error,
          title: "Action failed",
          detail: error.localizedDescription
        )
      }
    }
  }

  func recordLink(_ url: URL, kind: String) {
    let feedback = UISelectionFeedbackGenerator()
    feedback.selectionChanged()
    latestLinkBanner = (url: url, kind: kind)
    appendEvent(widgetKind: kind, kind: .link, title: "Link tapped", detail: url.absoluteString)
  }

  func openExternalURL(_ url: URL) {
    openURLHandler?(url)
  }

  func clearEvents() {
    events.removeAll()
    latestLinkBanner = nil
  }

  private func flashHotReloadBadge() {
    hotReloadTask?.cancel()
    hotReloadBadgeVisible = true
    hotReloadTask = Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: 2_000_000_000)
      guard Task.isCancelled == false else { return }
      self?.hotReloadBadgeVisible = false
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
        detailParts.append("payload=\(payloadString)")
      } else if let payload = json["payload"], !(payload is NSNull) {
        detailParts.append("payload=\(payload)")
      }
    } else if let val = value {
      detailParts.append("value=\(val)")
    }
    let eventKind: PreviewInteractionEvent.Kind = isError ? .error : (value == nil ? .button : .toggle)
    appendEvent(
      widgetKind: kind,
      kind: eventKind,
      title: name,
      detail: detailParts.isEmpty ? nil : detailParts.joined(separator: " · ")
    )
  }

  private func appendEvent(widgetKind: String, kind: PreviewInteractionEvent.Kind, title: String, detail: String?) {
    let formatter = DateFormatter()
    formatter.dateFormat = "HH:mm:ss"
    let entry = PreviewInteractionEvent(
      timestamp: formatter.string(from: Date()),
      widgetKind: widgetKind,
      kind: kind,
      title: title,
      detail: detail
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
      sheet.preferredCornerRadius = 24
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

// MARK: - Fullscreen SwiftUI Sheet

struct WidgetPreviewSheetView: View {
  @ObservedObject var store: WidgetPreviewStore
  @Environment(\.colorScheme) private var envColorScheme

  var body: some View {
    VStack(spacing: 0) {
      headerBar
      Divider().opacity(0.4)
      if store.widgets.isEmpty {
        emptyState
      } else if store.showGallery {
        galleryView
      } else {
        inspectorView
      }
    }
    .background(Color(uiColor: .systemGroupedBackground).ignoresSafeArea())
    .onAppear {
      store.systemColorScheme = envColorScheme
    }
    .onChange(of: envColorScheme) { next in
      store.systemColorScheme = next
      if store.appearance == .system {
        store.refreshSelectedWidget()
      }
    }
  }

  // MARK: Header

  private var headerBar: some View {
    HStack(spacing: 12) {
      Button {
        withAnimation(.easeInOut(duration: 0.2)) {
          store.showGallery.toggle()
        }
        if store.showGallery {
          store.refreshGalleryThumbnails()
        }
      } label: {
        HStack(spacing: 5) {
          Image(systemName: store.showGallery ? "rectangle.portrait.on.rectangle.portrait" : "square.grid.2x2")
            .font(.system(size: 14, weight: .semibold))
          Text(store.showGallery ? "Inspector" : "All (\(store.widgets.count))")
            .font(.system(size: 13, weight: .semibold))
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 7)
        .background(Color(uiColor: .secondarySystemGroupedBackground))
        .clipShape(Capsule())
      }
      .buttonStyle(.plain)

      Spacer()

      VStack(spacing: 1) {
        Text(store.showGallery ? "Widget Gallery" : (store.selectedWidget?.displayName ?? "Widget Preview"))
          .font(.system(size: 16, weight: .semibold))
          .lineLimit(1)
        if store.hotReloadBadgeVisible {
          Text("Hot Reloaded")
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(.green)
        } else if !store.showGallery, let widget = store.selectedWidget {
          Text(widget.kind)
            .font(.system(size: 11, design: .monospaced))
            .foregroundStyle(.secondary)
            .lineLimit(1)
        }
      }

      Spacer()

      Button {
        store.dismiss()
      } label: {
        Image(systemName: "xmark")
          .font(.system(size: 13, weight: .bold))
          .foregroundStyle(.secondary)
          .frame(width: 30, height: 30)
          .background(Color(uiColor: .secondarySystemGroupedBackground))
          .clipShape(Circle())
      }
      .buttonStyle(.plain)
      .accessibilityLabel("Close widget preview")
    }
    .padding(.horizontal, 16)
    .padding(.top, 16)
    .padding(.bottom, 12)
    .background(Color(uiColor: .systemGroupedBackground))
  }

  // MARK: Empty State

  private var emptyState: some View {
    VStack(spacing: 12) {
      Spacer()
      Image(systemName: "square.grid.2x2")
        .font(.system(size: 40))
        .foregroundStyle(.secondary)
      Text("No Widgets Found")
        .font(.title3.weight(.semibold))
      Text("Add a *.widget.tsx file to your widgets/ folder and save to preview it here automatically.")
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .multilineTextAlignment(.center)
        .padding(.horizontal, 32)
      Spacer()
    }
  }

  // MARK: Gallery Grid (iOS Add Widget Picker)

  private var galleryView: some View {
    ScrollView {
      LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], spacing: 14) {
        ForEach(store.widgets) { widget in
          let firstFamily = widget.widgetFamilies.first ?? .small
          let key = store.cacheKey(kind: widget.kind, family: firstFamily)
          let result = store.rendered[key]
          Button {
            store.selectWidget(kind: widget.kind)
          } label: {
            VStack(spacing: 10) {
              ZStack {
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                  .fill(stageBackdropGradient)
                  .frame(height: 150)

                WidgetCardView(
                  widget: widget,
                  family: firstFamily,
                  result: result,
                  colorScheme: store.effectiveColorScheme,
                  renderingMode: store.renderingMode,
                  showsContainerBackground: store.showsContainerBackground,
                  layoutDirection: store.direction.swiftUILayoutDirection,
                  availableWidth: 132,
                  availableHeight: 126,
                  interactive: false,
                  onButton: { _ in },
                  onToggle: { _, _ in },
                  onLink: { _ in }
                )
              }

              VStack(spacing: 2) {
                Text(widget.displayName)
                  .font(.system(size: 14, weight: .semibold))
                  .foregroundStyle(.primary)
                  .lineLimit(1)
                Text("\(widget.widgetFamilies.count) \(widget.widgetFamilies.count == 1 ? "size" : "sizes")")
                  .font(.system(size: 12))
                  .foregroundStyle(.secondary)
              }
            }
            .padding(10)
            .background(Color(uiColor: .secondarySystemGroupedBackground))
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(
              RoundedRectangle(cornerRadius: 22, style: .continuous)
                .stroke(widget.kind == store.selectedKind ? Color.accentColor : Color.clear, lineWidth: 2)
            )
          }
          .buttonStyle(.plain)
        }
      }
      .padding(16)
    }
  }

  // MARK: Main Inspector + Horizontal Family Carousel

  private var inspectorView: some View {
    ScrollView {
      VStack(spacing: 16) {
        if store.widgets.count > 1 {
          widgetSwitcherStrip
        }
        if let widget = store.selectedWidget {
          carouselStage(for: widget)
          if let banner = store.latestLinkBanner {
            linkBannerView(url: banner.url, kind: banner.kind)
          }
          controlsCard(for: widget)
          if widget.parameters.isEmpty == false {
            parametersCard(for: widget)
          }
          interactionLogCard
        }
      }
      .padding(.bottom, 32)
    }
  }

  private var widgetSwitcherStrip: some View {
    ScrollView(.horizontal, showsIndicators: false) {
      HStack(spacing: 8) {
        ForEach(store.widgets) { widget in
          let selected = widget.kind == store.selectedKind
          Button {
            withAnimation(.easeInOut(duration: 0.18)) {
              store.selectWidget(kind: widget.kind)
            }
          } label: {
            Text(widget.displayName)
              .font(.system(size: 13, weight: selected ? .semibold : .medium))
              .foregroundStyle(selected ? .white : .primary)
              .padding(.horizontal, 13)
              .padding(.vertical, 7)
              .background(selected ? Color.accentColor : Color(uiColor: .secondarySystemGroupedBackground))
              .clipShape(Capsule())
          }
          .buttonStyle(.plain)
        }
      }
      .padding(.horizontal, 16)
      .padding(.top, 12)
    }
  }

  private func carouselStage(for widget: PreviewWidgetDescriptor) -> some View {
    let families = widget.widgetFamilies
    let safeIndex = min(max(store.selectedFamilyIndex, 0), max(families.count - 1, 0))
    let activeFamily = families[safeIndex]
    let activeKey = store.cacheKey(kind: widget.kind, family: activeFamily)
    let activeResult = store.rendered[activeKey]
    let hasLarge = families.contains(.large) || families.contains(.extralarge)
    let stageHeight: CGFloat = hasLarge ? 390 : 210

    return VStack(spacing: 12) {
      VStack(spacing: 4) {
        Text(widget.displayName)
          .font(.system(size: 20, weight: .bold))
          .multilineTextAlignment(.center)
        if widget.description.isEmpty == false {
          Text(widget.description)
            .font(.system(size: 13))
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.center)
            .lineLimit(2)
            .padding(.horizontal, 20)
        }
      }
      .padding(.top, 16)

      GeometryReader { proxy in
        TabView(selection: $store.selectedFamilyIndex) {
          ForEach(Array(families.enumerated()), id: \.offset) { index, family in
            let key = store.cacheKey(kind: widget.kind, family: family)
            let result = store.rendered[key]
            VStack(spacing: 0) {
              Spacer(minLength: 4)
              WidgetCardView(
                widget: widget,
                family: family,
                result: result,
                colorScheme: store.effectiveColorScheme,
                renderingMode: store.renderingMode,
                showsContainerBackground: store.showsContainerBackground,
                layoutDirection: store.direction.swiftUILayoutDirection,
                availableWidth: max(proxy.size.width - 36, 120),
                availableHeight: stageHeight - 24,
                interactive: true,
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
              Spacer(minLength: 4)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .tag(index)
          }
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
      }
      .frame(height: stageHeight)

      // Family indicator + iOS-style page dots
      VStack(spacing: 8) {
        HStack(spacing: 6) {
          Text(activeFamily.displayLabel)
            .font(.system(size: 12, weight: .semibold))
          Text("·")
            .foregroundStyle(.secondary)
          Text("\(Int(activeFamily.previewSize.width))×\(Int(activeFamily.previewSize.height))pt")
            .font(.system(size: 12, design: .monospaced))
            .foregroundStyle(.secondary)
          if let score = activeResult?.relevanceScore {
            Text("·")
              .foregroundStyle(.secondary)
            Text("Relevance \(Int(score))")
              .font(.system(size: 11, weight: .medium))
              .foregroundStyle(.indigo)
          }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 5)
        .background(.ultraThinMaterial)
        .clipShape(Capsule())

        if families.count > 1 {
          HStack(spacing: 7) {
            ForEach(Array(families.enumerated()), id: \.offset) { index, _ in
              Button {
                withAnimation(.easeInOut(duration: 0.22)) {
                  store.selectedFamilyIndex = index
                }
              } label: {
                Circle()
                  .fill(index == safeIndex ? Color.primary : Color.primary.opacity(0.22))
                  .frame(width: index == safeIndex ? 8 : 6.5, height: index == safeIndex ? 8 : 6.5)
              }
              .buttonStyle(.plain)
            }
          }
        }

        if let urlString = activeResult?.url, let url = URL(string: urlString) {
          Button {
            store.recordLink(url, kind: widget.kind)
          } label: {
            HStack(spacing: 5) {
              Image(systemName: "link")
                .font(.system(size: 11, weight: .semibold))
              Text(urlString)
                .font(.system(size: 11, design: .monospaced))
                .lineLimit(1)
                .truncationMode(.middle)
            }
            .foregroundStyle(.secondary)
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .background(Color(uiColor: .tertiarySystemFill))
            .clipShape(Capsule())
          }
          .buttonStyle(.plain)
        }

        if let error = activeResult?.error, error.isEmpty == false {
          HStack(spacing: 6) {
            Image(systemName: "exclamationmark.triangle.fill")
              .font(.system(size: 12))
            Text(error)
              .font(.system(size: 12))
              .lineLimit(3)
          }
          .foregroundStyle(.white)
          .padding(.horizontal, 12)
          .padding(.vertical, 8)
          .background(Color.red.opacity(0.9))
          .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
          .padding(.horizontal, 16)
        }
      }
      .padding(.bottom, 16)
    }
    .background(stageBackdropGradient)
    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    .padding(.horizontal, 16)
    .padding(.top, store.widgets.count > 1 ? 0 : 12)
  }

  private var stageBackdropGradient: LinearGradient {
    if store.effectiveColorScheme == .dark {
      return LinearGradient(
        colors: [Color(red: 0.11, green: 0.12, blue: 0.18), Color(red: 0.08, green: 0.09, blue: 0.13)],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
      )
    }
    return LinearGradient(
      colors: [Color(red: 0.90, green: 0.92, blue: 0.97), Color(red: 0.85, green: 0.88, blue: 0.94)],
      startPoint: .topLeading,
      endPoint: .bottomTrailing
    )
  }

  private func linkBannerView(url: URL, kind: String) -> some View {
    HStack(spacing: 10) {
      Image(systemName: "link.circle.fill")
        .font(.system(size: 20))
        .foregroundStyle(Color.accentColor)
      VStack(alignment: .leading, spacing: 2) {
        Text("Widget Link (\(kind))")
          .font(.system(size: 12, weight: .semibold))
        Text(url.absoluteString)
          .font(.system(size: 11, design: .monospaced))
          .foregroundStyle(.secondary)
          .lineLimit(1)
          .truncationMode(.middle)
      }
      Spacer()
      Button("Open") {
        store.openExternalURL(url)
      }
      .font(.system(size: 12, weight: .semibold))
      .padding(.horizontal, 10)
      .padding(.vertical, 5)
      .background(Color.accentColor)
      .foregroundStyle(.white)
      .clipShape(Capsule())
    }
    .padding(12)
    .background(Color(uiColor: .secondarySystemGroupedBackground))
    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    .padding(.horizontal, 16)
  }

  // MARK: Preview Controls Card

  private func controlsCard(for widget: PreviewWidgetDescriptor) -> some View {
    let families = widget.widgetFamilies
    let safeIndex = min(max(store.selectedFamilyIndex, 0), max(families.count - 1, 0))
    let activeResult = store.rendered[store.cacheKey(kind: widget.kind, family: families[safeIndex])]
    let entryCount = Int(activeResult?.entryCount ?? 0)

    return VStack(alignment: .leading, spacing: 12) {
      HStack {
        Text("Preview Controls")
          .font(.system(size: 14, weight: .semibold))
        Spacer()
        Button {
          store.refreshSelectedWidget()
        } label: {
          HStack(spacing: 4) {
            Image(systemName: "arrow.clockwise")
              .font(.system(size: 12, weight: .semibold))
            Text("Refresh")
              .font(.system(size: 12, weight: .semibold))
          }
          .padding(.horizontal, 10)
          .padding(.vertical, 5)
          .background(Color(uiColor: .tertiarySystemFill))
          .clipShape(Capsule())
        }
        .buttonStyle(.plain)
      }

      HStack(spacing: 10) {
        Picker("Mode", selection: $store.mode) {
          Text("Timeline").tag(WidgetPreviewMode.timeline)
          Text("Placeholder").tag(WidgetPreviewMode.placeholder)
        }
        .pickerStyle(.segmented)
        .onChange(of: store.mode) { _ in
          store.refreshSelectedWidget()
        }
      }

      Picker("Appearance", selection: $store.appearance) {
        ForEach(PreviewAppearance.allCases) { option in
          Text(option.rawValue).tag(option)
        }
      }
      .pickerStyle(.segmented)
      .onChange(of: store.appearance) { _ in
        store.refreshSelectedWidget()
      }

      Picker("Rendering Mode", selection: $store.renderingMode) {
        ForEach(PreviewRenderingModeOption.allCases) { option in
          Text(option.rawValue).tag(option)
        }
      }
      .pickerStyle(.segmented)
      .onChange(of: store.renderingMode) { _ in
        store.refreshSelectedWidget()
      }

      HStack(spacing: 12) {
        Toggle("Background", isOn: $store.showsContainerBackground)
          .font(.system(size: 13))
          .onChange(of: store.showsContainerBackground) { _ in
            store.refreshSelectedWidget()
          }

        Picker("Direction", selection: $store.direction) {
          ForEach(PreviewDirectionOption.allCases) { option in
            Text(option.rawValue).tag(option)
          }
        }
        .pickerStyle(.segmented)
        .frame(width: 112)
        .onChange(of: store.direction) { _ in
          store.refreshSelectedWidget()
        }
      }

      if store.mode == .timeline && entryCount > 1 {
        HStack {
          Text("Timeline Entry \(min(store.entryIndex + 1, entryCount)) of \(entryCount)")
            .font(.system(size: 13))
            .foregroundStyle(.secondary)
          Spacer()
          Stepper(
            "",
            value: Binding(
              get: { min(store.entryIndex, max(entryCount - 1, 0)) },
              set: { next in
                store.entryIndex = next
                store.refreshSelectedWidget()
              }
            ),
            in: 0...max(entryCount - 1, 0)
          )
          .labelsHidden()
        }
      }
    }
    .padding(14)
    .background(Color(uiColor: .secondarySystemGroupedBackground))
    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    .padding(.horizontal, 16)
  }

  // MARK: Parameters & Recommendations Card

  private func parametersCard(for widget: PreviewWidgetDescriptor) -> some View {
    let config = store.configuration(for: widget.kind)
    return VStack(alignment: .leading, spacing: 12) {
      HStack {
        Text("Parameters")
          .font(.system(size: 14, weight: .semibold))
        Spacer()
        Button("Reset") {
          store.resetParameters(for: widget.kind)
        }
        .font(.system(size: 12, weight: .semibold))
        .foregroundStyle(Color.accentColor)
      }

      if widget.recommendations.isEmpty == false {
        ScrollView(.horizontal, showsIndicators: false) {
          HStack(spacing: 8) {
            ForEach(widget.recommendations) { recommendation in
              Button {
                store.applyRecommendation(recommendation, for: widget.kind)
              } label: {
                HStack(spacing: 4) {
                  Image(systemName: "sparkles")
                    .font(.system(size: 11))
                  Text(recommendation.description)
                    .font(.system(size: 12, weight: .medium))
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(Color.accentColor.opacity(0.14))
                .foregroundStyle(Color.accentColor)
                .clipShape(Capsule())
              }
              .buttonStyle(.plain)
            }
          }
        }
      }

      ForEach(widget.parameters) { parameter in
        ParameterRowView(
          parameter: parameter,
          value: config[parameter.name] ?? parameter.defaultValue,
          onChange: { nextValue in
            store.setParameter(parameter.name, value: nextValue, for: widget.kind)
          }
        )
      }
    }
    .padding(14)
    .background(Color(uiColor: .secondarySystemGroupedBackground))
    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    .padding(.horizontal, 16)
  }

  // MARK: Interaction Log Card

  private var interactionLogCard: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        Text("Interaction Log")
          .font(.system(size: 14, weight: .semibold))
        Spacer()
        if store.events.isEmpty == false {
          Button("Clear") {
            store.clearEvents()
          }
          .font(.system(size: 12, weight: .semibold))
          .foregroundStyle(.secondary)
        }
      }

      if store.events.isEmpty {
        Text("Tap buttons, toggles, or links inside the widget above to test interactive actions live.")
          .font(.system(size: 12))
          .foregroundStyle(.secondary)
      } else {
        VStack(alignment: .leading, spacing: 6) {
          ForEach(store.events.prefix(10)) { event in
            HStack(alignment: .top, spacing: 8) {
              Image(systemName: iconForEvent(event.kind))
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(colorForEvent(event.kind))
                .frame(width: 16, height: 16)
                .padding(.top, 1)
              VStack(alignment: .leading, spacing: 1) {
                HStack(spacing: 6) {
                  Text(event.title)
                    .font(.system(size: 12, weight: .semibold))
                  Text(event.timestamp)
                    .font(.system(size: 10, design: .monospaced))
                    .foregroundStyle(.secondary)
                }
                if let detail = event.detail {
                  Text(detail)
                    .font(.system(size: 11, design: .monospaced))
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                }
              }
            }
          }
        }
      }
    }
    .padding(14)
    .background(Color(uiColor: .secondarySystemGroupedBackground))
    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    .padding(.horizontal, 16)
  }

  private func iconForEvent(_ kind: PreviewInteractionEvent.Kind) -> String {
    switch kind {
    case .button: return "hand.tap.fill"
    case .toggle: return "switch.2"
    case .link: return "link"
    case .error: return "exclamationmark.triangle.fill"
    }
  }

  private func colorForEvent(_ kind: PreviewInteractionEvent.Kind) -> Color {
    switch kind {
    case .button: return .accentColor
    case .toggle: return .green
    case .link: return .indigo
    case .error: return .red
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
  let onButton: (String) -> Void
  let onToggle: (String, Bool) -> Void
  let onLink: (URL) -> Void

  var body: some View {
    let nativeSize = family.previewSize
    let scale = min(1.0, min(availableWidth / nativeSize.width, availableHeight / nativeSize.height))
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
        .stroke(backgroundRemoved ? Color.white.opacity(0.2) : Color.clear, lineWidth: 1)
    )
    .shadow(color: Color.black.opacity(family.isLockScreenFamily || backgroundRemoved ? 0.12 : 0.22), radius: family.isLockScreenFamily ? 6 : 16, x: 0, y: family.isLockScreenFamily ? 2 : 8)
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
        .padding(.horizontal, 18)
        .padding(.vertical, 14)
        .background(Color.black.opacity(0.68))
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

// MARK: - Parameter Row Editor

private struct ParameterRowView: View {
  let parameter: PreviewWidgetParameter
  let value: String?
  let onChange: (String?) -> Void

  var body: some View {
    switch parameter.type {
    case "boolean":
      Toggle(parameter.title, isOn: Binding(
        get: { value == "true" },
        set: { onChange($0 ? "true" : "false") }
      ))
      .font(.system(size: 13))

    case "enum", "dynamic", "entity":
      if let options = parameter.options, options.isEmpty == false {
        HStack {
          Text(parameter.title)
            .font(.system(size: 13))
          Spacer()
          Picker(parameter.title, selection: Binding(
            get: { value ?? "" },
            set: { onChange($0.isEmpty ? nil : $0) }
          )) {
            Text("Unset").tag("")
            ForEach(options) { option in
              Text(option.title).tag(option.value)
            }
          }
          .pickerStyle(.menu)
        }
      } else {
        textFieldRow
      }

    case "enumArray":
      if let options = parameter.options, options.isEmpty == false {
        let selected = decodeStringArray(value)
        VStack(alignment: .leading, spacing: 6) {
          Text(parameter.title)
            .font(.system(size: 13))
          ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
              ForEach(options) { option in
                let isSelected = selected.contains(option.value)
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
                  Text(option.title)
                    .font(.system(size: 12, weight: .medium))
                    .foregroundStyle(isSelected ? .white : .primary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(isSelected ? Color.accentColor : Color(uiColor: .tertiarySystemFill))
                    .clipShape(Capsule())
                }
                .buttonStyle(.plain)
              }
            }
          }
        }
      }

    case "number":
      HStack {
        Text(parameter.title)
          .font(.system(size: 13))
        Spacer()
        TextField("0", text: Binding(
          get: { value ?? "" },
          set: { onChange($0.isEmpty ? nil : $0) }
        ))
        .font(.system(size: 13, design: .monospaced))
        .keyboardType(.numbersAndPunctuation)
        .multilineTextAlignment(.trailing)
        .frame(width: 90)
        .textFieldStyle(.roundedBorder)
      }

    case "contact", "location", "file":
      HStack {
        Text(parameter.title)
          .font(.system(size: 13))
        Spacer()
        Button(value == nil ? "Set Sample" : "Clear") {
          if value != nil {
            onChange(nil)
          } else {
            onChange(sampleJSON(for: parameter.type))
          }
        }
        .font(.system(size: 12, weight: .semibold))
        .padding(.horizontal, 10)
        .padding(.vertical, 5)
        .background(Color(uiColor: .tertiarySystemFill))
        .clipShape(Capsule())
        .buttonStyle(.plain)
      }

    default:
      textFieldRow
    }
  }

  private var textFieldRow: some View {
    HStack {
      Text(parameter.title)
        .font(.system(size: 13))
      Spacer()
      TextField(parameter.defaultValue ?? "Unset", text: Binding(
        get: { value ?? "" },
        set: { onChange($0.isEmpty ? nil : $0) }
      ))
      .font(.system(size: 13))
      .multilineTextAlignment(.trailing)
      .frame(maxWidth: 180)
      .textFieldStyle(.roundedBorder)
    }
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
