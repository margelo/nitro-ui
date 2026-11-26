internal import CoreVideo
internal import NitroModules

extension DepthPixelFormat {
  func toCVPixelFormatType() throws -> OSType {
    switch self {
    case .unknown:
      throw RuntimeError("Cannot convert DepthPixelFormat \"unknown\" to native OSType!")
    case .depthPointCloud32Bit:
      throw RuntimeError("DepthPixelFormat \"depth-point-cloud-32-bit\" is not supported on iOS!")
    case .depth16Bit:
      return kCVPixelFormatType_DepthFloat16
    case .depth32Bit:
      return kCVPixelFormatType_DepthFloat32
    case .disparity16Bit:
      return kCVPixelFormatType_DisparityFloat16
    case .disparity32Bit:
      return kCVPixelFormatType_DisparityFloat32
    }
  }
}
