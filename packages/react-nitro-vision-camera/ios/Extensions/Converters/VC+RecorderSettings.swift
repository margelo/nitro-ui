internal import CoreMedia
internal import Foundation
internal import VisionCamera

extension RecorderSettings {
  func toVisionCamera() throws -> VisionCamera::RecorderSettings {
    return VisionCamera::RecorderSettings(
      location: try location?.toCLLocation(),
      fileURL: filePath.map { URL(fileURLWithPath: $0) },
      maxDuration: maxDuration.map { CMTime(seconds: $0, preferredTimescale: 600) },
      maxFileSize: try maxFileSize.map { try $0.toInteger(name: "maxFileSize") })
  }
}
