internal import ImageIO
internal import NitroModules
internal import UIKit

struct ImageDecodeTarget: Equatable {
  let width: CGFloat
  let height: CGFloat
  let contain: Bool

  private func scale(for size: CGSize) -> CGFloat {
    let horizontal = width / size.width
    let vertical = height / size.height
    return contain ? min(horizontal, vertical) : max(horizontal, vertical)
  }

  // For an encoded still image, only the maximum pixel dimension goes to ImageIO.
  func matches(_ other: Self, for source: CGSize) -> Bool {
    guard contain == other.contain else { return false }
    let factor = other.scale(for: source)
    guard factor < 1 else { return false }
    let longest = max(source.width, source.height)
    return ceil(longest * scale(for: source)) == ceil(longest * factor)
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
  static func decode(_ data: Data, target: Self?, prepare: Bool) async throws -> (image: UIImage, thumbnailSourceSize: CGSize?) {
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
          return (UIImage(cgImage: thumbnail), size)
        }
      }
    }
    guard let image = UIImage(data: data) else {
      throw RuntimeError("The given ArrayBuffer could not be converted to a UIImage!")
    }
    return (image, nil)
  }
}
