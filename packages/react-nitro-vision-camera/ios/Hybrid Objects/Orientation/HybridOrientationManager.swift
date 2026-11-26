internal import NitroModules
internal import VisionCamera

final class HybridOrientationManager: HybridOrientationManagerSpec {
  private let manager: any VisionCamera::OrientationManager

  init(manager: any VisionCamera::OrientationManager) throws {
    self.manager = manager
    try super.init()
  }

  var source: OrientationSource {
    return OrientationSource(manager.source)
  }

  var currentOrientation: CameraOrientation? {
    return manager.currentOrientation.map { CameraOrientation($0) }
  }

  func startOrientationUpdates(onChanged: any Callback<(CameraOrientation), Void>) throws {
    try withRuntimeErrors {
      try manager.startUpdates { orientation in
        onChanged.callAndForget(CameraOrientation(orientation))
      }
    }
  }

  func stopOrientationUpdates() throws {
    manager.stopUpdates()
  }
}
