internal import AVFoundation
internal import CoreGraphics
internal import VisionCamera

extension PhotoOutputOptions {
  func toVisionCamera() throws -> VisionCamera::PhotoOutputOptions {
    return VisionCamera::PhotoOutputOptions(
      targetResolution: targetResolution.toCGSize(),
      containerFormat: containerFormat.toVisionCamera(quality: quality),
      qualityPrioritization: resolvedQualityPrioritization,
      previewImageTargetSize: try previewImageTargetSize.map { size in
        let width: Int = try size.width.toInteger(name: "previewImageTargetSize.width")
        let height: Int = try size.height.toInteger(name: "previewImageTargetSize.height")
        return CGSize(width: width, height: height)
      })
  }

  // TODO: Always pass `qualityPrioritization` once VisionCamera ignores it for Bayer RAW like upstream did.
  //       `PhotoOutput.configure(_:)` throws `rawRequiresSpeedPrioritization` for anything but `.speed` or `nil`,
  //       and whether a "dng" capture is Bayer RAW or Apple ProRAW is only known once the output is connected.
  //       `nil` behaves like "balanced" for Apple ProRAW. "quality" with Bayer RAW still fails.
  private var resolvedQualityPrioritization: VisionCamera::QualityPrioritization? {
    if containerFormat == .dng && qualityPrioritization == .balanced {
      return nil
    }
    return qualityPrioritization.toVisionCamera()
  }
}

extension VideoOutputOptions {
  func toVisionCamera() throws -> VisionCamera::VideoOutputOptions {
    return VisionCamera::VideoOutputOptions(
      targetResolution: targetResolution.toCGSize(),
      isAudioEnabled: enableAudio ?? false,
      bitRate: try targetBitRate.map { try $0.toInteger(name: "targetBitRate") })
  }
}

extension FrameOutputOptions {
  func toVisionCamera() -> VisionCamera::FrameOutputOptions {
    var usesPreviewSizedBuffers = false
    if #available(iOS 17.0, *) {
      usesPreviewSizedBuffers = enablePreviewSizedOutputBuffers
    }
    return VisionCamera::FrameOutputOptions(
      targetResolution: targetResolution.toCGSize(),
      usesPreviewSizedBuffers: usesPreviewSizedBuffers,
      allowsDeferredStart: allowDeferredStart,
      pixelFormat: pixelFormat.toVisionCamera(),
      rotatesBuffers: enablePhysicalBufferRotation,
      isCameraIntrinsicMatrixDeliveryEnabled: enableCameraMatrixDelivery,
      discardsLateFrames: dropFramesWhileBusy)
  }
}

extension DepthFrameOutputOptions {
  func toVisionCamera() -> VisionCamera::DepthOutputOptions {
    return VisionCamera::DepthOutputOptions(
      isFilteringEnabled: enableFiltering,
      targetResolution: targetResolution.toCGSize(),
      rotatesBuffers: enablePhysicalBufferRotation,
      discardsLateFrames: dropFramesWhileBusy,
      allowsDeferredStart: allowDeferredStart)
  }
}

extension ObjectOutputOptions {
  func toVisionCamera() -> VisionCamera::ObjectOutputOptions {
    return VisionCamera::ObjectOutputOptions(
      enabledObjectTypes: enabledObjectTypes.compactMap { $0.toAVMetadataObjectType() })
  }
}
