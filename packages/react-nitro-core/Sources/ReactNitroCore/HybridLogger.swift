internal import Foundation
internal import NitroModulesAppleSwift
internal import OSLog

final class HybridLogger: HybridLoggerSpec {
  private static let logger = Logger(
    subsystem: Bundle.main.bundleIdentifier ?? "com.margelo.nitro",
    category: "JavaScript"
  )

  static func debug(message: String) throws {
    logger.debug("\(message, privacy: .public)")
  }

  static func info(message: String) throws {
    logger.info("\(message, privacy: .public)")
  }

  static func warn(message: String) throws {
    logger.warning("\(message, privacy: .public)")
  }

  static func error(message: String) throws {
    logger.error("\(message, privacy: .public)")
  }
}
