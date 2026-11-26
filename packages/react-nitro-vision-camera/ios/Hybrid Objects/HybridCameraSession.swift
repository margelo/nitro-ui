internal import NitroModules
internal import VisionCamera

final class HybridCameraSession: HybridCameraSessionSpec {
  private let session: VisionCamera::CameraSession
  private let observations = ObservationStore()

  init(session: VisionCamera::CameraSession) throws {
    self.session = session
    try super.init()
  }

  var isRunning: Bool {
    return session.isRunning
  }

  func configure(
    connections: [CameraSessionConnection], config: CameraSessionConfiguration?
  ) throws -> any Promise<[any HybridCameraControllerSpec]> {
    let session = self.session
    return .async {
      do {
        let controllers = try await session.configure(
          try connections.map { try $0.toVisionCamera() },
          configuration: config?.toVisionCamera() ?? VisionCamera::CameraSessionConfiguration())
        return try controllers.map { try HybridCameraController(controller: $0) }
      } catch VisionCamera::ConfigurationError.multipleInputsRequireMultiCam {
        throw RuntimeError(
          "Cannot add multiple inputs (\(connections)) to a single-cam CameraSession! "
            + "Create your CameraSession as a multi-cam session (`enableMultiCamSupport = true`) to add multiple camera inputs.")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  func start() throws -> any Promise<Void> {
    let session = self.session
    return .async {
      await session.start()
    }
  }

  func stop() throws -> any Promise<Void> {
    let session = self.session
    return .async {
      await session.stop()
    }
  }

  func addOnStartedListener(onStarted: any Callback<(), Void>) throws -> ListenerSubscription {
    return observations.add(
      session.observeStarted {
        onStarted.callAndForget()
      })
  }

  func addOnStoppedListener(onStopped: any Callback<(), Void>) throws -> ListenerSubscription {
    return observations.add(
      session.observeStopped {
        onStopped.callAndForget()
      })
  }

  func addOnErrorListener(onError: any Callback<(any Error), Void>) throws -> ListenerSubscription {
    return observations.add(
      session.observeErrors { error in
        onError.callAndForget(error.toRuntimeError())
      })
  }

  func addOnInterruptionStartedListener(
    onInterruptionStarted: any Callback<(InterruptionReason), Void>
  ) throws -> ListenerSubscription {
    return observations.add(
      session.observeInterruptionStarted { reason in
        onInterruptionStarted.callAndForget(InterruptionReason(reason))
      })
  }

  func addOnInterruptionEndedListener(
    onInterruptionEnded: any Callback<(), Void>
  ) throws -> ListenerSubscription {
    return observations.add(
      session.observeInterruptionEnded {
        onInterruptionEnded.callAndForget()
      })
  }
}
