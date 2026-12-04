internal import CoreText
internal import NitroModules
internal import UIKit

enum AssetFonts {
  // The UIKit renderer accesses the font cache on the main thread.
  private static var descriptors: [String: CTFontDescriptor] = [:]

  static func registerFont(name: String, data: Data) throws {
    guard let descriptor = CTFontManagerCreateFontDescriptorFromData(data as CFData) else {
      throw RuntimeError("Font \(name) could not be decoded.")
    }
    descriptors[name] = descriptor
  }

  static func load(name: String, size: CGFloat) throws -> UIFont {
    let descriptor: CTFontDescriptor
    if let cached = descriptors[name] {
      descriptor = cached
    } else {
      guard let asset = NSDataAsset(name: name) else {
        throw RuntimeError("Font asset \(name) is missing from the app's asset catalog. Import the font file and rebuild the app.")
      }
      let data = asset.data as CFData
      guard let loaded = CTFontManagerCreateFontDescriptorFromData(data) else {
        throw RuntimeError("Font asset \(name) could not be decoded.")
      }
      descriptors[name] = loaded
      descriptor = loaded
    }
    let font = CTFontCreateWithFontDescriptor(descriptor, size, nil)
    return font as UIFont
  }
}
