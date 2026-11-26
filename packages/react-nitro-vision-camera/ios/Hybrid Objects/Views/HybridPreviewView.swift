internal import CoreGraphics
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import VisionCamera

final class HybridPreviewView: HybridPreviewViewSpec {
  typealias AllowedChildrenType = Never

  let view: VisionCamera::PreviewView
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  override init() throws {
    self.view = MainActor.assumeIsolated { VisionCamera::PreviewView(frame: .zero) }
    try super.init()
    MainActor.assumeIsolated {
      view.didStartPreview = { [weak self] in
        self?.onPreviewStarted?.callAndForget()
      }
      view.didStopPreview = { [weak self] in
        self?.onPreviewStopped?.callAndForget()
      }
    }
  }

  var previewOutput: (any HybridCameraPreviewOutputSpec)? {
    didSet {
      let output = (previewOutput as? HybridCameraPreviewOutput)?.output
      MainActor.assumeIsolated {
        view.output = output
      }
    }
  }

  var resizeMode: PreviewResizeMode? {
    didSet {
      let resizeMode = (resizeMode ?? .cover).toVisionCamera()
      MainActor.assumeIsolated {
        view.resizeMode = resizeMode
      }
    }
  }

  // This field does nothing on iOS.
  var implementationMode: PreviewImplementationMode?

  var gestureControllers: [any HybridGestureControllerSpec]? {
    didSet {
      let controllers = (gestureControllers ?? []).compactMap {
        ($0 as? any NativeGestureControllerProvider)?.gestureController
      }
      MainActor.assumeIsolated {
        view.gestureControllers = controllers
      }
    }
  }

  var onPreviewStarted: (any Callback<(), Void>)?
  var onPreviewStopped: (any Callback<(), Void>)?

  func dispose() {
    onPreviewStarted = nil
    onPreviewStopped = nil
    gestureControllers = nil
    previewOutput = nil
  }

  func createMeteringPoint(viewX: Double, viewY: Double, size: Double?) throws -> any HybridMeteringPointSpec {
    let meteringPoint: VisionCamera::MeteringPoint
    do {
      meteringPoint = try MainActor.assumeIsolated {
        try view.meteringPoint(at: CGPoint(x: viewX, y: viewY))
      }
    } catch VisionCamera::PreviewError.outputNotAttached {
      throw RuntimeError("Cannot create MeteringPoint - PreviewView is not ready yet!")
    }
    return try HybridMeteringPoint(
      meteringPoint: meteringPoint, relativeX: viewX, relativeY: viewY, relativeSize: size)
  }

  func takeSnapshot() throws -> any Promise<any HybridImageSpec> {
    throw RuntimeError("takeSnapshot() is not available on iOS!")
  }

  func convertCameraPointToViewPoint(cameraPoint: Point) throws -> Point {
    do {
      return Point(
        try MainActor.assumeIsolated {
          try view.point(fromCameraPoint: cameraPoint.toCGPoint())
        })
    } catch VisionCamera::PreviewError.outputNotAttached {
      throw RuntimeError("Cannot convert camera point to view point - PreviewView isn't ready yet!")
    }
  }

  func convertViewPointToCameraPoint(viewPoint: Point) throws -> Point {
    do {
      return Point(
        try MainActor.assumeIsolated {
          try view.cameraPoint(from: viewPoint.toCGPoint())
        })
    } catch VisionCamera::PreviewError.outputNotAttached {
      throw RuntimeError("Cannot convert view point to camera point - PreviewView isn't ready yet!")
    }
  }

  func convertScannedObjectCoordinatesToViewCoordinates(
    scannedObject: any HybridScannedObjectSpec
  ) throws -> any HybridScannedObjectSpec {
    guard let nativeObject = scannedObject as? any NativeScannedObject else {
      throw RuntimeError("The given `scannedObject` is not of type `NativeScannedObject`!")
    }
    let object = nativeObject.scannedObject
    do {
      let converted = try MainActor.assumeIsolated {
        try view.convertedToViewCoordinates(object)
      }
      return try HybridScannedObject.create(from: converted)
    } catch VisionCamera::PreviewError.outputNotAttached {
      throw RuntimeError("Cannot convert Scanned Object to view coordinates - PreviewView isn't ready yet!")
    } catch VisionCamera::PreviewError.metadataConversionFailed {
      throw RuntimeError("Failed to transform the Scanned Object's coordinates into view coordinates!")
    }
  }
}
