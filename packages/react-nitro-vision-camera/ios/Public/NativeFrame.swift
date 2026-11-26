public import VisionCamera

/// A `Frame` HybridObject that is backed by a VisionCamera frame. `frame` is `nil` once it was disposed.
public protocol NativeFrame: AnyObject {
  var frame: VisionCamera::Frame? { get }
}
