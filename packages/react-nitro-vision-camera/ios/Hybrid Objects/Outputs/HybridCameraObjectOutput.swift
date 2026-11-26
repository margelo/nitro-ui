internal import NitroModules
internal import VisionCamera

final class HybridCameraObjectOutput: HybridCameraObjectOutputSpec, NativeCameraOutputProvider {
  private let output: VisionCamera::ObjectOutput
  private let onObjectsScanned = Locked<(any Callback<([any HybridScannedObjectSpec]), Void>)?>(nil)

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  init(options: ObjectOutputOptions) throws {
    let output = VisionCamera::ObjectOutput(options: options.toVisionCamera())
    self.output = output
    try super.init()
    installHandler { [weak self] in
      await output.setObjectHandler { [weak self] objects in
        guard let onObjectsScanned = self?.onObjectsScanned.value else {
          return
        }
        reportingErrors {
          onObjectsScanned.callAndForget(try objects.map { try HybridScannedObject.create(from: $0) })
        }
      }
    }
  }

  var mediaType: MediaType {
    return MediaType(output.mediaType)
  }

  var outputOrientation: CameraOrientation {
    get {
      return CameraOrientation(output.outputOrientation)
    }
    set {
      // Metadata objects are delivered in unrotated capture device coordinates.
    }
  }

  var currentResolution: Size? {
    return output.currentResolution.map { Size($0) }
  }

  func setOnObjectsScannedCallback(
    onObjectsScanned: (any Callback<([any HybridScannedObjectSpec]), Void>)?
  ) throws {
    self.onObjectsScanned.value = onObjectsScanned
  }
}
