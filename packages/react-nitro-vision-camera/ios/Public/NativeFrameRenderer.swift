public import VisionCamera

/// A `FrameRenderer` HybridObject that is backed by a VisionCamera frame renderer.
public protocol NativeFrameRenderer: AnyObject {
  var frameRenderer: VisionCamera::FrameRenderer { get }
}
