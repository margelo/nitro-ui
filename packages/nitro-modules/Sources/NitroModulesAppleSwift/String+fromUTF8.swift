//
//  String+fromUTF8.swift
//  NitroModules
//

// Swift's C++ std::string constructor uses c_str(), which truncates embedded nulls.
public func stringFromUTF8(_ bytes: UnsafePointer<UInt8>, _ count: Int) -> String {
  return String(decoding: UnsafeBufferPointer(start: bytes, count: count), as: UTF8.self)
}
