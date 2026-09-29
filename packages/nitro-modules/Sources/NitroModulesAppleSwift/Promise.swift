//
//  Promise.swift
//  NitroModules
//
//  Created by Marc Rousavy on 15.08.24.
//

import Foundation

public protocol Promise<T> {
  associatedtype T
  
  func resolve(result: T)
  func reject(error: Error)
  
  func addOnResolvedListener(_: @escaping (T) -> Void)
  func addOnRejectedListener(_: @escaping (Error) -> Void)
}

public extension Promise where T == Void {
  func resolve() {
    self.resolve(result: ())
  }
  func addOnResolvedListener(_ listener: @escaping () -> Void) {
    self.addOnResolvedListener { _ in listener() }
  }
}

/// Extensions to support await syntax.
extension Promise {
  /**
   * Asynchronously await the result of the Promise.
   * If the Promise is already resolved/rejected, this will continue immediately,
   * otherwise it will asynchronously wait for a result or throw on a rejection.
   */
  public func `await`() async throws -> T {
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
