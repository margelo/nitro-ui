internal import CoreGraphics
internal import NitroModules
internal import UIKit
internal import VisionCamera

final class HybridTapToFocusGestureController: HybridTapToFocusGestureControllerSpec,
  NativeGestureControllerProvider
{
  private let tapGestureController: VisionCamera::TapToFocusGestureController
  private let observations = ObservationStore()

  var gestureController: any VisionCamera::GestureController {
    return tapGestureController
  }

  weak var controller: (any HybridCameraControllerSpec)? {
    didSet {
      let cameraController = (controller as? any NativeCameraController)?.cameraController
      MainActor.assumeIsolated {
        tapGestureController.controller = cameraController
      }
    }
  }

  override init() throws {
    self.tapGestureController = MainActor.assumeIsolated { VisionCamera::TapToFocusGestureController() }
    try super.init()
  }

  func addOnTapListener(
    onTap: any Callback<(any HybridMeteringPointSpec), Void>
  ) throws -> ListenerSubscription {
    let token = MainActor.assumeIsolated {
      tapGestureController.observeTaps { [weak self] point in
        guard let self else { return }
        reportingErrors {
          onTap.callAndForget(try self.hybridPoint(for: point))
        }
      }
    }
    return observations.add(token)
  }

  func addOnFocusCompletedListener(
    onFocusCompleted: any Callback<(any HybridMeteringPointSpec), Void>
  ) throws -> ListenerSubscription {
    let token = MainActor.assumeIsolated {
      tapGestureController.observeFocusCompletion { [weak self] point in
        guard let self else { return }
        reportingErrors {
          onFocusCompleted.callAndForget(try self.hybridPoint(for: point))
        }
      }
    }
    return observations.add(token)
  }

  // TODO: Take the view location from VisionCamera once its tap and focus listeners report it,
  //       instead of converting the camera point back into the Preview View's coordinates.
  private func hybridPoint(for point: VisionCamera::MeteringPoint) throws -> HybridMeteringPoint {
    let viewPoint = MainActor.assumeIsolated { () -> CGPoint? in
      let previewView = tapGestureController.gestureRecognizer.view as? VisionCamera::PreviewView
      return try? previewView?.point(fromCameraPoint: point.location)
    }
    guard let viewPoint else {
      return try HybridMeteringPoint(
        normalizedX: point.location.x, normalizedY: point.location.y, normalizedSize: 0.1)
    }
    return try HybridMeteringPoint(
      meteringPoint: point, relativeX: viewPoint.x, relativeY: viewPoint.y, relativeSize: nil)
  }
}
