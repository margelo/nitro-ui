// TODO: Call the setters directly once VisionCamera's handler setters (`setFrameHandler(_:)` and the like) are synchronous.
/// Installs a handler on a VisionCamera output. Each output installs its handlers once, when it is created.
func installHandler(_ install: @escaping @Sendable () async -> Void) {
  Task {
    await install()
  }
}
