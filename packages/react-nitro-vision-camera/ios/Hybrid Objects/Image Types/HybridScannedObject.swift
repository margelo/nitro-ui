internal import NitroModules
internal import VisionCamera

final class HybridScannedObject: HybridScannedObjectSpec, NativeScannedObject {
  let scannedObject: any VisionCamera::ScannedObject

  init(object: any VisionCamera::ScannedObject) throws {
    self.scannedObject = object
    try super.init()
  }

  var type: ScannedObjectType {
    return ScannedObjectType(type: scannedObject.type)
  }
  var boundingBox: BoundingBox {
    return BoundingBox(scannedObject.bounds)
  }

  static func create(from object: any VisionCamera::ScannedObject) throws -> any HybridScannedObjectSpec {
    switch object {
    case let code as VisionCamera::ScannedCode:
      return try HybridScannedCode(code: code)
    case let face as VisionCamera::ScannedFace:
      return try HybridScannedFace(face: face)
    default:
      return try HybridScannedObject(object: object)
    }
  }
}

final class HybridScannedCode: HybridScannedCodeSpec, NativeScannedObject {
  private let code: VisionCamera::ScannedCode

  var scannedObject: any VisionCamera::ScannedObject {
    return code
  }

  init(code: VisionCamera::ScannedCode) throws {
    self.code = code
    try super.init()
  }

  var type: ScannedObjectType {
    return ScannedObjectType(type: code.type)
  }
  var boundingBox: BoundingBox {
    return BoundingBox(code.bounds)
  }
  var value: String? {
    return code.value
  }
  var cornerPoints: [Point] {
    return code.corners.map { Point($0) }
  }
}

final class HybridScannedFace: HybridScannedFaceSpec, NativeScannedObject {
  private let face: VisionCamera::ScannedFace

  var scannedObject: any VisionCamera::ScannedObject {
    return face
  }

  init(face: VisionCamera::ScannedFace) throws {
    self.face = face
    try super.init()
  }

  var type: ScannedObjectType {
    return ScannedObjectType(type: face.type)
  }
  var boundingBox: BoundingBox {
    return BoundingBox(face.bounds)
  }
  var faceID: Double {
    return Double(face.id)
  }
  var hasRollAngle: Bool {
    return face.rollAngle != nil
  }
  var rollAngle: Double {
    return face.rollAngle.map { Double($0) } ?? 0
  }
  var hasYawAngle: Bool {
    return face.yawAngle != nil
  }
  var yawAngle: Double {
    return face.yawAngle.map { Double($0) } ?? 0
  }
}
