public import VisionCamera

/// A `MeteringPoint` HybridObject that is backed by a VisionCamera metering point.
public protocol NativeMeteringPoint: AnyObject {
  var meteringPoint: VisionCamera::MeteringPoint { get }
}
