internal import Darwin
internal import Foundation
internal import NitroModules

final class HybridPerformance: HybridPerformanceSpec {
  private let monotonicOrigin: UInt64
  let timeOrigin: Double

  override init() throws {
    monotonicOrigin = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW)
    timeOrigin = Date().timeIntervalSince1970 * 1_000
    try super.init()
  }

  func now() throws -> Double {
    let elapsedNanoseconds = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW) - monotonicOrigin
    return Double(elapsedNanoseconds) / 1_000_000
  }
}
