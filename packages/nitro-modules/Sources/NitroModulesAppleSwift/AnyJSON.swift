//
//  AnyJSON.swift
//  NitroModules
//
//  Created by Marc Rousavy on 02.10.26.
//

import Foundation
import NitroModulesCxx

@_expose(Cxx)
public struct AnyJSON {
  private let data: Data
  
  public init(bytes: UnsafeMutablePointer<UInt8>, length: Int) {
    self.data = Data(bytes: bytes, count: length)
  }
  
  public init<T: Encodable>(encoding value: T) throws {
    // TODO: Optimize JSONEncoder via its options
    self.data = try JSONEncoder().encode(value)
  }
  
  public func decode<T: Decodable>() throws -> T {
    // TODO: Optimize JSONDecoder via its options
    return try JSONDecoder().decode(T.self, from: data)
  }
}
