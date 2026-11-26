public import VisionCamera

/// A `Photo` HybridObject that is backed by a VisionCamera photo.
public protocol NativePhoto: AnyObject {
  var photo: VisionCamera::Photo { get }
}
