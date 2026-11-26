import UIKit

enum BundledImage {
  static func load(named name: String, traits: UITraitCollection) -> UIImage? {
    guard name.hasPrefix("nitro_webp_") else {
      return UIImage(named: name, in: nil, compatibleWith: traits)
    }

    // Match UIKit image sets: use the greatest supplied scale at or below the
    // display scale, or the smallest supplied scale if all are larger.
    var displayScale = traits.displayScale
    if displayScale == 0 {
      displayScale = UIGraphicsImageRendererFormat().scale
    }
    let scales: [Int]
    switch displayScale {
    case 3...: scales = [3, 2, 1]
    case 2..<3: scales = [2, 1, 3]
    default: scales = [1, 2, 3]
    }
    for scale in scales {
      let assetName = "\(name)_\(scale)x"
      if let asset = NSDataAsset(name: assetName) {
        return UIImage(data: asset.data, scale: CGFloat(scale))
      }
    }
    return nil
  }
}
