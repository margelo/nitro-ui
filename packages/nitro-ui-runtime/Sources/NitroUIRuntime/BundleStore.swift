public import Foundation
import MachO

/// A bundle in a ``BundleStore``.
public struct StoredBundle: Sendable {
  public let id: String
  /// Where the bundle came from, such as a dev server URL.
  public let source: String
  /// The app build the bundle runs on. Another build may lack native code the bundle calls.
  public let appBuild: String
  /// The version of each file, so an unchanged file isn't downloaded again.
  public let versions: [String: String]
  public let createdAt: Date
  public let directory: URL

  public func file(_ name: String) -> URL {
    directory.appendingPathComponent(name)
  }

  /// Whether this build of the app can run the bundle.
  public var runsOnThisBuild: Bool {
    appBuild == BundleStore.currentAppBuild
  }
}

/// Keeps downloaded JavaScript bundles on disk, with one current bundle for each source.
///
/// A bundle is downloaded into a staging folder and installed by renaming that folder, so a stored bundle is either
/// complete or absent. The store keeps the previous bundle of a source while a runtime may still map its files, and
/// removes older ones.
public struct BundleStore: Sendable {
  private struct Manifest: Codable {
    let id: String
    let source: String
    let appBuild: String
    let versions: [String: String]
    let createdAt: Date
  }

  /// Identifies this build of the app. It changes with every native build, including the debug dylib Xcode builds
  /// next to a stub executable.
  public static let currentAppBuild: String = {
    let app = Bundle.main.bundleURL.resolvingSymlinksInPath().path
    var uuids: [String] = []
    for index in 0..<_dyld_image_count() {
      guard let name = _dyld_get_image_name(index),
            URL(fileURLWithPath: String(cString: name)).resolvingSymlinksInPath().path.hasPrefix(app),
            let header = _dyld_get_image_header(index),
            let uuid = imageUUID(header) else { continue }
      uuids.append(uuid)
    }
    return uuids.sorted().joined(separator: ",")
  }()

  public let root: URL

  private var stagingFolders: URL {
    root.appendingPathComponent("Staging", isDirectory: true)
  }

  public init(root: URL) {
    self.root = root
  }

  /// The source's current bundle, or `nil` when it has none or its files are missing.
  public func current(for source: String) -> StoredBundle? {
    currentBundle(in: sourceFolder(source))
  }

  /// Every source's current bundle, newest first.
  public func all() -> [StoredBundle] {
    let folders = (try? FileManager.default.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
    return folders
      .filter { $0.hasDirectoryPath && $0.lastPathComponent != stagingFolders.lastPathComponent }
      .compactMap(currentBundle(in:))
      .sorted { $0.createdAt > $1.createdAt }
  }

  /// Returns a new empty folder to download a bundle into, for ``install(_:as:from:versions:linking:)``.
  public func makeStagingFolder() throws -> URL {
    let staging = stagingFolders.appendingPathComponent(UUID().uuidString, isDirectory: true)
    try FileManager.default.createDirectory(at: staging, withIntermediateDirectories: true)
    return staging
  }

  /// Removes downloads that were never installed. Call it before any runtime maps staged files, as at launch.
  public func removeStagingFolders() {
    try? FileManager.default.removeItem(at: stagingFolders)
  }

  /// Moves a staged bundle into place and makes it the source's current bundle. `reused` names files that weren't
  /// downloaded because an earlier bundle has them, which are linked into the new one.
  public func install(
    _ staging: URL, as id: String, from source: String, versions: [String: String], linking reused: [String: URL] = [:]
  ) throws {
    let fileManager = FileManager.default
    let folder = sourceFolder(source)
    let target = folder.appendingPathComponent(id, isDirectory: true)
    if let stored = bundle(in: target) {
      // The same bundle is already stored, as after a download the manifest couldn't vouch for. It just ran on
      // this build.
      try? fileManager.removeItem(at: staging)
      try markRunsOnThisBuild(stored)
    } else {
      for (name, file) in reused {
        try link(file, to: staging.appendingPathComponent(name))
      }
      let manifest = Manifest(id: id, source: source, appBuild: Self.currentAppBuild, versions: versions, createdAt: Date())
      try write(manifest, to: staging)
      try fileManager.createDirectory(at: folder, withIntermediateDirectories: true)
      try? fileManager.removeItem(at: target)
      try fileManager.moveItem(at: staging, to: target)
    }
    let previous = currentName(in: folder)
    // Readers see the previous bundle until this write completes.
    try Data(id.utf8).write(to: folder.appendingPathComponent("current"), options: .atomic)
    // A runtime may still map the previous bundle's files, so only older bundles are removed.
    let bundles = (try? fileManager.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
    for old in bundles where old.hasDirectoryPath && old.lastPathComponent != id && old.lastPathComponent != previous {
      try? fileManager.removeItem(at: old)
    }
  }

  /// Records that a stored bundle runs on this build, as when it ran after its source confirmed it is current.
  /// Writes nothing when it already does.
  public func markRunsOnThisBuild(_ bundle: StoredBundle) throws {
    guard bundle.runsOnThisBuild == false else { return }
    let manifest = Manifest(
      id: bundle.id, source: bundle.source, appBuild: Self.currentAppBuild, versions: bundle.versions,
      createdAt: bundle.createdAt
    )
    try write(manifest, to: bundle.directory)
  }

  private func sourceFolder(_ source: String) -> URL {
    let name = source.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? source
    return root.appendingPathComponent(name, isDirectory: true)
  }

  private func currentName(in folder: URL) -> String? {
    (try? Data(contentsOf: folder.appendingPathComponent("current"))).flatMap { String(data: $0, encoding: .utf8) }
  }

  private func currentBundle(in folder: URL) -> StoredBundle? {
    currentName(in: folder).flatMap { name in bundle(in: folder.appendingPathComponent(name, isDirectory: true)) }
  }

  private func bundle(in directory: URL) -> StoredBundle? {
    guard let data = try? Data(contentsOf: directory.appendingPathComponent("manifest.json")),
          let manifest = try? JSONDecoder().decode(Manifest.self, from: data) else { return nil }
    return StoredBundle(
      id: manifest.id, source: manifest.source, appBuild: manifest.appBuild, versions: manifest.versions,
      createdAt: manifest.createdAt, directory: directory
    )
  }

  private func write(_ manifest: Manifest, to directory: URL) throws {
    try JSONEncoder().encode(manifest).write(to: directory.appendingPathComponent("manifest.json"), options: .atomic)
  }

  /// Hard links the file, which needs no copy, or copies it where links aren't allowed.
  private func link(_ file: URL, to target: URL) throws {
    do {
      try FileManager.default.linkItem(at: file, to: target)
    } catch {
      try FileManager.default.copyItem(at: file, to: target)
    }
  }

  private static func imageUUID(_ header: UnsafePointer<mach_header>) -> String? {
    var command = UnsafeRawPointer(header).advanced(by: MemoryLayout<mach_header_64>.size)
    for _ in 0..<header.pointee.ncmds {
      let load = command.load(as: load_command.self)
      if load.cmd == LC_UUID {
        return UUID(uuid: command.load(as: uuid_command.self).uuid).uuidString
      }
      command = command.advanced(by: Int(load.cmdsize))
    }
    return nil
  }
}
