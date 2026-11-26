internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import VisionCamera

final class HybridFrameConverter: HybridFrameConverterSpec {
  override init() throws {
    try super.init()
  }

  func convertFrameToImage(frame: any HybridFrameSpec) throws -> any HybridImageSpec {
    let frame = try frame.toVisionCamera()
    let uiImage = try withRuntimeErrors {
      try runBlocking { try await VisionCamera::FrameConverter.image(from: frame) }
    }
    return try HybridImage(uiImage: uiImage)
  }

  func convertFrameToImageAsync(frame: any HybridFrameSpec) throws -> any Promise<any HybridImageSpec> {
    return .async {
      let frame = try frame.toVisionCamera()
      let uiImage = try await withRuntimeErrors { try await VisionCamera::FrameConverter.image(from: frame) }
      return try HybridImage(uiImage: uiImage)
    }
  }

  func convertDepthToImage(depth: any HybridDepthSpec) throws -> any HybridImageSpec {
    let depth = try depth.toVisionCamera()
    let uiImage = try withRuntimeErrors {
      try runBlocking { try await VisionCamera::FrameConverter.image(from: depth) }
    }
    return try HybridImage(uiImage: uiImage)
  }

  func convertDepthToImageAsync(depth: any HybridDepthSpec) throws -> any Promise<any HybridImageSpec> {
    return .async {
      let depth = try depth.toVisionCamera()
      let uiImage = try await withRuntimeErrors { try await VisionCamera::FrameConverter.image(from: depth) }
      return try HybridImage(uiImage: uiImage)
    }
  }
}
