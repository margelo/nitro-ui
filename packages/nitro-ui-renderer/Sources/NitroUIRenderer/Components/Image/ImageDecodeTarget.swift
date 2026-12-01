internal import ImageIO
internal import NitroModules
internal import UIKit

/// The traits that choose an image variant and its decoded pixels. Whole
/// trait collections compare unequal across a navigation transition even
/// when every public trait matches, which made each pop decode every image
/// in the screen again.
struct ImageDecodeTraits: Hashable {
  let displayScale: CGFloat
  let displayGamut: UIDisplayGamut
  let userInterfaceStyle: UIUserInterfaceStyle
  let userInterfaceIdiom: UIUserInterfaceIdiom
  let layoutDirection: UITraitEnvironmentLayoutDirection
  let accessibilityContrast: UIAccessibilityContrast
  let horizontalSizeClass: UIUserInterfaceSizeClass
  let verticalSizeClass: UIUserInterfaceSizeClass

  init(_ traits: UITraitCollection) {
    displayScale = traits.displayScale
    displayGamut = traits.displayGamut
    userInterfaceStyle = traits.userInterfaceStyle
    userInterfaceIdiom = traits.userInterfaceIdiom
    layoutDirection = traits.layoutDirection
    accessibilityContrast = traits.accessibilityContrast
    horizontalSizeClass = traits.horizontalSizeClass
    verticalSizeClass = traits.verticalSizeClass
  }
}

struct ImageDecodeTarget: Hashable {
  let width: CGFloat
  let height: CGFloat
  let contain: Bool

  private func scale(for size: CGSize) -> CGFloat {
    let horizontal = width / size.width
    let vertical = height / size.height
    return contain ? min(horizontal, vertical) : max(horizontal, vertical)
  }

  func thumbnailSize(for image: UIImage) -> CGSize? {
    guard !image.isSymbolImage, image.images == nil, image.ciImage == nil,
          image.capInsets == .zero, image.cgImage != nil else { return nil }
    let points = image.size
    let pixels = CGSize(width: points.width * image.scale, height: points.height * image.scale)
    let factor = scale(for: pixels)
    guard factor < 1 else { return nil }
    return CGSize(width: ceil(pixels.width * factor) / image.scale,
                  height: ceil(pixels.height * factor) / image.scale)
  }

  @concurrent
  static func decodeFile(_ url: URL, target: Self?, prepare: Bool) async throws -> (image: UIImage, isThumbnail: Bool) {
    let data = try Data(contentsOf: url, options: .mappedIfSafe)
    return try await decode(data, target: target, prepare: prepare)
  }

  @concurrent
  static func decode(_ data: Data, target: Self?, prepare: Bool) async throws -> (image: UIImage, isThumbnail: Bool) {
    if let target {
      let options = [kCGImageSourceShouldCache: false] as CFDictionary
      if let source = CGImageSourceCreateWithData(data as CFData, options),
         CGImageSourceGetCount(source) == 1,
         let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, options) as? [CFString: Any],
         let width = properties[kCGImagePropertyPixelWidth] as? CGFloat,
         let height = properties[kCGImagePropertyPixelHeight] as? CGFloat,
         width > 0, height > 0 {
        let orientation = properties[kCGImagePropertyOrientation] as? Int ?? 1
        let rotated = (5...8).contains(orientation)
        let size = rotated ? CGSize(width: height, height: width) : CGSize(width: width, height: height)
        let scale = target.scale(for: size)
        if scale < 1 {
          let longestSide = max(width, height)
          let options: [CFString: Any] = [
            kCGImageSourceThumbnailMaxPixelSize: ceil(longestSide * scale),
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: prepare,
          ]
          guard let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
            throw RuntimeError("Could not decode the image at the requested size.")
          }
          return (UIImage(cgImage: thumbnail), true)
        }
      }
    }
    guard let image = UIImage(data: data) else {
      throw RuntimeError("The given ArrayBuffer could not be converted to a UIImage!")
    }
    return (image, false)
  }
}
