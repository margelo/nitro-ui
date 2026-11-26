internal import Dispatch
internal import NitroModules
internal import NitroModulesCxx
internal import VisionCamera

final class HybridCameraOutputSynchronizer: HybridCameraOutputSynchronizerSpec {
  private let synchronizer: VisionCamera::OutputSynchronizer
  private let nativeThread: HybridNativeThread
  /// Only read and written on the synchronizer's thread.
  private var onFrames: (any Callback<([Variant__any_HybridFrameSpec___any_HybridDepthSpec_]), Bool>)?
  private let onFrameDropped = Locked<(any Callback<(MediaType, FrameDroppedReason), Void>)?>(nil)
  let outputs: [any HybridCameraOutputSpec]

  var thread: any HybridNativeThreadSpec {
    return nativeThread
  }

  init(outputs: [any HybridCameraOutputSpec]) throws {
    guard outputs.count >= 2 else {
      throw RuntimeError("Cannot create CameraOutputSynchronizer with less than 2 outputs!")
    }
    self.outputs = outputs
    let synchronizer = try Self.makeSynchronizer(outputs: outputs)
    self.synchronizer = synchronizer
    // TODO: Use the OutputSynchronizer's own queue as `thread` once VisionCamera exposes it,
    //       then delete this queue and the `queue.sync` hand-over in `handle(_:)`.
    self.nativeThread = try HybridNativeThread(
      queue: DispatchQueue(label: "com.margelo.camera.synchronizer.frames", qos: .userInteractive))
    try super.init()
    installHandler { [weak self] in
      await synchronizer.setFrameHandler { [weak self] frames in
        self?.handle(frames)
      }
      await synchronizer.setFrameDropHandler { [weak self] drop in
        self?.onFrameDropped.value?.callAndForget(MediaType(drop.mediaType), FrameDroppedReason(drop.reason))
      }
    }
  }

  func setOnFramesCallback(
    onFrames: (any Callback<([Variant__any_HybridFrameSpec___any_HybridDepthSpec_]), Bool>)?
  ) throws {
    guard nativeThread.isCurrent else {
      throw RuntimeError("setOnFramesCallback(...) must be called on the CameraOutputSynchronizer's `thread`!")
    }
    self.onFrames = onFrames
  }

  func setOnFrameDroppedCallback(
    onFrameDropped: (any Callback<(MediaType, FrameDroppedReason), Void>)?
  ) throws {
    self.onFrameDropped.value = onFrameDropped
  }

  private func handle(_ frames: [VisionCamera::SynchronizedFrame]) {
    nativeThread.queue.sync {
      #if NITRO_DEBUG
        assert(nativeThread.isCurrent, "The CameraOutputSynchronizer delivered Frames outside of its `thread`!")
      #endif
      guard let onFrames else {
        return
      }
      do {
        _ = try onFrames.callSync(try frames.compactMap { try $0.toHybrid() })
      } catch {
        GlobalErrorHandler.reportError(source: .jsCallback, error: error)
      }
    }
  }

  private static func makeSynchronizer(
    outputs: [any HybridCameraOutputSpec]
  ) throws -> VisionCamera::OutputSynchronizer {
    do {
      return try VisionCamera::OutputSynchronizer(outputs: try outputs.map { try $0.toVisionCamera() })
    } catch VisionCamera::CaptureError.unsupportedSynchronizedOutput(let index) {
      throw RuntimeError("Output \(outputs[index]) is not of type `NativeCameraOutput`!")
    } catch VisionCamera::CaptureError.synchronizedOutputNotConnected {
      throw RuntimeError(
        "Cannot create CameraOutputSynchronizer when not all of the given outputs are connected to the Camera!")
    } catch {
      throw error.toRuntimeError()
    }
  }
}

extension VisionCamera::SynchronizedFrame {
  fileprivate func toHybrid() throws -> Variant__any_HybridFrameSpec___any_HybridDepthSpec_? {
    switch self {
    case .frame(let frame):
      return .first(try HybridFrame(frame: frame))
    case .depth(let depth):
      return .second(HybridDepth(depth: depth))
    case .audio, .metadata:
      return nil
    }
  }
}
