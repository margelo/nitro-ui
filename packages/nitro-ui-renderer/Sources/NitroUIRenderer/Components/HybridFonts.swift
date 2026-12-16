internal import NitroModules

final class HybridFonts: HybridFontsSpec {
  static func hasResource(name: String) throws -> Bool {
    return AssetFonts.hasResource(name: name)
  }

  static func expectFont(name: String) throws {
    AssetFonts.expectFont(name: name)
  }

  static func registerFont(name: String, data: ArrayBuffer) throws {
    try AssetFonts.registerFont(name: name, data: data.toData(copyIfNeeded: true))
  }
}
