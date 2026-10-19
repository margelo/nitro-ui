//
//  Promise.swift
//  NitroModules
//
//  Created by Marc Rousavy on 15.08.24.
//

/**
 * Represents a JS `Promise`.
 *
 * Users should initialize specializations of the C++ `Promise<T>`
 * that conform to this Swift `Promise<T>` protocol.
 *
 * The recommended API to create Promises is via `.async { ... }`.
 */
public protocol Promise<T>: Sendable {
  associatedtype T
  
  func resolve(result: T)
  func reject(error: Error)
  
  /// Runs on the resolving thread, or immediately if already resolved.
  func addOnResolvedListener(_: @escaping @Sendable (T) -> Void)
  /// Runs on the rejecting thread, or immediately if already rejected.
  func addOnRejectedListener(_: @escaping @Sendable (Error) -> Void)
}

/**
 * A C++ Promise specialization imported with its conformance owned by Nitro core.
 * Generated Swift extensions provide the adapter witnesses. Public operations
 * live in core so importing several generated modules does not duplicate them.
 */
public protocol CxxPromise<T>: Promise {
  func __nitroResolve(result: T)
  func __nitroReject(error: Error)
  func __nitroAddOnResolvedListener(_: @escaping @Sendable (T) -> Void)
  func __nitroAddOnRejectedListener(_: @escaping @Sendable (Error) -> Void)
}

public extension CxxPromise {
  @inlinable
  func resolve(result: T) {
    __nitroResolve(result: result)
  }
  @inlinable
  func reject(error: Error) {
    __nitroReject(error: error)
  }
  @inlinable
  func addOnResolvedListener(_ listener: @escaping @Sendable (T) -> Void) {
    __nitroAddOnResolvedListener(listener)
  }
  @inlinable
  func addOnRejectedListener(_ listener: @escaping @Sendable (Error) -> Void) {
    __nitroAddOnRejectedListener(listener)
  }
}

public extension Promise where T == Void {
  func resolve() {
    self.resolve(result: ())
  }
  func addOnResolvedListener(_ listener: @escaping @Sendable () -> Void) {
    self.addOnResolvedListener { _ in listener() }
  }
}

public extension Promise {
  /**
   * Asynchronously await the result of the Promise.
   * If the Promise is already resolved/rejected, this will continue immediately,
   * otherwise it will asynchronously wait for a result or throw on a rejection.
   */
  func `await`() async throws -> T {
    return try await withUnsafeThrowingContinuation { continuation in
      self.addOnResolvedListener { result in
        continuation.resume(returning: result)
      }
      self.addOnRejectedListener { error in
        continuation.resume(throwing: error)
      }
    }
  }
}
