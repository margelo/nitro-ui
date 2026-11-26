public import VisionCamera

/// A `CameraController` HybridObject that is backed by a VisionCamera controller.
public protocol NativeCameraController: AnyObject {
  var cameraController: VisionCamera::CameraController { get }
}
