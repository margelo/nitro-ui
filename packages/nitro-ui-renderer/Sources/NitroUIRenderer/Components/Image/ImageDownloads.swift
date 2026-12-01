internal import Foundation
internal import NitroModules
internal import NitroHTTPTransport

/// One native download per content key, with a bounded number of active transfers.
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
    var task: URLSessionDownloadTask?

    init(key: String, request: URLRequest, cache: String?, generation: Int) {
      self.key = key
      self.request = request
      self.cache = cache
      self.generation = generation
    }
  }

  private var downloads: [String: Download] = [:]
  private var shown: [Download] = []
  private var running: [Download] = []
  var maxConcurrent = 12 {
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

  private func pump() {
    while running.count < maxConcurrent && !shown.isEmpty { start(shown.removeFirst()) }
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
    for waiter in waiters { waiter.resume(with: result) }
    pump()
  }

  private func cancel(id: UUID, key: String) {
    guard let download = downloads[key], let waiter = download.waiters.removeValue(forKey: id) else { return }
    waiter.resume(throwing: CancellationError())
    guard download.waiters.isEmpty else { return }
    if !download.started {
      shown.removeAll { $0 === download }
      downloads[key] = nil
    } else {
      downloads[key] = nil
      // Its handler still runs, and frees the slot.
      download.task?.cancel()
    }
    pump()
  }
}
