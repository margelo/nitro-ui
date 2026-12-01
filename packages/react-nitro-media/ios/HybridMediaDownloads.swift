internal import NitroModules

/// A view of the shared ``DownloadStore``. Each instance has its own listeners.
final class HybridMediaDownloads: HybridMediaDownloadsSpec {
  private let changeListeners = ListenerSet<Void>()

  override init() throws {
    try super.init()
    DownloadStore.shared.addObserver(self)
  }

  var downloads: [Download] { DownloadStore.shared.downloads }

  func download(id: String, source: MediaSource, options: DownloadOptions?) throws {
    try DownloadStore.shared.download(id: id, source: source, options: options)
  }

  func pause(id: String) throws {
    DownloadStore.shared.pause(id)
  }

  func resume(id: String) throws {
    DownloadStore.shared.resume(id)
  }

  func remove(id: String) throws {
    DownloadStore.shared.remove(id)
  }

  func getLocalSource(id: String) throws -> MediaSource? {
    DownloadStore.shared.localSource(id)
  }

  func addOnDownloadsChangedListener(listener: any Callback<(), Void>) throws -> ListenerSubscription {
    changeListeners.add(listener)
  }

  func downloadsDidChange() {
    changeListeners.emit()
  }
}
