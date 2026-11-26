public import VisionCamera

/// A `Depth` HybridObject that is backed by VisionCamera depth data. `depth` is `nil` once it was disposed.
public protocol NativeDepth: AnyObject {
  var depth: VisionCamera::Depth? { get }
}
