//
//  RuntimeError.swift
//  NitroModules
//
//  Created by Marc Rousavy on 17.07.24.
//

public import CxxStdlib
public import Foundation
internal import NitroModulesAppleCxx
internal import NitroModulesCxx

/// Represents an error that occurred at any point during the application's runtime.
///
/// Throw this error in Nitro Modules to provide clear and concise error messages to JS.
public struct RuntimeError: LocalizedError, CustomStringConvertible {
  fileprivate let cppError: std.exception_ptr
  private let nativeStack: margelo.nitro.StackTrace

  /// The message describing this error.
  public var message: String {
    return String(margelo.nitro.getExceptionMessage(cppError))
  }

  /// The original native error's name.
  public var name: String {
    return String(margelo.nitro.getExceptionName(cppError))
  }

  /// Native frames and any JavaScript/async callers captured with this error.
  public var stack: String {
    return String(margelo.nitro.getExceptionStackString(cppError, nativeStack))
  }

  /// Whether the native stack was captured at construction or at a language bridge.
  public var stackOrigin: String {
    switch nativeStack.getOrigin() {
    case .Construction: return "construction"
    case .Bridge: return "bridge"
    @unknown default: return "bridge"
    }
  }

  /// The original error that caused this error, if provided.
  public var cause: (any Swift.Error)? {
    let cause = margelo.nitro.getExceptionCause(cppError)
    guard margelo.nitro.hasException(cause) else { return nil }
    return RuntimeError.from(cppError: cause)
  }

  public var description: String {
    return message
  }

  public var errorDescription: String? {
    return description
  }

  /**
   * Creates a new `RuntimeError` with the given `message`.
   */
  public init(_ message: String, cause: (any Swift.Error)? = nil) {
    let cppCause = cause?.toCpp() ?? std.exception_ptr()
    cppError = margelo.nitro.makeException(std.string(message), cppCause)
    nativeStack = margelo.nitro.getExceptionStackTrace(cppError)
  }

  private init(cppError: std.exception_ptr) {
    self.cppError = cppError
    nativeStack = margelo.nitro.getExceptionStackTrace(cppError)
  }

  /**
   * Restores an original Swift error, or adapts a C++ exception without replacing it.
   */
  public static func from(cppError: std.exception_ptr) -> any Swift.Error {
    if let pointer = margelo.nitro.getSwiftError(cppError) {
      return withExtendedLifetime(cppError) {
        Unmanaged<SwiftErrorBox>.fromOpaque(pointer).takeUnretainedValue().error
      }
    }
    return RuntimeError(cppError: cppError)
  }
}

private final class SwiftErrorBox {
  let error: any Swift.Error

  init(_ error: any Swift.Error) {
    self.error = error
  }
}

extension Swift.Error {
  /**
   * Converts this `Error` to a C++ `std::exception`.
   */
  public func toCpp() -> std.exception_ptr {
    var seenErrors = Set<ObjectIdentifier>()
    return toCpp(seenErrors: &seenErrors, depth: 0)
  }

  private func toCpp(seenErrors: inout Set<ObjectIdentifier>, depth: Int) -> std.exception_ptr {
    if let error = self as? RuntimeError {
      return error.cppError
    }
    var cause = std.exception_ptr()
    // Only inspect actual NSError instances. Bridging arbitrary Swift errors to
    // NSError can evaluate their descriptions before the message is requested.
    if depth < 32, type(of: self) is NSError.Type {
      let error = self as NSError
      seenErrors.insert(ObjectIdentifier(error))
      if let underlying = error.userInfo[NSUnderlyingErrorKey] as? any Swift.Error {
        let isCycle =
          type(of: underlying) is NSError.Type
          && seenErrors.contains(ObjectIdentifier(underlying as NSError))
        if !isCycle {
          cause = underlying.toCpp(seenErrors: &seenErrors, depth: depth + 1)
        }
      }
    }
    let box = SwiftErrorBox(self)
    return margelo.nitro.makeSwiftException(
      Unmanaged.passRetained(box).toOpaque(),
      { pointer in
        Unmanaged<SwiftErrorBox>.fromOpaque(pointer).release()
      },
      .init { pointer in
        // std::function does not preserve the parameter's nonnull annotation.
        let error = Unmanaged<SwiftErrorBox>.fromOpaque(pointer!).takeUnretainedValue().error
        return std.string(error.localizedDescription)
      },
      std.string(String(reflecting: type(of: self))),
      cause
    )
  }
}
