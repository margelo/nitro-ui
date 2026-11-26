internal import NitroModules
internal import VisionCamera

final class HybridCameraDeviceFactory: HybridCameraDeviceFactorySpec {
  private let observations = ObservationStore()

  override init() throws {
    try super.init()
  }

  var cameraDevices: [any HybridCameraDeviceSpec] {
    return VisionCamera::VisionCamera.cameraDevices.map { HybridCameraDevice(device: $0) }
  }

  var supportedMultiCamDeviceCombinations: [[any HybridCameraDeviceSpec]] {
    return VisionCamera::VisionCamera.supportedMultiCamDeviceCombinations.map { devices in
      return devices.map { HybridCameraDevice(device: $0) }
    }
  }

  var userPreferredCamera: (any HybridCameraDeviceSpec)? {
    get {
      guard #available(iOS 17.0, *) else {
        return nil
      }
      return VisionCamera::VisionCamera.userPreferredCamera.map { HybridCameraDevice(device: $0) }
    }
    set {
      guard #available(iOS 17.0, *) else {
        return
      }
      guard let nativeDevice = newValue as? any NativeCameraDevice else {
        return
      }
      VisionCamera::VisionCamera.userPreferredCamera = nativeDevice.cameraDevice
    }
  }

  func addOnCameraDevicesChangedListener(
    listener: any Callback<([any HybridCameraDeviceSpec]), Void>
  ) throws -> ListenerSubscription {
    return observations.add(
      VisionCamera::VisionCamera.observeCameraDevices { devices in
        listener.callAndForget(devices.map { HybridCameraDevice(device: $0) })
      })
  }

  func getCameraForId(id: String) throws -> (any HybridCameraDeviceSpec)? {
    return VisionCamera::VisionCamera.camera(withID: id).map { HybridCameraDevice(device: $0) }
  }

  func getSupportedExtensions(
    camera: any HybridCameraDeviceSpec
  ) throws -> any Promise<[any HybridCameraExtensionSpec]> {
    // There are no Camera Extensions on iOS.
    return .resolved(with: [])
  }

  func getDefaultCamera(position: TargetCameraPosition) throws -> (any HybridCameraDeviceSpec)? {
    return VisionCamera::VisionCamera.defaultCamera(for: position.toVisionCamera()).map {
      HybridCameraDevice(device: $0)
    }
  }
}
