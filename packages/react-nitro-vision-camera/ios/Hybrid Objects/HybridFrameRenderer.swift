internal import NitroModules
internal import VisionCamera

final class HybridFrameRenderer: HybridFrameRendererSpec, NativeFrameRenderer {
  let frameRenderer = VisionCamera::FrameRenderer()

  override init() throws {
    try super.init()
  }

  func renderFrame(frame: any HybridFrameSpec) throws {
    let frame = try frame.toVisionCamera()
    try withRuntimeErrors { try frameRenderer.render(frame) }
  }
}
