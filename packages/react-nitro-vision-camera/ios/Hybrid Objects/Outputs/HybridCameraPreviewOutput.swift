internal import NitroModules
internal import VisionCamera

final class HybridCameraPreviewOutput: HybridCameraPreviewOutputSpec, NativeCameraOutputProvider {
  let output: VisionCamera::PreviewOutput

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  override init() throws {
    self.output = MainActor.assumeIsolated { VisionCamera::PreviewOutput() }
    try super.init()
  }

  var mediaType: MediaType {
    return MediaType(output.mediaType)
  }

  var outputOrientation: CameraOrientation {
    get {
      return CameraOrientation(output.outputOrientation)
    }
    set {
      // The preview's orientation always follows the interface orientation.
    }
  }

  var currentResolution: Size? {
    return output.currentResolution.map { Size($0) }
  }
}
