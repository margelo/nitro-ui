// The Hermes code is in nitro-hermes-apple's prebuilt libraries. Xcode doesn't apply SwiftPM's configuration
// conditions to linker settings it passes to the app, so this file asks the linker for the library instead.
// SwiftPM defines NITRO_HERMES_DEBUG for exactly the configurations it builds these headers as debug.
// TODO: Use .linkedLibrary with .when(configuration:) in Package.prebuilt.swift and remove this file once
// Xcode ships a fix for https://github.com/swiftlang/swift-build/issues/2033.
#ifdef NITRO_HERMES_DEBUG
__asm__(".linker_option \"-lHermesDebug\"");
#else
__asm__(".linker_option \"-lHermesRelease\"");
#endif
