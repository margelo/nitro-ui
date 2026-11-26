public import CoreLocation

/// A `Location` HybridObject that carries a `CLLocation`, used for photo and video location metadata.
public protocol NativeLocation: AnyObject {
  var location: CLLocation { get }
}
