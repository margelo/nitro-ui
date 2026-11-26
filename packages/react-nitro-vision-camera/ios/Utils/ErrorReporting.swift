internal import NitroModules
internal import NitroModulesCxx

/// Runs work inside a VisionCamera callback that has no caller to throw to.
func reportingErrors(_ body: () throws -> Void) {
  do {
    try body()
  } catch {
    GlobalErrorHandler.reportError(source: .nativeCallback, error: error)
  }
}
