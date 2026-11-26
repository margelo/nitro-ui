internal import AVFoundation
internal import Foundation
internal import NitroModules
internal import UniformTypeIdentifiers
internal import VisionCamera

final class HybridCameraVideoOutput: HybridCameraVideoOutputSpec, NativeCameraOutputProvider {
  private enum Backing {
    case movieFile(VisionCamera::MovieFileVideoOutput)
    case frames(VisionCamera::VideoFrameOutput)
  }

  private let backing: Backing
  private let output: any VisionCamera::VideoOutput
  private let fileType: RecorderFileType

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  init(options: VideoOutputOptions) throws {
    let fileType = options.fileType ?? .mov
    self.fileType = fileType
    if options.enablePersistentRecorder == true {
      // AVCaptureMovieFileOutput cannot keep recording while the Camera device changes.
      let output = VisionCamera::VideoFrameOutput(
        options: try options.toVisionCamera(), fileType: fileType.toVisionCamera())
      self.backing = .frames(output)
      self.output = output
    } else {
      let output = VisionCamera::MovieFileVideoOutput(options: try options.toVisionCamera())
      self.backing = .movieFile(output)
      self.output = output
    }
    try super.init()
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

  private var isConnected: Bool {
    switch backing {
    case .movieFile(let output):
      return output.output.connection(with: .video) != nil
    case .frames(let output):
      return output.output.connection(with: .video) != nil
    }
  }

  private var availableVideoCodecs: [AVVideoCodecType] {
    switch backing {
    case .movieFile(let output):
      return output.output.availableVideoCodecTypes
    case .frames(let output):
      return output.output.availableVideoCodecTypesForAssetWriter(writingTo: fileType.toAVFileType())
    }
  }

  func getSupportedVideoCodecs() throws -> [VideoCodec] {
    guard isConnected else {
      throw RuntimeError(
        "Cannot call `getSupportedVideoCodecs()` when VideoOutput is not yet connected to the CameraSession!")
    }
    return availableVideoCodecs.map { VideoCodec(avCodec: $0) }
  }

  func setOutputSettings(settings: VideoOutputSettings) throws -> any Promise<Void> {
    let output = self.output
    return .async {
      if case .movieFile = self.backing, !self.isConnected {
        throw Self.notConnectedForSettingsError
      }
      guard let codec = settings.codec else {
        return
      }
      do {
        try await output.setVideoCodec(try codec.toAVVideoCodecType())
      } catch VisionCamera::RecordingError.outputNotConnected {
        throw Self.notConnectedForSettingsError
      } catch VisionCamera::RecordingError.unsupportedCodec {
        switch self.backing {
        case .movieFile:
          throw RuntimeError(
            "Video codec \(codec.stringValue) is not supported by this device! "
              + "Supported codecs: \(self.availableVideoCodecs.map(\.rawValue))")
        case .frames:
          throw RuntimeError("VideoOutput does not support the codec \"\(codec.stringValue)\"!")
        }
      } catch VisionCamera::RecordingError.proResBitRateUnsupported {
        throw RuntimeError("Cannot set bit-rate when recording in a RAW codec! (\(codec.stringValue))")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  func createRecorder(settings: RecorderSettings) throws -> any Promise<any HybridRecorderSpec> {
    let output = self.output
    return .async {
      do {
        var recorderSettings = try settings.toVisionCamera()
        if recorderSettings.fileURL == nil, let temporaryFileType = self.temporaryFileType {
          recorderSettings.fileURL = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, conformingTo: temporaryFileType)
        }
        let recorder = try await output.makeRecorder(settings: recorderSettings)
        return try HybridRecorder(recorder: recorder)
      } catch VisionCamera::RecordingError.outputNotConnected {
        throw RuntimeError("VideoOutput is not yet connected to the CameraSession!")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  // TODO: Pass `fileType` to MovieFileVideoOutput once VisionCamera's initializer accepts one, and delete this.
  //       It names its temporary files ".mov" for every file type.
  private var temporaryFileType: UTType? {
    guard case .movieFile = backing, fileType != .mov else {
      return nil
    }
    return fileType.toUTType()
  }

  private static var notConnectedForSettingsError: RuntimeError {
    return RuntimeError("Cannot set output settings when VideoOutput is not yet connected to the CameraSession!")
  }
}
