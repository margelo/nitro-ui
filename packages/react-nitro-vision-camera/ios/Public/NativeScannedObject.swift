public import VisionCamera

/// A `ScannedObject` HybridObject that is backed by a VisionCamera scanned object.
public protocol NativeScannedObject: AnyObject {
  var scannedObject: any VisionCamera::ScannedObject { get }
}
