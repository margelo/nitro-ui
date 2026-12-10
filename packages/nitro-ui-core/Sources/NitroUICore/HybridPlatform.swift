internal import NitroModules

final class HybridPlatform: HybridPlatformSpec {
  static var OS: PlatformOS {
    #if targetEnvironment(macCatalyst)
    .macos
    #else
    .ios
    #endif
  }
}
