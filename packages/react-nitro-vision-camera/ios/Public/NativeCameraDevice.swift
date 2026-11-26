public import VisionCamera

/// A `CameraDevice` HybridObject that is backed by a VisionCamera device.
public protocol NativeCameraDevice: AnyObject {
  var cameraDevice: VisionCamera::CameraDevice { get }
}
