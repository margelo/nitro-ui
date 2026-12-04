#if DEBUG
import UIKit

@MainActor
final class ErrorSheet: NSObject, UISheetPresentationControllerDelegate {
  static let shared = ErrorSheet()

  private lazy var content = ErrorViewController { [weak self] in self?.dismiss() }
  private var window: UIWindow?
  private var sheet: UINavigationController?
  private weak var appWindow: UIWindow?
  private var sheetRequested = false
  var serverURL: URL?
  var onReload: (() -> Void)?
  private var requests: [UUID: Task<Void, Never>] = [:]

  private override init() {
    super.init()
    // Bundle errors can arrive before the first scene exists.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(_ message: String, title: String) {
    // A report during loading would otherwise wait behind the loading view.
    ReloadAnimation.shared.hide()
    let id = content.append(message, title: title)
    updateNotification()
    symbolicate(id, message)
  }

  /// Opens the sheet right away, since the launcher hides the badge.
  func showLoadError(_ message: String, title: String) {
    show(message, title: title)
    open()
  }

  func showBuildError(_ message: String, title: String) {
    ReloadAnimation.shared.hide()
    let id = content.showBuildError(message, title: title)
    updateNotification()
    updateSheetMode()
    // Give source mapping a brief chance to finish before opening the sheet.
    if sheet == nil {
      symbolicate(id, message) { [weak self] in
        if self?.content.shownReportID == id { self?.present() }
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in self?.present() }
    } else {
      symbolicate(id, message)
    }
  }

  func hideBuildError() {
    guard content.hideBuildError() else { return }
    if sheetRequested, content.isEmpty == false {
      updateSheetMode()
      present()
    } else {
      dismiss()
    }
  }

  private func open() {
    guard content.isEmpty == false else { return }
    sheetRequested = true
    present()
  }

  func updateNotification() {
    let counts = content.notificationCounts
    guard Launcher.shared.isVisible == false, DevMenu.shared.isVisible == false,
          sheetRequested == false, window == nil, content.hasBuildError == false,
          counts.errors + counts.warnings > 0 else {
      ErrorNotification.shared.hide()
      return
    }
    ErrorNotification.shared.show(errors: counts.errors, warnings: counts.warnings) { [weak self] in self?.open() }
  }

  private func symbolicate(_ id: UUID, _ message: String, then done: @escaping () -> Void = {}) {
    guard let serverURL else { return done() }
    guard requests[id] == nil else { return }
    requests[id] = Task { [weak self] in
      defer {
        self?.requests[id] = nil
        done()
      }
      do {
        var request = URLRequest(url: serverURL.appendingPathComponent("symbolicate"))
        request.httpMethod = "POST"
        request.httpBody = Data(message.utf8)
        request.setValue("text/plain; charset=utf-8", forHTTPHeaderField: "Content-Type")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200, Task.isCancelled == false else { return }
        let result = try JSONDecoder().decode(ErrorSymbolication.self, from: data)
        self?.content.symbolicate(id, result: result)
      } catch {
        // The original error stays visible when the dev server is unavailable.
      }
    }
  }

  @objc func present() {
    updateNotification()
    guard (sheetRequested || content.hasBuildError), DevSession.shared.isReloading == false else { return }
    if window == nil {
      guard let scene = DevTools.scene, scene.activationState == .foregroundActive else { return }
      appWindow = DevTools.appWindow
      let window = DevWindow(windowScene: scene)
      window.rootViewController = UIViewController()
      window.windowLevel = .alert
      self.window = window
      window.makeKeyAndVisible()
      window.becomeFirstResponder()
    }
    guard sheet == nil, let root = window?.rootViewController else { return }
    let sheet = UINavigationController(rootViewController: content)
    sheet.navigationBar.tintColor = .secondaryLabel
    sheet.toolbar.tintColor = .secondaryLabel
    sheet.setToolbarHidden(false, animated: false)
    sheet.presentationController?.delegate = self
    self.sheet = sheet
    updateSheetMode()
    root.present(sheet, animated: true)
  }

  private func updateSheetMode() {
    guard let sheet, let presentation = sheet.sheetPresentationController else { return }
    let building = content.hasBuildError
    sheet.isModalInPresentation = building
    presentation.detents = building ? [.large()] : [content.compactDetent, .large()]
    presentation.selectedDetentIdentifier = building ? .large : content.compactIdentifier
    presentation.prefersGrabberVisible = building == false
    presentation.prefersScrollingExpandsWhenScrolledToEdge = false
    content.updateExpansion()
  }

  func hide() {
    requests.values.forEach { $0.cancel() }
    requests.removeAll()
    content.clear()
    dismiss()
  }

  private func dismiss() {
    sheetRequested = false
    sheet?.setViewControllers([], animated: false)
    sheet = nil
    window?.rootViewController?.dismiss(animated: false)
    window?.isHidden = true
    window = nil
    appWindow?.makeKey()
    appWindow = nil
    updateNotification()
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    dismiss()
  }

  func sheetPresentationControllerDidChangeSelectedDetentIdentifier(_ sheetPresentationController: UISheetPresentationController) {
    content.updateExpansion()
  }
}
#endif
