internal import CoreText
internal import UIKit

enum FontVariants {
  private struct Key: Hashable {
    var font: UIFont
    var variants: [FontVariant]
  }

  // A label asks for its font on every text change, and the UIKit renderer does so on the main thread.
  private static var fonts: [Key: UIFont] = [:]

  /// Returns `font` with the OpenType features of `variants` turned on. A font ignores the features it lacks.
  static func apply(_ variants: [FontVariant], to font: UIFont) -> UIFont {
    guard !variants.isEmpty else { return font }
    let key = Key(font: font, variants: variants)
    if let cached = fonts[key] {
      return cached
    }
    let settings = variants.map { variant in
      let feature = variant.feature
      return [
        UIFontDescriptor.FeatureKey.type: feature.type,
        UIFontDescriptor.FeatureKey.selector: feature.selector,
      ]
    }
    let descriptor = font.fontDescriptor.addingAttributes([.featureSettings: settings])
    let resolved = UIFont(descriptor: descriptor, size: font.pointSize)
    // An animated font size asks for a new font on every frame.
    if fonts.count >= 64 { fonts.removeAll(keepingCapacity: true) }
    fonts[key] = resolved
    return resolved
  }
}

private extension FontVariant {
  var feature: (type: Int, selector: Int) {
    switch self {
    case .smallCaps: return (kLowerCaseType, kLowerCaseSmallCapsSelector)
    case .oldstyleNums: return (kNumberCaseType, kLowerCaseNumbersSelector)
    case .liningNums: return (kNumberCaseType, kUpperCaseNumbersSelector)
    case .tabularNums: return (kNumberSpacingType, kMonospacedNumbersSelector)
    case .proportionalNums: return (kNumberSpacingType, kProportionalNumbersSelector)
    }
  }
}
