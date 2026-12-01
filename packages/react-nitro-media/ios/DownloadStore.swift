internal import AVFoundation
internal import Foundation
internal import NitroModules

/// A download as saved on disk between launches.
private struct DownloadRecord: Codable {
  var id: String
  var uri: String
  var headers: [String: String]?
  var contentType: String?
  var title: String?
  var artist: String?
  var albumTitle: String?
  var artworkUri: String?
  var maxBitrate: Double?
  var isStream: Bool
  var state: String
  var progress: Double
  var bytesDownloaded: Double
  var error: String?
  /// Relative to the home directory, whose absolute path changes between installs.
  var path: String?

  var downloadState: DownloadState {
    get { DownloadState(fromString: state) ?? .failed }
    set { state = newValue.stringValue }
  }

  var source: MediaSource {
    MediaSource(
      uri: uri,
      headers: headers,
      contentType: contentType.flatMap(MediaContentType.init(fromString:)),
      startPosition: nil,
      metadata: metadata,
      useCaching: nil,
      drm: nil
    )
  }

  var metadata: MediaMetadata? {
    if title == nil && artist == nil && albumTitle == nil && artworkUri == nil { return nil }
    return MediaMetadata(title: title, artist: artist, albumTitle: albumTitle, artworkUri: artworkUri)
  }

  var download: Download {
    Download(id: id, uri: uri, state: downloadState, progress: progress, bytesDownloaded: bytesDownloaded, error: error)
  }
}

/// Owns every download of the app. HLS streams download with an
/// `AVAssetDownloadURLSession`, files with a background `URLSession`. Both
/// sessions keep running while the app is suspended. Used only on the main thread.
final class DownloadStore {
  static let shared = DownloadStore()

  private var records: [DownloadRecord] = []
  private var tasks: [String: URLSessionTask] = [:]
  private let observers = NSHashTable<AnyObject>.weakObjects()
  private var progressTimer: Timer?
  private var delegate: SessionDelegate!
  private var assetSession: AVAssetDownloadURLSession!
  private var fileSession: URLSession!

  private static let directory: URL = {
    let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    return support.appendingPathComponent("react-nitro-media", isDirectory: true)
  }()

  private static var recordsFile: URL { directory.appendingPathComponent("downloads.json") }
  private static var filesDirectory: URL { directory.appendingPathComponent("Downloads", isDirectory: true) }

  private init() {
    if let data = try? Data(contentsOf: Self.recordsFile),
       let saved = try? JSONDecoder().decode([DownloadRecord].self, from: data) {
      records = saved
    }
    let delegate = SessionDelegate(store: self)
    self.delegate = delegate
    let prefix = Bundle.main.bundleIdentifier ?? "react-nitro"
    assetSession = AVAssetDownloadURLSession(
      configuration: .background(withIdentifier: "\(prefix).react-nitro-media.streams"),
      assetDownloadDelegate: delegate,
      delegateQueue: .main
    )
    fileSession = URLSession(
      configuration: .background(withIdentifier: "\(prefix).react-nitro-media.files"),
      delegate: delegate,
      delegateQueue: .main
    )
    restoreTasks()
  }

  /// Takes back the tasks that kept running while the app was not.
  private func restoreTasks() {
    let group = DispatchGroup()
    var restored: [URLSessionTask] = []
    let sessions: [URLSession] = [assetSession, fileSession]
    for session in sessions {
      group.enter()
      session.getAllTasks { sessionTasks in
        DispatchQueue.main.async {
          restored += sessionTasks
          group.leave()
        }
      }
    }
    group.notify(queue: .main) { [self] in
      for task in restored {
        guard let id = task.taskDescription, let index = index(of: id), tasks[id] == nil else {
          task.cancel()
          continue
        }
        tasks[id] = task
        if records[index].downloadState == .paused {
          task.suspend()
        }
      }
      // Downloads that were running but whose task is gone start over.
      for record in records where tasks[record.id] == nil {
        switch record.downloadState {
        case .queued, .downloading:
          start(record.id)
        case .paused, .completed, .failed:
          break
        }
      }
      updateTimer()
      changed()
    }
  }

