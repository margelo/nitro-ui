internal import NitroModules
internal import VisionCamera

final class HybridCameraCalibrationData: HybridCameraCalibrationDataSpec {
  private let calibrationData: VisionCamera::CameraCalibrationData

  // `Photo.calibrationData` and `Depth.cameraCalibrationData` create this from property getters that cannot throw.
  init(calibrationData: VisionCamera::CameraCalibrationData) {
    self.calibrationData = calibrationData
    try! super.init()
  }

  var pixelSize: Double {
    return Double(calibrationData.pixelSize)
  }

  var intrinsicMatrixReferenceDimensions: Size {
    return Size(calibrationData.referenceDimensions)
  }

  var lensDistortionCenter: Point {
    return Point(calibrationData.distortionCenter)
  }

  lazy var cameraIntrinsicMatrix: [Double] = calibrationData.intrinsicMatrix.toDoubleArray()

  lazy var cameraExtrinsicsMatrix: [Double] = calibrationData.extrinsicMatrix.toDoubleArray()
}
