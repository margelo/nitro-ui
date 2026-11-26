public import VisionCamera

/// A `GestureController` HybridObject that is backed by a VisionCamera gesture controller.
public protocol NativeGestureControllerProvider: AnyObject {
  var gestureController: any VisionCamera::GestureController { get }
}
