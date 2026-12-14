internal import Foundation
public import NitroUIRenderer
internal import NitroUIRuntimeCxx
public import UIKit

/// Runs the app's JavaScript and reloads it in a new runtime.
open class NitroUIAppDelegate: UIResponder, UIApplicationDelegate, @MainActor RuntimeReloadableAppDelegate {
  public static var devLoader: (any DevLoader)?
  public static var otaBundleProvider: (any OTABundleProvider)? {
    didSet {
      updateErrorObservers(installed: otaBundleProvider != nil)
    }
  }

  private var runtime: JSRuntime?
  internal private(set) var activeBundle: OTABundleDescriptor?
  private var hasNotifiedForegroundLaunch = false

  open func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    if let devLoader = Self.devLoader {
      devLoader.showLauncher { [weak self] in self?.mountRoots() }
    } else {
      runJavaScript()
    }
    return true
  }

  open func application(
    _ application: UIApplication,
    configurationForConnecting connectingSceneSession: UISceneSession,
    options: UIScene.ConnectionOptions
  ) -> UISceneConfiguration {
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }

  open func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
    if let devLoader = Self.devLoader {
      devLoader.handleMemoryPressure()
    } else {
      runtime?.handleMemoryPressure()
    }
  }

  public func reloadRuntime() {
    // JavaScript calls this, so the old runtime is replaced after the call returns.
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      if let devLoader = Self.devLoader {
        devLoader.showLauncher { [weak self] in self?.mountRoots() }
        return
      }
      self.teardownRuntime()
      self.runJavaScript()
      self.mountRoots()
      self.notifyActiveForegroundSceneIfNeeded()
    }
  }

  internal func notifyForegroundLaunchIfNeeded(for scene: UIWindowScene) {
    guard Self.devLoader == nil else { return }
    guard !hasNotifiedForegroundLaunch, let bundle = activeBundle else { return }
    guard ProcessInfo.processInfo.environment["ActivePrewarm"] != "1" else { return }
    guard scene.activationState == .foregroundActive else { return }
    hasNotifiedForegroundLaunch = true
    Self.otaBundleProvider?.notifyForegroundLaunch(bundle: bundle)
  }

  internal func mountScene(_ windowScene: UIWindowScene, delegate: NitroUISceneDelegate) {
    do {
      try delegate.mountRootThrowing(in: windowScene)
    } catch {
      recoverFromMountFailure(error)
    }
  }

  private func recoverFromMountFailure(_ error: any Error) {
    guard let firstFailed = activeBundle, firstFailed.isOTA else {
      fatalError("Could not mount NitroUI: \(error)")
    }
    let embedded = embeddedBundleDescriptor()
    teardownRuntime()
    let candidate = Self.otaBundleProvider?.handleLaunchFailure(bundle: firstFailed, error: error)

    // Bounded 2-step fallback matching Android's OTABootCoordinator:
    // 1) Try secondary OTA candidate (evaluate + mount all scenes).
    if let candidate, candidate.isOTA, candidate != firstFailed {
      do {
        try evaluateBundle(candidate)
        try mountConnectedScenesThrowing()
        notifyActiveForegroundSceneIfNeeded()
        return
      } catch {
        teardownRuntime()
        _ = Self.otaBundleProvider?.handleLaunchFailure(bundle: candidate, error: error)
      }
    }

    // 2) Fall back to the embedded bundle (evaluate + mount all scenes).
    do {
      try evaluateBundle(embedded)
      try mountConnectedScenesThrowing()
      notifyActiveForegroundSceneIfNeeded()
    } catch {
      fatalError("Could not mount embedded NitroUI bundle after OTA fallback: \(error)")
    }
  }

  private func teardownRuntime() {
    autoreleasepool {
      for scene in UIApplication.shared.connectedScenes {
        guard let delegate = scene.delegate as? NitroUISceneDelegate else { continue }
        delegate.detachRoot()
      }
      RegisterRootCallback.clear()
      OTAAssetRegistry.clearCaches()
    }
    // Release the previous VM and its memory-mapped bundle before allocating the next one.
    runtime = nil
    activeBundle = nil
    hasNotifiedForegroundLaunch = false
  }

  private func mountRoots() {
    do {
      try mountConnectedScenesThrowing()
    } catch {
      recoverFromMountFailure(error)
    }
  }

  private func mountConnectedScenesThrowing() throws {
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene, let delegate = scene.delegate as? NitroUISceneDelegate else {
        continue
      }
      try delegate.mountRootThrowing(in: windowScene)
    }
  }

  private func notifyActiveForegroundSceneIfNeeded() {
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene, windowScene.activationState == .foregroundActive else {
        continue
      }
      notifyForegroundLaunchIfNeeded(for: windowScene)
      return
    }
  }

  private func embeddedBundleDescriptor() -> OTABundleDescriptor {
    #if DEBUG
    let file = "main.js"
    #else
    let file = "main.hbc"
    #endif
    let fileURL = Bundle.main.bundleURL.appendingPathComponent(file)
    let sourceURL = URL(string: "app:///\(file)") ?? fileURL
    return OTABundleDescriptor(fileURL: fileURL, sourceURL: sourceURL, isOTA: false)
  }

  private func runJavaScript() {
    let embedded = embeddedBundleDescriptor()
    let selected = Self.otaBundleProvider?.resolveBundle(embeddedFileURL: embedded.fileURL) ?? embedded
    do {
      try evaluateBundle(selected)
    } catch {
      guard selected.isOTA else {
        fatalError("Could not start NitroUI: \(error)")
      }
      RegisterRootCallback.clear()
      runtime = nil
      activeBundle = nil
      let fallback = Self.otaBundleProvider?.handleLaunchFailure(bundle: selected, error: error)
      bootFallback(after: selected, candidate: fallback, embedded: embedded)
    }
  }

  private func bootFallback(
    after failedBundle: OTABundleDescriptor,
    candidate: OTABundleDescriptor?,
    embedded: OTABundleDescriptor
  ) {
    if let candidate, candidate.isOTA, candidate != failedBundle {
      do {
        try evaluateBundle(candidate)
        return
      } catch {
        RegisterRootCallback.clear()
        runtime = nil
        activeBundle = nil
        _ = Self.otaBundleProvider?.handleLaunchFailure(bundle: candidate, error: error)
      }
    }
    do {
      try evaluateBundle(embedded)
    } catch {
      fatalError("Could not start NitroUI: \(error)")
    }
  }

  private func evaluateBundle(_ bundle: OTABundleDescriptor) throws {
    let nextRuntime = JSRuntime()
    runtime = nextRuntime
    activeBundle = bundle
    hasNotifiedForegroundLaunch = false
    _ = try nextRuntime.runJavaScript(fromFileURL: bundle.fileURL, sourceURL: bundle.sourceURL)
  }

  private static func updateErrorObservers(installed: Bool) {
    if installed {
      margelo.nitro.runtime.setRuntimeErrorCallback { sourcePtr, messagePtr in
        let source = sourcePtr.map { String(cString: $0) } ?? "Runtime"
        let message = messagePtr.map { String(cString: $0) } ?? "Unknown error"
        Task { @MainActor in
          NitroUIAppDelegate.otaBundleProvider?.reportUncaughtError(source: source, message: message)
        }
      }
      UIErrorHandler.setObserver { error in
        let message = String(describing: error)
        Task { @MainActor in
          NitroUIAppDelegate.otaBundleProvider?.reportUncaughtError(source: "UICallback", message: message)
        }
      }
    } else {
      margelo.nitro.runtime.setRuntimeErrorCallback(nil)
      UIErrorHandler.setObserver(nil)
    }
  }
}
