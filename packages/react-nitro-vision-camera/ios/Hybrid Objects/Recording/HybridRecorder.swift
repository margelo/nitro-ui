internal import CoreMedia
internal import Foundation
internal import NitroModules
internal import VisionCamera

final class HybridRecorder: HybridRecorderSpec {
  private let recorder: any VisionCamera::Recorder

  init(recorder: any VisionCamera::Recorder) throws {
    self.recorder = recorder
    try super.init()
  }

  private var status: VisionCamera::RecordingStatus? {
    let recorder = self.recorder
    return try? runBlocking { try await recorder.status() }
  }

  var isRecording: Bool {
    return status?.isRecording ?? false
  }

  var isPaused: Bool {
    return status?.isPaused ?? false
  }

  var recordedDuration: Double {
    guard let status, status.isRecording, status.duration.isNumeric else {
      return 0
    }
    return status.duration.seconds
  }

  var recordedFileSize: Double {
    return Double(status?.fileSize ?? 0)
  }

  var filePath: String {
    return recorder.fileURL.path
  }

  func startRecording(
    onRecordingFinished: any Callback<(String, RecordingFinishedReason), Void>,
    onRecordingError: any Callback<(any Error), Void>,
    onRecordingPaused: (any Callback<(), Void>)?,
    onRecordingResumed: (any Callback<(), Void>)?
  ) throws -> any Promise<Void> {
    let recorder = self.recorder
    return .async {
      try await Self.mappingErrors {
        try await recorder.start(
          onFinished: { result in
            onRecordingFinished.callAndForget(result.fileURL.path, RecordingFinishedReason(result.reason))
          },
          onError: { error in
            onRecordingError.callAndForget(error.toRuntimeError())
          },
          onPaused: onRecordingPaused.map { callback in { callback.callAndForget() } },
          onResumed: onRecordingResumed.map { callback in { callback.callAndForget() } })
      }
    }
  }

  func stopRecording() throws -> any Promise<Void> {
    let recorder = self.recorder
    return .async {
      await recorder.stop()
    }
  }

  func pauseRecording() throws -> any Promise<Void> {
    let recorder = self.recorder
    return .async {
      try await Self.mappingErrors { try await recorder.pause() }
    }
  }

  func resumeRecording() throws -> any Promise<Void> {
    let recorder = self.recorder
    return .async {
      try await Self.mappingErrors { try await recorder.resume() }
    }
  }

  func cancelRecording() throws -> any Promise<Void> {
    let recorder = self.recorder
    return .async {
      try await Self.mappingErrors { try await recorder.cancel() }
    }
  }

  private static func mappingErrors<T>(_ body: () async throws -> T) async throws -> T {
    do {
      return try await body()
    } catch VisionCamera::RecordingError.outputNotConnected {
      throw RuntimeError("VideoOutput is not yet connected to the CameraSession!")
    } catch {
      throw error.toRuntimeError()
    }
  }
}
