internal import AVFoundation
internal import NitroModules
internal import NitroModulesCxx
internal import VisionCamera

final class HybridCameraDepthFrameOutput: HybridCameraDepthFrameOutputSpec, NativeCameraOutputProvider {
  private let output: VisionCamera::DepthOutput
  private let nativeThread: HybridNativeThread
  /// Only read and written on the output's thread.
  private var onDepthFrame: (any Callback<(any HybridDepthSpec), Bool>)?
  private let onDepthFrameDropped = Locked<(any Callback<(FrameDroppedReason), Void>)?>(nil)

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  var thread: any HybridNativeThreadSpec {
    return nativeThread
  }

  init(options: DepthFrameOutputOptions) throws {
    let output = VisionCamera::DepthOutput(options: options.toVisionCamera())
    // TODO: Take the queue from the DepthOutput once VisionCamera exposes the queue it calls its handlers on.
    guard let queue = output.output.delegateCallbackQueue else {
      throw RuntimeError("The DepthFrameOutput does not have a delegate callback queue!")
    }
    self.output = output
    self.nativeThread = try HybridNativeThread(queue: queue)
    try super.init()
    installHandler { [weak self] in
      await output.setDepthHandler { [weak self] depth in
        self?.handle(depth)
      }
      await output.setDepthDropHandler { [weak self] reason in
        self?.onDepthFrameDropped.value?.callAndForget(FrameDroppedReason(reason))
      }
    }
  }

  var mediaType: MediaType {
    return MediaType(output.mediaType)
  }

  var outputOrientation: CameraOrientation {
    get {
      return CameraOrientation(output.outputOrientation)
    }
    set {
      output.outputOrientation = newValue.toVisionCamera()
    }
  }

  var currentResolution: Size? {
    return output.currentResolution.map { Size($0) }
  }

  func setOnDepthFrameCallback(onDepthFrame: (any Callback<(any HybridDepthSpec), Bool>)?) throws {
    guard nativeThread.isCurrent else {
      throw RuntimeError("setOnDepthFrameCallback(...) must be called on the DepthFrameOutput's `thread`!")
    }
    self.onDepthFrame = onDepthFrame
  }

  func setOnDepthFrameDroppedCallback(onDepthFrameDropped: (any Callback<(FrameDroppedReason), Void>)?) throws {
    self.onDepthFrameDropped.value = onDepthFrameDropped
  }

  private func handle(_ depth: VisionCamera::Depth) {
    #if NITRO_DEBUG
      assert(nativeThread.isCurrent, "The DepthFrameOutput delivered a Depth outside of its `thread`!")
    #endif
    guard let onDepthFrame else {
      return
    }
    do {
      _ = try onDepthFrame.callSync(HybridDepth(depth: depth))
    } catch {
      GlobalErrorHandler.reportError(source: .jsCallback, error: error)
    }
  }
}
