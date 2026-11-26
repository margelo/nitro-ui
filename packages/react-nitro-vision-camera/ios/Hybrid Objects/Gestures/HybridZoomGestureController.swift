internal import NitroModules
internal import VisionCamera

final class HybridZoomGestureController: HybridZoomGestureControllerSpec, NativeGestureControllerProvider {
  private let zoomGestureController: VisionCamera::ZoomGestureController
  private let observations = ObservationStore()

  var gestureController: any VisionCamera::GestureController {
    return zoomGestureController
  }

  weak var controller: (any HybridCameraControllerSpec)? {
    didSet {
      let cameraController = (controller as? any NativeCameraController)?.cameraController
      MainActor.assumeIsolated {
        zoomGestureController.controller = cameraController
      }
    }
  }

  override init() throws {
    self.zoomGestureController = MainActor.assumeIsolated { VisionCamera::ZoomGestureController() }
    try super.init()
  }

  func addOnZoomChangedListener(onZoomChanged: any Callback<(Double), Void>) throws -> ListenerSubscription {
    let token = MainActor.assumeIsolated {
      zoomGestureController.observeZoomChanges { zoom in
        onZoomChanged.callAndForget(zoom)
      }
    }
    return observations.add(token)
  }
}
