//
//  StringUtils.swift
//  NitroModules
//

import Foundation
import NitroModulesAppleCxx
import SimdUTF

public final class StringUtils {
  private init() {}

  /// Copies valid UTF-8 without transcoding. The caller supplies its ASCII classification.
  private static func fromValidUTF8(
    _ bytes: UnsafePointer<UInt8>?, _ count: Int, isKnownASCII: Bool = false
  ) -> String {
    let buffer = UnsafeBufferPointer(start: bytes, count: count)
    // The standard initializer has less overhead for short ASCII buffers.
    if isKnownASCII && count <= 128 {
      return String(decoding: buffer, as: UTF8.self)
    }
    if #available(iOS 26.0, macOS 26.0, *) {
      return String(
        copying: UTF8Span(unchecked: Span(_unsafeElements: buffer), isKnownASCII: isKnownASCII))
    }
    return String(decoding: buffer, as: UTF8.self)
  }

  /// Transcodes counted UTF-16 into Swift's UTF-8 storage, repairing unpaired surrogates.
  private static func fromUTF16(_ units: UnsafePointer<UInt16>?, _ count: Int) -> String {
    guard count != 0 else { return "" }
    // UTF-16 needs at most three UTF-8 bytes per unit, including replacement characters.
    if count <= 128 {
      // Keep short results eligible for Swift's inline String storage.
      return withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 384) { buffer in
        let written = simdutf_swift_utf16_to_utf8(units, count, buffer.baseAddress)
        return fromValidUTF8(buffer.baseAddress, written)
      }
    }
    return String(unsafeUninitializedCapacity: count * 3) { buffer in
      simdutf_swift_utf16_to_utf8(units, count, buffer.baseAddress)
    }
  }

  /// Appends counted ASCII, preserving embedded nulls.
  /// The pointer must cover `count` bytes and may be nil only when `count` is zero.
  public static func appendASCII(
    _ result: inout String, _ bytes: UnsafePointer<UInt8>?, _ count: Int
  ) {
    let chunk = fromValidUTF8(bytes, count, isKnownASCII: true)
    if result.isEmpty {
      result = chunk
    } else {
      result.append(chunk)
    }
  }

  /// Appends counted UTF-16, replacing unpaired surrogates with U+FFFD.
  /// The pointer must cover `count` units and may be nil only when `count` is zero.
  public static func appendUTF16(
    _ result: inout String, _ units: UnsafePointer<UInt16>?, _ count: Int
  ) {
    let chunk = fromUTF16(units, count)
    if result.isEmpty {
      result = chunk
    } else {
      result.append(chunk)
    }
  }

  /// Calls the consumer exactly once with borrowed ASCII, UTF-8, or UTF-16.
  /// The consumer must finish using the buffer before its call returns.
  public static func withJSIStringData(
    _ value: String, _ consumer: margelo.nitro.StringBufferConsumer
  ) {
    if value.isEmpty {
      consumer.call(nil, 0, .ascii)
      return
    }
    if !value.isContiguousUTF8 {
      let foreign = value as CFString
      let count = CFStringGetLength(foreign)
      if let units = CFStringGetCharactersPtr(foreign) {
        withExtendedLifetime(foreign) {
          sendUTF16(units, count, consumer)
        }
      } else {
        // Opaque NSString subclasses require a copy. Repair this owned buffer in place.
        withUnsafeTemporaryAllocation(of: UInt16.self, capacity: count) { output in
          CFStringGetCharacters(foreign, CFRange(location: 0, length: count), output.baseAddress!)
          if consumer.canCreateUTF16Directly() {
            simdutf_swift_repair_utf16(output.baseAddress, count, output.baseAddress)
            consumer.call(output.baseAddress, count, .utf16)
          } else {
            sendUTF16(output.baseAddress!, count, consumer)
          }
        }
      }
      return
    }
    if #available(iOS 26.0, macOS 26.0, *) {
      let utf8 = value.utf8Span
      utf8.span.withUnsafeBufferPointer { bytes in
        if utf8.isKnownASCII {
          consumer.call(bytes.baseAddress, bytes.count, .ascii)
        } else if consumer.canCreateUTF16Directly() {
          // Transcode Swift's valid UTF-8 once; JSI copies the resulting UTF-16 directly.
          withUnsafeTemporaryAllocation(of: UInt16.self, capacity: bytes.count) { output in
            let count = simdutf_swift_valid_utf8_to_utf16(
              bytes.baseAddress, bytes.count, output.baseAddress)
            consumer.call(output.baseAddress, count, .utf16)
          }
        } else {
          consumer.call(bytes.baseAddress, bytes.count, .utf8)
        }
      }
    } else {
      var copy = value
      copy.withUTF8 { bytes in
        consumer.call(bytes.baseAddress, bytes.count, .utf8)
      }
    }
  }

  private static func sendUTF16(
    _ units: UnsafePointer<UInt16>, _ count: Int, _ consumer: margelo.nitro.StringBufferConsumer
  ) {
    guard consumer.canCreateUTF16Directly() else {
      var native = fromUTF16(units, count)
      native.withUTF8 { bytes in consumer.call(bytes.baseAddress, bytes.count, .utf8) }
      return
    }
    if simdutf_swift_validate_utf16(units, count) {
      consumer.call(units, count, .utf16)
      return
    }
    // Foundation owns the borrowed buffer, so repair into separate storage.
    withUnsafeTemporaryAllocation(of: UInt16.self, capacity: count) { output in
      simdutf_swift_repair_utf16(units, count, output.baseAddress)
      consumer.call(output.baseAddress, count, .utf16)
    }
  }
}
