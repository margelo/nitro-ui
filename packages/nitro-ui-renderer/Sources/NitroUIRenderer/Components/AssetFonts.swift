internal import CoreText
internal import NitroModules
internal import UIKit

enum AssetFonts {
  // The UIKit renderer accesses the font cache on the main thread.
  private static var descriptors: [String: CTFontDescriptor] = [:]
  // The labels that show the system font until their expected font is registered.
  private static var waiting: [String: NSHashTable<HybridLabel>] = [:]

  static func hasResource(name: String) -> Bool {
    return NSDataAsset(name: name) != nil
  }

  static func expectFont(name: String) {
    if waiting[name] == nil { waiting[name] = NSHashTable<HybridLabel>.weakObjects() }
  }

  static func registerFont(name: String, data: Data) throws {
    guard let descriptor = CTFontManagerCreateFontDescriptorFromData(data as CFData) else {
      throw RuntimeError("Font \(name) could not be decoded.")
    }
    descriptors[name] = descriptor
    guard let labels = waiting.removeValue(forKey: name) else { return }
    for label in labels.allObjects {
      label.fontRegistered()
    }
  }

  /// Returns nil while the font is still downloading, and updates `label` once it arrives.
  static func load(name: String, size: CGFloat, label: HybridLabel) throws -> UIFont? {
    let descriptor: CTFontDescriptor
    if let cached = descriptors[name] {
      descriptor = cached
    } else if let labels = waiting[name] {
      labels.add(label)
      return nil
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
