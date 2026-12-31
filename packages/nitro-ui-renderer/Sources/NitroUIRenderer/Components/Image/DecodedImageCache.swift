internal import UIKit

/// Decoded images that loaders can show again without decoding, shared by all loaders.
/// It holds about two screens of pixels.
final class DecodedImageCache {
  // The first loader can be made before the app has a window, so the main screen is the only one to measure.
  static let shared = DecodedImageCache(
    costLimit: Int(UIScreen.main.nativeBounds.width * UIScreen.main.nativeBounds.height) * 4 * 2
  )

  private final class Entry {
    let target: ImageDecodeTarget?
    let traits: UITraitCollection
    let image: any HybridImageSpec

    init(target: ImageDecodeTarget?, traits: UITraitCollection, image: any HybridImageSpec) {
      self.target = target
      self.traits = traits
      self.image = image
    }
  }

  private let entries = NSCache<NSNumber, Entry>()
  private var loaders = 0

  init(costLimit: Int) {
    entries.totalCostLimit = costLimit
  }

  func makeLoaderID() -> Int {
    loaders += 1
    return loaders
  }

  func image(forLoader id: Int, target: ImageDecodeTarget?, traits: UITraitCollection) -> (any HybridImageSpec)? {
    guard let entry = entries.object(forKey: NSNumber(value: id)), entry.target == target, entry.traits == traits else {
      return nil
    }
    return entry.image
  }

  func insert(_ image: any HybridImageSpec, forLoader id: Int, target: ImageDecodeTarget?, traits: UITraitCollection) {
    let entry = Entry(target: target, traits: traits, image: image)
    entries.setObject(entry, forKey: NSNumber(value: id), cost: image.uiImage.memorySize)
  }

  func removeImage(forLoader id: Int) {
    entries.removeObject(forKey: NSNumber(value: id))
  }
}
