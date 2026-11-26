public import VisionCamera

/// A `CameraSessionConfig` HybridObject that is backed by a VisionCamera session config.
public protocol NativeCameraSessionConfig: AnyObject {
  var sessionConfig: VisionCamera::CameraSessionConfig { get }
}
