import Foundation
import NitroUIRuntime

/// The files of a Debug bundle: the client script, and the list of the app's modules.
enum DevBundleFile: String, CaseIterable {
  case client = "client.js"
  case app = "app.modules"

  /// The bundle's ID is its module list's version, which also covers the client.
  static func bundleID(of versions: [String: String]) -> String? {
    versions[app.rawValue]
  }
}

extension StoredBundle {
  func file(_ file: DevBundleFile) -> URL {
    self.file(file.rawValue)
  }
}

/// The scripts a Debug runtime runs, from the server or from the bundle stored for it. `moduleFiles` holds the app's
/// modules as Hermes bytecode, in the order they run.
public enum DevBundleLoad: Sendable {
  case ready(client: URL, moduleFiles: [URL], origin: DevBundleOrigin)
  case buildError(client: URL, title: String, message: String)

  var client: URL {
    switch self {
    case .ready(let client, _, _), .buildError(let client, _, _):
      client
    }
  }

  /// Missing for a build error, and for a download from an older dev server, which sends no versions.
  var bundleID: String? {
    guard case .ready(_, _, let origin) = self else { return nil }
    switch origin {
    case .stored(let bundle), .offline(let bundle):
      return bundle.id
    case .downloaded(let download):
      return DevBundleFile.bundleID(of: download.versions)
    }
  }

  var isOffline: Bool {
    guard case .ready(_, _, .offline) = self else { return false }
    return true
  }
}

/// Where a ready bundle's scripts came from.
public enum DevBundleOrigin: Sendable {
  /// The stored bundle, which the server confirmed is current.
  case stored(StoredBundle)
  /// The stored bundle, because the server didn't answer.
  case offline(StoredBundle)
  /// Files downloaded into a staging folder, stored once the app has run them.
  case downloaded(DevBundleDownload)
}

/// Files downloaded into a staging folder of the bundle store.
public struct DevBundleDownload: Sendable {
  let staging: URL
  /// The version of each file. An older dev server sends none, so its bundle isn't stored.
  let versions: [String: String]
  /// Files the download skipped because the stored bundle has them.
  let reused: [String: URL]
  /// The IDs of the app's modules, in the order they run.
  let moduleIDs: [String]
}
