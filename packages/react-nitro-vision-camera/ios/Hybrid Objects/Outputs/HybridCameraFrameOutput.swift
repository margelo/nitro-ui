internal import AVFoundation
internal import NitroModules
internal import NitroModulesCxx
internal import VisionCamera

final class HybridCameraFrameOutput: HybridCameraFrameOutputSpec, NativeCameraOutputProvider {
  private let output: VisionCamera::FrameOutput
  private let nativeThread: HybridNativeThread
  /// Only read and written on the output's thread.
  private var onFrame: (any Callback<(any HybridFrameSpec), Bool>)?
  private let onFrameDropped = Locked<(any Callback<(FrameDroppedReason), Void>)?>(nil)

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  var thread: any HybridNativeThreadSpec {
    return nativeThread
  }

  init(options: FrameOutputOptions) throws {
    let output = VisionCamera::FrameOutput(options: options.toVisionCamera())
    // TODO: Take the queue from the FrameOutput once VisionCamera exposes the queue it calls its handlers on.
    guard let queue = output.output.sampleBufferCallbackQueue else {
      throw RuntimeError("The FrameOutput does not have a sample buffer callback queue!")
    }
    self.output = output
    self.nativeThread = try HybridNativeThread(queue: queue)
    try super.init()
    installHandler { [weak self] in
      await output.setFrameHandler { [weak self] frame in
        self?.handle(frame)
      }
      await output.setFrameDropHandler { [weak self] reason in
        self?.onFrameDropped.value?.callAndForget(FrameDroppedReason(reason))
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

  func setOnFrameCallback(onFrame: (any Callback<(any HybridFrameSpec), Bool>)?) throws {
    guard nativeThread.isCurrent else {
      throw RuntimeError("setOnFrameCallback(...) must be called on the FrameOutput's `thread`!")
    }
    self.onFrame = onFrame
  }

  func setOnFrameDroppedCallback(onFrameDropped: (any Callback<(FrameDroppedReason), Void>)?) throws {
    self.onFrameDropped.value = onFrameDropped
  }

  private func handle(_ frame: VisionCamera::Frame) {
    #if NITRO_DEBUG
      assert(nativeThread.isCurrent, "The FrameOutput delivered a Frame outside of its `thread`!")
    #endif
    guard let onFrame else {
      return
    }
    do {
      _ = try onFrame.callSync(try HybridFrame(frame: frame))
    } catch {
      GlobalErrorHandler.reportError(source: .jsCallback, error: error)
    }
  }
}
