public import VisionCamera

/// A `CameraOutput` HybridObject that is backed by a VisionCamera output.
public protocol NativeCameraOutputProvider: AnyObject {
  var cameraOutput: any VisionCamera::CameraOutput { get }
}
