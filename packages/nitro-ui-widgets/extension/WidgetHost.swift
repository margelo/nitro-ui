import Foundation
internal import NitroUIRuntimeCore
internal import NitroWidgets
import os

/// Runs the widget extension's JavaScript in a headless runtime, once per process.
/// The script creates a provider for each widget.
@MainActor
final class WidgetHost {
  /// The host generated widget declarations use. `nitro-ui prepare` configures it.
  static let shared = WidgetHost()

  private var registerModules: () -> Void = {}
  private var runtime: HeadlessJSRuntime?
  /// Calls into JavaScript that haven't finished, including ones past their deadline.
  private var activeCalls = 0
  /// Keeps the runtime alive briefly after a timeline finishes so WidgetKit can archive `View.body` variants.
  private var lastTimelineActivity: ContinuousClock.Instant?
  private var memoryPressure: (any DispatchSourceMemoryPressure)?

  private init() {
    // Widget extensions have a small memory limit. Collect garbage when memory runs low, and drop the
    // runtime when it is critical and idle. The next request loads it again.
    let source = DispatchSource.makeMemoryPressureSource(eventMask: [.warning, .critical], queue: .main)
    source.setEventHandler { [weak self] in
      MainActor.assumeIsolated {
        guard let self, let source = self.memoryPressure else { return }
        self.handleMemoryPressure(critical: source.data.contains(.critical))
      }
    }
    source.resume()
    memoryPressure = source
  }

  /// Loads the runtime if needed and tracks a call into JavaScript, so the runtime isn't unloaded while it runs.
  func track<T>(_ call: () async throws -> T) async throws -> T {
    try loadIfNeeded()
    activeCalls += 1
    lastTimelineActivity = ContinuousClock.now
    defer {
      activeCalls -= 1
      lastTimelineActivity = ContinuousClock.now
    }
    return try await call()
  }

  private func handleMemoryPressure(critical: Bool) {
    guard let runtime else { return }
    let recentlyActive = lastTimelineActivity.map { ContinuousClock.now - $0 < .seconds(5) } ?? false
    if critical && activeCalls == 0 && !recentlyActive {
      dropRuntime()
      widgetLogger.notice("Unloaded the widget runtime under critical memory pressure.")
      return
    }
    runtime.handleMemoryPressure()
  }

  /// Providers hold JavaScript callbacks, so they go with the runtime.
  private func dropRuntime() {
    WidgetProviders.removeAll()
    ControlProviders.removeAll()
    LiveActivityProviders.removeAll()
    WidgetViewRenderer.clearCache()
    if #available(iOS 16.2, *) {
      LiveActivityRenderer.cache.removeAll()
    }
    runtime = nil
  }

  /// Sets the function that registers the extension's Nitro modules before its JavaScript runs.
  func configure(registerModules: @escaping () -> Void) {
    self.registerModules = registerModules
  }

  #if DEBUG
  /// When the loaded dev bundle was written, so a newer one replaces the runtime.
  private var devBundleDate: Date?

  /// The bundle `nitro-ui start` sent through the app, when it is newer than the embedded Debug bundle.
  private func devBundle(embeddedURL: URL) -> (url: URL, date: Date)? {
    guard let url = try? AppGroup.devBundleURL(),
      let date = try? url.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate else { return nil }
    if let embeddedDate = try? embeddedURL.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate,
      date <= embeddedDate {
      return nil
    }
    return (url: url, date: date)
  }
  #endif

  func loadIfNeeded() throws {
    #if DEBUG
    let resource = "widgets.js"
    let embeddedURL = Bundle.main.bundleURL.appendingPathComponent(resource)
    let dev = devBundle(embeddedURL: embeddedURL)
    if runtime != nil, let dev, dev.date != devBundleDate, activeCalls == 0 {
      // Hot reload: drop the runtime that ran the previous bundle, and what it rendered.
      dropRuntime()
      widgetLogger.notice("Loading the widgets bundle from the dev server.")
    }
    #endif
    if runtime != nil { return }
    #if DEBUG
    let url = dev?.url ?? embeddedURL
    devBundleDate = dev?.date
    #else
    let resource = "widgets.hbc"
    let url = Bundle.main.bundleURL.appendingPathComponent(resource)
    #endif
    #if NITRO_DEBUG
    let before = MemoryFootprint.current
    let start = ContinuousClock.now
    #endif
    registerModules()
    let runtime = HeadlessJSRuntime()
    do {
      try runtime.runJavaScript(fromFileURL: url, sourceURL: url)
    } catch {
      dropRuntime()
      throw error
    }
    self.runtime = runtime
    #if NITRO_DEBUG
    let elapsed = ContinuousClock.now - start
    widgetLogger.info("Ran \(resource, privacy: .public) in \(elapsed, privacy: .public); footprint \(before.formatted, privacy: .public) -> \(MemoryFootprint.current.formatted, privacy: .public)")
    #endif
  }
}

let widgetLogger = Logger(subsystem: "com.margelo.nitro-ui.widgets", category: "host")

/// Configures the extension's shared widget host from generated bundle startup code.
public enum NitroWidgetHost {
  @MainActor
  public static func configure(registerModules: @escaping () -> Void) {
    WidgetHost.shared.configure(registerModules: registerModules)
  }
}

#if NITRO_DEBUG
/// The process's physical footprint, which the system compares with the extension's memory limit.
struct MemoryFootprint {
  let bytes: UInt64

  static var current: MemoryFootprint {
    var info = task_vm_info_data_t()
    var count = mach_msg_type_number_t(MemoryLayout<task_vm_info_data_t>.size / MemoryLayout<natural_t>.size)
    let status = withUnsafeMutablePointer(to: &info) {
      $0.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
        task_info(mach_task_self_, task_flavor_t(TASK_VM_INFO), $0, &count)
      }
    }
    return MemoryFootprint(bytes: status == KERN_SUCCESS ? info.phys_footprint : 0)
  }

  var formatted: String {
    String(format: "%.1f MB", Double(bytes) / 1_048_576)
  }
}
#endif
