internal import Darwin
internal import Foundation
internal import NitroModulesAppleSwift

final class HybridPerformance: HybridPerformanceSpec {
  private let monotonicOrigin: UInt64
  let timeOrigin: Double

  override init() {
    monotonicOrigin = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW)
    timeOrigin = Date().timeIntervalSince1970 * 1_000
    super.init()
  }

  func now() throws -> Double {
    let elapsedNanoseconds = clock_gettime_nsec_np(CLOCK_MONOTONIC_RAW) - monotonicOrigin
    return Double(elapsedNanoseconds) / 1_000_000
  }
}
