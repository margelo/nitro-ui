import Foundation

/// Keeps the latest complete pair of scripts from each dev server.
enum SavedBundles {
  struct Entry {
    let serverURL: String
    let savedAt: Date
    let size: Int
  }

  private static let directory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("ReactNitroDev/Bundles", isDirectory: true)

  static func save(client: URL, app: URL, from serverURL: String) throws {
    let server = directory.appendingPathComponent(key(for: serverURL), isDirectory: true)
    let version = UUID().uuidString
    let pair = server.appendingPathComponent(version, isDirectory: true)
    try FileManager.default.createDirectory(at: pair, withIntermediateDirectories: true)
    do {
      try FileManager.default.copyItem(at: client, to: pair.appendingPathComponent("client.js"))
      try FileManager.default.copyItem(at: app, to: pair.appendingPathComponent("app.js"))
      // Readers see the old pair until both new files are ready.
      try Data(version.utf8).write(to: server.appendingPathComponent("current"), options: .atomic)
    } catch {
      try? FileManager.default.removeItem(at: pair)
      throw error
    }
    // Keep the prior pair while a runtime may still have its files mapped.
    let versions = ((try? FileManager.default.contentsOfDirectory(at: server, includingPropertiesForKeys: [.contentModificationDateKey])) ?? [])
      .filter { $0.hasDirectoryPath }
      .sorted { modificationDate($0) > modificationDate($1) }
    for old in versions.dropFirst(2) {
      try? FileManager.default.removeItem(at: old)
    }
  }

  static func files(from serverURL: String) -> (client: URL, app: URL)? {
    let server = directory.appendingPathComponent(key(for: serverURL), isDirectory: true)
    guard let data = try? Data(contentsOf: server.appendingPathComponent("current")),
          let version = String(data: data, encoding: .utf8),
          UUID(uuidString: version) != nil else { return nil }
    let pair = server.appendingPathComponent(version, isDirectory: true)
    let client = pair.appendingPathComponent("client.js")
    let app = pair.appendingPathComponent("app.js")
    guard FileManager.default.fileExists(atPath: client.path),
          FileManager.default.fileExists(atPath: app.path) else { return nil }
    return (client, app)
  }

  static func list() -> [Entry] {
    let servers = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil)) ?? []
    return servers.compactMap { server in
      guard let serverURL = server.lastPathComponent.removingPercentEncoding,
            let pair = files(from: serverURL),
            let values = try? pair.app.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey]),
            let savedAt = values.contentModificationDate else { return nil }
      return Entry(serverURL: serverURL, savedAt: savedAt, size: values.fileSize ?? 0)
    }
    .sorted { $0.savedAt > $1.savedAt }
  }

  private static func key(for serverURL: String) -> String {
    serverURL.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? serverURL
  }

  private static func modificationDate(_ file: URL) -> Date {
    (try? file.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? .distantPast
  }
}
