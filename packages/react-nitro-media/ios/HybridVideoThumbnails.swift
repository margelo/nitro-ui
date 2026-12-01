internal import AVFoundation
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit

private typealias ImagesPromise = Promise___NitroMedia__SwiftContainer_swift__Array___ReactNitroRenderer__HybridImageSpec_cxx_

final class HybridVideoThumbnails: HybridVideoThumbnailsSpec {
  func generate(source: MediaSource, times: [Double], options: ThumbnailOptions?) throws -> any Promise<[(any HybridImageSpec)]> {
    for time in times where !time.isFinite || time < 0 {
      throw RuntimeError("Cannot generate a thumbnail at \(time) seconds. Pass times of 0 or more.")
    }
    if source.drm != nil {
      throw RuntimeError("Thumbnails cannot read DRM protected sources.")
    }
    if source.contentType == .hls {
      throw RuntimeError("Thumbnails need a progressive file, not a stream.")
    }
    let asset = try PlaybackEngine.makeAsset(for: source)
    let generator = AVAssetImageGenerator(asset: asset)
    generator.appliesPreferredTrackTransform = true
    generator.maximumSize = CGSize(width: options?.maxWidth ?? 0, height: options?.maxHeight ?? 0)
    if options?.exact == true {
      generator.requestedTimeToleranceBefore = .zero
      generator.requestedTimeToleranceAfter = .zero
    }
    return ImagesPromise.async {
      var images: [any HybridImageSpec] = []
      for time in times {
        let (image, _) = try await generator.image(at: CMTime(seconds: time, preferredTimescale: 600))
        images.append(try HybridImage(uiImage: UIImage(cgImage: image)))
      }
      return images
    }
  }
}
