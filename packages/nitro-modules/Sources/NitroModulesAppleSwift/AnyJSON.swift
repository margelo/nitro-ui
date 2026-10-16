//
//  AnyJSON.swift
//  NitroModules
//
//  Created by Marc Rousavy on 02.10.26.
//

internal import CxxStdlib
public import Foundation
public import NitroModulesAppleCxx

/**
 * Any JSON value, stored as its UTF-8 encoded JSON text.
 */
public typealias AnyJSON = margelo.nitro.AnyJSON

public extension AnyJSON {
  /// Creates a JSON value from already encoded UTF-8 JSON data.
  /// The data is copied without validating or re-encoding it.
  init(data: Data) {
    self.init()
    if data.isEmpty {
      return
    }
    self.stringRepresentation = data.withUnsafeBytes { (bytes: UnsafeRawBufferPointer) -> std.string in
      let chars = bytes.baseAddress!.assumingMemoryBound(to: CChar.self)
      return std.string(chars, bytes.count)
    }
  }

  init<T: Encodable>(encoding value: T) throws {
    // TODO: Optimize JSONEncoder via its options
    self.init(data: try JSONEncoder().encode(value))
  }

  func decode<T: Decodable>() throws -> T {
    // TODO: Optimize JSONDecoder via its options
    let data = Data(bytes: stringRepresentation.__dataUnsafe(), count: stringRepresentation.size())
    return try JSONDecoder().decode(T.self, from: data)
  }
}

extension AnyJSON: @unchecked Sendable {}