  // MARK: Observers

  func addObserver(_ observer: HybridMediaDownloads) {
    observers.add(observer)
  }

  private func changed() {
    for case let observer as HybridMediaDownloads in observers.allObjects {
      observer.downloadsDidChange()
    }
  }

  // MARK: Commands

  var downloads: [Download] { records.map(\.download) }

  func download(id: String, source: MediaSource, options: DownloadOptions?) throws {
    if let index = index(of: id) {
      guard records[index].downloadState == .failed else {
        throw RuntimeError("A download with the ID \"\(id)\" already exists. Remove it first, or pick another ID.")
      }
      deleteData(of: records[index])
      records.remove(at: index)
    }
    if source.drm != nil {
      throw RuntimeError("DRM protected sources cannot be downloaded yet.")
    }
    guard let url = URL(string: source.uri), let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http" else {
      throw RuntimeError("\"\(source.uri)\" is not a remote URL. Only http and https sources can be downloaded.")
    }
    let isStream: Bool
    switch source.contentType ?? .auto {
    case .hls:
      isStream = true
    case .progressive:
      isStream = false
    case .auto:
      isStream = url.pathExtension.lowercased() == "m3u8"
    case .dash:
      throw RuntimeError("DASH is not supported on iOS. Use an HLS stream instead.")
    case .smoothstreaming:
      throw RuntimeError("Smooth Streaming is not supported on iOS. Use an HLS stream instead.")
    }
    if let maxBitrate = options?.maxBitrate, !(maxBitrate.isFinite && maxBitrate > 0) {
      throw RuntimeError("Cannot download with a maximum bitrate of \(maxBitrate). Pass a positive number.")
    }
    records.append(DownloadRecord(
      id: id,
      uri: source.uri,
      headers: source.headers,
      contentType: source.contentType?.stringValue,
      title: source.metadata?.title,
      artist: source.metadata?.artist,
      albumTitle: source.metadata?.albumTitle,
      artworkUri: source.metadata?.artworkUri,
      maxBitrate: options?.maxBitrate,
      isStream: isStream,
      state: DownloadState.queued.stringValue,
      progress: 0,
      bytesDownloaded: 0,
      error: nil,
      path: nil
    ))
    start(id)
    save()
    changed()
  }

  func pause(_ id: String) {
    guard let index = index(of: id) else { return }
    switch records[index].downloadState {
    case .queued, .downloading:
      tasks[id]?.suspend()
      records[index].downloadState = .paused
      updateTimer()
      save()
      changed()
    case .paused, .completed, .failed:
      break
    }
  }

  func resume(_ id: String) {
    guard let index = index(of: id) else { return }
    switch records[index].downloadState {
    case .paused:
      records[index].downloadState = .queued
      if let task = tasks[id] {
        task.resume()
      } else {
        start(id)
      }
    case .failed:
      deleteData(of: records[index])
      records[index].downloadState = .queued
      records[index].error = nil
      records[index].progress = 0
      records[index].bytesDownloaded = 0
      records[index].path = nil
      start(id)
    case .queued, .downloading, .completed:
      return
    }
    updateTimer()
    save()
    changed()
  }

  func remove(_ id: String) {
    guard let index = index(of: id) else { return }
    let record = records.remove(at: index)
    tasks.removeValue(forKey: id)?.cancel()
    deleteData(of: record)
    updateTimer()
    save()
    changed()
  }

  func localSource(_ id: String) -> MediaSource? {
    guard let record = records.first(where: { $0.id == id }),
          record.downloadState == .completed,
          let path = record.path
    else { return nil }
    let url = URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent(path)
    guard FileManager.default.fileExists(atPath: url.path) else { return nil }
    return MediaSource(
      uri: url.absoluteString,
      headers: nil,
      contentType: nil,
      startPosition: nil,
      metadata: record.metadata,
      useCaching: nil,
      drm: nil
    )
  }

  // MARK: Tasks

  private func start(_ id: String) {
    guard let index = index(of: id) else { return }
    let record = records[index]
    let task: URLSessionTask
    do {
      if record.isStream {
        let asset = try PlaybackEngine.makeAsset(for: record.source)
        let configuration = AVAssetDownloadConfiguration(asset: asset, title: record.title ?? record.id)
        if let maxBitrate = record.maxBitrate {
          configuration.primaryContentConfiguration.variantQualifiers = [
            AVAssetVariantQualifier(predicate: NSPredicate(format: "peakBitRate <= %f", maxBitrate))
          ]
        }
        task = assetSession.makeAssetDownloadTask(downloadConfiguration: configuration)
      } else {
        guard let url = URL(string: record.uri) else { throw RuntimeError("\"\(record.uri)\" is not a valid URL.") }
        var request = URLRequest(url: url)
        for (name, value) in record.headers ?? [:] {
          request.setValue(value, forHTTPHeaderField: name)
        }
        task = fileSession.downloadTask(with: request)
      }
    } catch {
      fail(id, message: error.localizedDescription)
      return
    }
    task.taskDescription = id
    tasks[id] = task
    task.resume()
    updateTimer()
  }

  private func fail(_ id: String, message: String) {
    guard let index = index(of: id) else { return }
    records[index].downloadState = .failed
    records[index].error = message
    save()
    changed()
  }

  /// Polls progress, which URLSession reports through KVO on other threads.
  private func updateTimer() {
    let isRunning = records.contains { record in
      switch record.downloadState {
      case .queued, .downloading: tasks[record.id] != nil
      case .paused, .completed, .failed: false
      }
    }
    if !isRunning {
      progressTimer?.invalidate()
      progressTimer = nil
    } else if progressTimer == nil {
      let timer = Timer(timeInterval: 0.5, repeats: true) { [weak self] _ in self?.updateProgress() }
      RunLoop.main.add(timer, forMode: .common)
      progressTimer = timer
    }
  }

  private func updateProgress() {
    var didChange = false
    for index in records.indices {
      let id = records[index].id
      guard let task = tasks[id] else { continue }
      switch records[index].downloadState {
      case .queued, .downloading:
        break
      case .paused, .completed, .failed:
        continue
      }
      let bytes = Double(task.countOfBytesReceived)
      let expected = Double(task.countOfBytesExpectedToReceive)
      // Background file tasks leave `progress` at 0, so files use their byte counts. HLS tasks only report `progress`.
      let fraction = expected > 0 ? bytes / expected : task.progress.fractionCompleted
      let progress = min(max(fraction, 0), 1)
      let state: DownloadState = progress > 0 || bytes > 0 ? .downloading : .queued
      if progress != records[index].progress || bytes != records[index].bytesDownloaded || state != records[index].downloadState {
        records[index].progress = progress
        records[index].bytesDownloaded = bytes
        records[index].downloadState = state
        didChange = true
      }
    }
    if didChange {
      changed()
    }
  }

  // MARK: Session events

  fileprivate func assetTask(_ task: URLSessionTask, willDownloadTo location: URL) {
    guard let id = task.taskDescription, let index = index(of: id) else { return }
    records[index].path = location.relativePath
    save()
  }

  fileprivate func fileTask(_ task: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
    guard let id = task.taskDescription, let index = index(of: id) else { return }
    if let response = task.response as? HTTPURLResponse, !(200..<300).contains(response.statusCode) {
      fail(id, message: "The server responded with HTTP \(response.statusCode).")
      return
    }
    // URLSession deletes `location` when this returns, so the file moves now.
    let fileManager = FileManager.default
    // A readable name plus a random part, since different IDs can clean up to the same name.
    let readable = String(id.unicodeScalars.map { CharacterSet.alphanumerics.contains($0) ? Character($0) : "_" })
    var name = "\(readable.prefix(64))-\(UUID().uuidString.prefix(8))"
    let pathExtension = URL(string: records[index].uri)?.pathExtension ?? ""
    if !pathExtension.isEmpty {
      name += ".\(pathExtension)"
    }
    var destination = Self.filesDirectory.appendingPathComponent(name)
    do {
      try fileManager.createDirectory(at: Self.filesDirectory, withIntermediateDirectories: true)
      if fileManager.fileExists(atPath: destination.path) {
        try fileManager.removeItem(at: destination)
      }
      try fileManager.moveItem(at: location, to: destination)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try destination.setResourceValues(values)
    } catch {
      fail(id, message: error.localizedDescription)
      return
    }
    records[index].path = Self.homeRelativePath(of: destination)
  }

  fileprivate func task(_ task: URLSessionTask, didCompleteWithError error: Error?) {
    guard let id = task.taskDescription else { return }
    if tasks[id] === task {
      tasks.removeValue(forKey: id)
    }
    // A removed download, or one that already failed while moving its file.
    guard let index = index(of: id), records[index].downloadState != .failed else {
      updateTimer()
      return
    }
    if let error {
      records[index].downloadState = .failed
      records[index].error = error.localizedDescription
    } else if records[index].path == nil {
      records[index].downloadState = .failed
      records[index].error = "The download finished without a file."
    } else {
      records[index].downloadState = .completed
      records[index].progress = 1
      records[index].error = nil
      if records[index].isStream, let path = records[index].path {
        records[index].bytesDownloaded = Self.size(of: URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent(path))
      } else {
        records[index].bytesDownloaded = Double(task.countOfBytesReceived)
      }
    }
    updateTimer()
    save()
    changed()
  }

  // MARK: Storage

  private func index(of id: String) -> Int? {
    records.firstIndex { $0.id == id }
  }

  private func save() {
    do {
      try FileManager.default.createDirectory(at: Self.directory, withIntermediateDirectories: true)
      try JSONEncoder().encode(records).write(to: Self.recordsFile, options: .atomic)
    } catch {
      // The list is rebuilt from memory on the next change, so a failed write is retried then.
      #if DEBUG
      print("[react-nitro-media] Could not save the downloads list: \(error)")
      #endif
    }
  }

  private func deleteData(of record: DownloadRecord) {
    guard let path = record.path else { return }
    try? FileManager.default.removeItem(at: URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent(path))
  }

  private static func homeRelativePath(of url: URL) -> String {
    let home = URL(fileURLWithPath: NSHomeDirectory()).standardizedFileURL.path
    let path = url.standardizedFileURL.path
    return path.hasPrefix(home + "/") ? String(path.dropFirst(home.count + 1)) : path
  }

  private static func size(of directory: URL) -> Double {
    let enumerator = FileManager.default.enumerator(at: directory, includingPropertiesForKeys: [.fileSizeKey])
    var total = 0
    while let file = enumerator?.nextObject() as? URL {
      total += (try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0
    }
    return Double(total)
  }
}

/// Receives events from both sessions on the main queue.
private final class SessionDelegate: NSObject, AVAssetDownloadDelegate, URLSessionDownloadDelegate {
  private unowned let store: DownloadStore

  init(store: DownloadStore) {
    self.store = store
  }

  @available(iOS 18.0, *)
  func urlSession(_ session: URLSession, assetDownloadTask: AVAssetDownloadTask, willDownloadTo location: URL) {
    store.assetTask(assetDownloadTask, willDownloadTo: location)
  }

  // Before iOS 18, the only event that reports where the stream is.
  func urlSession(_ session: URLSession, assetDownloadTask: AVAssetDownloadTask, didFinishDownloadingTo location: URL) {
    store.assetTask(assetDownloadTask, willDownloadTo: location)
  }

  func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
    store.fileTask(downloadTask, didFinishDownloadingTo: location)
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: (any Error)?) {
    store.task(task, didCompleteWithError: error)
  }
}
