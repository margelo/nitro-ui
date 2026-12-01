internal import Foundation
internal import NitroModules
internal import NitroHTTPTransport

/// Remote image downloads, at most `maxConcurrent` at once. Images on screen ("shown") start
/// in the order they were asked for, ahead of every prefetch; prefetches take at most
/// `maxConcurrentPrefetches` of the slots. One download per key serves every loader waiting on
/// it. A download nobody waits on or prefetches any more leaves the queue, or stops if it
/// started. Main thread only, except the session's completion handlers.
final class ImageDownloads {
  static let shared = ImageDownloads()

  enum Result {
    /// The file in the disk cache.
    case cached(URL)
    /// The bytes of a download that isn't cached.
    case data(Data)
  }

  private final class Download {
    let key: String
    let request: URLRequest
    let cache: String?
    let generation: Int
    var waiters: [UUID: CheckedContinuation<Result, Error>] = [:]
    var started = false
    /// The prefetch tags that want it.
    var tags = Set<String>()
    var task: URLSessionDownloadTask?

    init(key: String, request: URLRequest, cache: String?, generation: Int) {
      self.key = key
      self.request = request
      self.cache = cache
      self.generation = generation
    }

    var wanted: Bool { !waiters.isEmpty || !tags.isEmpty }
  }

  private var downloads: [String: Download] = [:]
  private var shown: [Download] = []
  private var prefetches: [Download] = []
  private var running: [Download] = []
  private var pendingLookups: [UUID: String] = [:]
  var maxConcurrent = 12 {
    didSet { pump() }
  }
  var maxConcurrentPrefetches = 4 {
    didSet { pump() }
  }

  private static func key(cacheKey: String?, generation: Int) -> String {
    if let cacheKey { return "cache:\(generation):\(cacheKey)" }
    return UUID().uuidString
  }

