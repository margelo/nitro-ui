internal import Foundation
internal import NitroModulesAppleSwift
internal import OSLog

final class HybridLogger: HybridLoggerSpec {
  private let logger = Logger(
    subsystem: Bundle.main.bundleIdentifier ?? "com.margelo.nitro",
    category: "JavaScript"
  )

  func debug(message: String) throws {
    logger.debug("\(message, privacy: .public)")
  }

  func info(message: String) throws {
    logger.info("\(message, privacy: .public)")
  }

  func warn(message: String) throws {
    logger.warning("\(message, privacy: .public)")
  }

  func error(message: String) throws {
    logger.error("\(message, privacy: .public)")
  }
}
