import Foundation

@main
struct Probe {
  static let cache = URL(fileURLWithPath: CommandLine.arguments[2], isDirectory: true)

  static func main() async throws {
    let source = CommandLine.arguments[1]
    let download = try await DevBundleLoader.load(from: source)
    guard case .ready(_, let files, _) = download else { fatalError("Build failed") }
    if CommandLine.arguments.last != "--cache" {
      for file in files { print(file.path) }
      return
    }

    try await DevBundleLoader.save(download, from: source)
    let cached = try await DevBundleLoader.load(from: source)
    guard case .ready(_, let urls, .stored) = cached, let url = urls.first else { fatalError("No cached modules") }
    guard url.path.hasPrefix(cache.path + "/") else { fatalError("Unexpected module path") }
    try FileManager.default.removeItem(at: url)
    let reloaded = try await DevBundleLoader.load(from: source)
    guard case .ready(_, let reloadedFiles, _) = reloaded else { fatalError("Reload failed") }
    for file in reloadedFiles {
      if FileManager.default.fileExists(atPath: file.path) == false {
        print("Loader returned ready with a missing file")
        exit(1)
      }
    }
    print("All modules present")
  }
}