  private static func request(url: String, headers: [String: String]?) -> URLRequest? {
    guard let address = URL(string: url), let scheme = address.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
      return nil
    }
    var request = URLRequest(url: address)
    for (name, value) in headers ?? [:] { request.setValue(value, forHTTPHeaderField: name) }
    return request
  }

  /// Downloads `image` for a view, into the disk cache under `cacheKey` when given. Cancelling
  /// the calling task stops waiting.
  @MainActor
  func fetch(_ image: RemoteImage, cacheKey: String?, generation: Int) async throws -> Result {
    let id = UUID()
    let key = Self.key(cacheKey: cacheKey, generation: generation)
    return try await withTaskCancellationHandler {
      try await withCheckedThrowingContinuation { continuation in
        enqueue(id: id, key: key, image: image, cacheKey: cacheKey, generation: generation, continuation: continuation)
      }
    } onCancel: {
      DispatchQueue.main.async { self.cancel(id: id, key: key) }
    }
  }

  private func enqueue(
    id: UUID, key: String, image: RemoteImage, cacheKey: String?, generation: Int,
    continuation: CheckedContinuation<Result, Error>
  ) {
    if Task.isCancelled {
      continuation.resume(throwing: CancellationError())
      return
    }
    let download: Download
    if let existing = downloads[key] {
      download = existing
      // A view wants a queued prefetch: it goes ahead.
      if !existing.started, let index = prefetches.firstIndex(where: { $0 === existing }) {
        prefetches.remove(at: index)
        shown.append(existing)
      }
    } else {
      guard let request = Self.request(url: image.url, headers: image.headers) else {
        continuation.resume(throwing: RuntimeError("Invalid image URL."))
        return
      }
      download = Download(key: key, request: request, cache: cacheKey, generation: generation)
      downloads[key] = download
      shown.append(download)
    }
    download.waiters[id] = continuation
    pump()
  }

  /// Queues the images that aren't on disk, queued or downloading, behind those on screen.
  func prefetch(_ images: [CachedRemoteImage], tag: String) {
    let diskGeneration = ImageDiskCache.shared.generation
    let lookup = UUID()
    pendingLookups[lookup] = tag
    let disk = ImageDiskCache.shared
    DispatchQueue.global(qos: .utility).async {
      // Off the main thread: whether each file exists.
      let missing = images.filter { !FileManager.default.fileExists(atPath: disk.fileURL(for: $0.cacheKey).path) }
      DispatchQueue.main.async {
        let owner = self.pendingLookups.removeValue(forKey: lookup)
        guard owner != nil, disk.generation == diskGeneration else { return }
        for image in missing { self.queuePrefetch(image, tag: tag, diskGeneration: diskGeneration) }
        self.pump()
      }
    }
  }

  private func queuePrefetch(_ image: CachedRemoteImage, tag: String, diskGeneration: Int) {
    let key = Self.key(cacheKey: image.cacheKey, generation: diskGeneration)
    if let existing = downloads[key] {
      existing.tags.insert(tag)
      return
    }
    guard let request = Self.request(url: image.url, headers: image.headers) else { return }
    let download = Download(key: key, request: request, cache: image.cacheKey, generation: diskGeneration)
    download.tags.insert(tag)
    downloads[key] = download
    prefetches.append(download)
  }

  func cancelPrefetch(tag: String) {
    pendingLookups = pendingLookups.filter { $0.value != tag }
    prefetches.removeAll { download in
      guard download.tags.remove(tag) != nil, !download.wanted else { return false }
      if downloads[download.key] === download { downloads[download.key] = nil }
      return true
    }
    for download in shown + running { download.tags.remove(tag) }
  }

  /// The cached file's path, downloaded first if it isn't on disk.
  @MainActor
  func file(_ image: CachedRemoteImage) async throws -> String {
    let generation = ImageDiskCache.shared.generation
    if let file = await ImageDiskCache.shared.lookup(image.cacheKey) { return file.path }
    let remote = RemoteImage(url: image.url, headers: image.headers)
    switch try await fetch(remote, cacheKey: image.cacheKey, generation: generation) {
    case .cached(let file):
      return file.path
    case .data:
      throw RuntimeError("The download did not produce a cached file.")
    }
  }

  private func pump() {
    while running.count < maxConcurrent {
      if !shown.isEmpty {
        start(shown.removeFirst())
      } else if !prefetches.isEmpty, running.filter({ $0.waiters.isEmpty }).count < maxConcurrentPrefetches {
        start(prefetches.removeFirst())
      } else {
        break
      }
    }
  }

  private func start(_ download: Download) {
    download.started = true
    running.append(download)
    guard let key = download.cache else {
      startTransfer(download)
      return
    }
    // A loader may have waited for a signed URL while another consumer populated the cache.
    Task { @MainActor in
      let cache = ImageDiskCache.shared
      let file = await cache.lookup(key)
      guard downloads[download.key] === download, cache.generation == download.generation else {
        finish(download, .failure(CancellationError()))
        return
      }
      if let file {
        finish(download, .success(.cached(file)))
      } else {
        startTransfer(download)
      }
    }
  }

  private func startTransfer(_ download: Download) {
    let task = HTTPTransport.downloadTask(for: download.request) { [weak self] response in
      let result = response.flatMap { temporary in
        Swift.Result<Result, Error> {
          if let key = download.cache {
            let file = try ImageDiskCache.shared.adopt(temporary, for: key, generation: download.generation)
            return .cached(file)
          }
          let data = try Data(contentsOf: temporary)
          return .data(data)
        }
      }
      DispatchQueue.main.async { self?.finish(download, result) }
    }
    download.task = task
    task.resume()
  }

  private func finish(_ download: Download, _ result: Swift.Result<Result, Error>) {
    running.removeAll { $0 === download }
    if downloads[download.key] === download { downloads[download.key] = nil }
    let waiters = download.waiters.values
    download.waiters.removeAll()
    download.tags.removeAll()
    for waiter in waiters { waiter.resume(with: result) }
    pump()
  }

  private func cancel(id: UUID, key: String) {
    guard let download = downloads[key], let waiter = download.waiters.removeValue(forKey: id) else { return }
    waiter.resume(throwing: CancellationError())
    guard download.waiters.isEmpty else { return }
    if !download.started {
      shown.removeAll { $0 === download }
      if download.wanted {
        // Still prefetched: back behind the images on screen.
        prefetches.append(download)
      } else {
        downloads[key] = nil
      }
    } else if !download.wanted {
      downloads[key] = nil
      // Its handler still runs, and frees the slot.
      download.task?.cancel()
    }
    pump()
  }
}
