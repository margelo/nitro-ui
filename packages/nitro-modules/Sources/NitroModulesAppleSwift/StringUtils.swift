//
//  StringUtils.swift
//  NitroModules
//

import Foundation
import NitroModulesAppleCxx

public final class StringUtils {
  private init() {}

  /// Copies counted UTF-8, preserving nulls and repairing malformed sequences.
  private static func fromUTF8(_ bytes: UnsafePointer<UInt8>?, _ count: Int) -> String {
    String(decoding: UnsafeBufferPointer(start: bytes, count: count), as: UTF8.self)
  }

  /// Copies counted UTF-16, replacing unpaired surrogates with U+FFFD.
  /// The pointer must cover `count` units and may be nil only when `count` is zero.
  private static func fromUTF16(_ units: UnsafePointer<UInt16>?, _ count: Int) -> String {
    guard count != 0 else { return "" }
    // At most three UTF-8 bytes per UTF-16 unit, including replacement characters.
    if count <= 128 {
      return withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 384) { buffer in
        let written = writeUTF8(units!, count, buffer.baseAddress!)
        return fromUTF8(buffer.baseAddress, written)
      }
    }
    return String(unsafeUninitializedCapacity: count * 3) { buffer in
      writeUTF8(units!, count, buffer.baseAddress!)
    }
  }

  public static func appendASCII(
    _ result: inout String, _ bytes: UnsafePointer<UInt8>?, _ count: Int
  ) {
    let chunk: String
    // The standard initializer has less overhead for short ASCII buffers.
    if #available(iOS 26.0, macOS 26.0, *), count > 128 {
      let buffer = UnsafeBufferPointer(start: bytes, count: count)
      chunk = String(
        copying: UTF8Span(unchecked: Span(_unsafeElements: buffer), isKnownASCII: true))
    } else {
      chunk = fromUTF8(bytes, count)
    }
    if result.isEmpty {
      result = chunk
    } else {
      result.append(chunk)
    }
  }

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

  @inline(__always)
  private static func writeUTF8(
    _ units: UnsafePointer<UInt16>, _ count: Int, _ output: UnsafeMutablePointer<UInt8>
  ) -> Int {
    var source = 0
    var destination = 0
    while source < count {
      var scalar = UInt32(units[source])
      source += 1
      if scalar >= 0xD800 && scalar <= 0xDBFF {
        if source < count && units[source] >= 0xDC00 && units[source] <= 0xDFFF {
          scalar = 0x10000 + ((scalar - 0xD800) << 10) + (UInt32(units[source]) - 0xDC00)
          source += 1
        } else {
          scalar = 0xFFFD
        }
      } else if scalar >= 0xDC00 && scalar <= 0xDFFF {
        scalar = 0xFFFD
      }
      if scalar < 0x80 {
        output[destination] = UInt8(scalar)
        destination += 1
        while count - source >= 8 {
          let wide = UnsafeRawPointer(units.advanced(by: source)).loadUnaligned(
            as: SIMD8<UInt16>.self)
          if wide.max() >= 128 { break }
          withUnsafeBytes(of: SIMD8<UInt8>(truncatingIfNeeded: wide)) { bytes in
            UnsafeMutableRawPointer(output.advanced(by: destination)).copyMemory(
              from: bytes.baseAddress!, byteCount: 8)
          }
          source += 8
          destination += 8
        }
      } else if scalar < 0x800 {
        output[destination] = UInt8(0xC0 | (scalar >> 6))
        output[destination + 1] = UInt8(0x80 | (scalar & 63))
        destination += 2
        #if _endian(little)
          while count - source >= 8 {
            let wide = UnsafeRawPointer(units.advanced(by: source)).loadUnaligned(
              as: SIMD8<UInt16>.self)
            if wide.min() < 0x80 || wide.max() >= 0x800 { break }
            let leading = (wide &>> 6) | SIMD8<UInt16>(repeating: 0xC0)
            let trailing = (wide & SIMD8<UInt16>(repeating: 63)) | SIMD8<UInt16>(repeating: 0x80)
            withUnsafeBytes(of: leading | (trailing &<< 8)) { bytes in
              UnsafeMutableRawPointer(output.advanced(by: destination)).copyMemory(
                from: bytes.baseAddress!, byteCount: 16)
            }
            source += 8
            destination += 16
          }
        #endif
      } else if scalar < 0x10000 {
        output[destination] = UInt8(0xE0 | (scalar >> 12))
        output[destination + 1] = UInt8(0x80 | ((scalar >> 6) & 63))
        output[destination + 2] = UInt8(0x80 | (scalar & 63))
        destination += 3
      } else {
        output[destination] = UInt8(0xF0 | (scalar >> 18))
        output[destination + 1] = UInt8(0x80 | ((scalar >> 12) & 63))
        output[destination + 2] = UInt8(0x80 | ((scalar >> 6) & 63))
        output[destination + 3] = UInt8(0x80 | (scalar & 63))
        destination += 4
      }
    }
    return destination
  }

  /// Passes borrowed ASCII, UTF-8, or UTF-16 to a synchronous consumer.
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
        // Some NSString subclasses expose no contiguous buffer.
        withUnsafeTemporaryAllocation(of: UInt16.self, capacity: count) { output in
          CFStringGetCharacters(foreign, CFRange(location: 0, length: count), output.baseAddress!)
          sendUTF16(output.baseAddress!, count, consumer)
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
          // Swift supplies validated UTF-8. Transcode once into temporary UTF-16
          // so JSI can copy it directly instead of running its UTF-8 decoder.
          withUnsafeTemporaryAllocation(of: UInt16.self, capacity: bytes.count) { output in
            let count = writeUTF16(bytes, output.baseAddress!)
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
    guard let firstInvalid = firstUnpairedSurrogate(units, count) else {
      consumer.call(units, count, .utf16)
      return
    }
    // Repair a copy: the borrowed Foundation buffer must remain unchanged.
    withUnsafeTemporaryAllocation(of: UInt16.self, capacity: count) { output in
      output.baseAddress!.initialize(from: units, count: count)
      var invalid: Int? = firstInvalid
      while let index = invalid {
        output[index] = 0xFFFD
        invalid = firstUnpairedSurrogate(output.baseAddress!, count, startingAt: index + 1)
      }
      consumer.call(output.baseAddress, count, .utf16)
    }
  }

  private static func firstUnpairedSurrogate(
    _ units: UnsafePointer<UInt16>, _ count: Int, startingAt start: Int = 0
  ) -> Int? {
    var index = start
    while index < count {
      let unit = units[index]
      index += 1
      if unit & 0xF800 != 0xD800 {
        while count - index >= 8 {
          let wide = UnsafeRawPointer(units.advanced(by: index)).loadUnaligned(
            as: SIMD8<UInt16>.self)
          // Zero lanes identify surrogate code units (0xD800 through 0xDFFF).
          let surrogate =
            (wide & SIMD8<UInt16>(repeating: 0xF800)) ^ SIMD8<UInt16>(repeating: 0xD800)
          if surrogate.min() == 0 { break }
          index += 8
        }
        continue
      }
      if unit > 0xDBFF || index == count { return index - 1 }
      let low = units[index]
      if low < 0xDC00 || low > 0xDFFF { return index - 1 }
      index += 1
    }
    return nil
  }

  // Input comes from String.utf8Span and is already valid UTF-8.
  @inline(__always)
  private static func writeUTF16(
    _ bytes: UnsafeBufferPointer<UInt8>, _ output: UnsafeMutablePointer<UInt16>
  ) -> Int {
    var source = 0
    var destination = 0
    while source < bytes.count {
      let first = UInt32(bytes[source])
      if first < 0x80 {
        output[destination] = UInt16(first)
        source += 1
        // Only probe a vector after another ASCII byte. Mixed text with short
        // ASCII runs avoids the vector setup in the common non-ASCII branch.
        if bytes.count - source >= 8 && bytes[source] < 0x80 {
          while bytes.count - source >= 8 {
            let narrow = UnsafeRawPointer(bytes.baseAddress!.advanced(by: source)).loadUnaligned(
              as: SIMD8<UInt8>.self)
            if narrow.max() >= 128 { break }
            withUnsafeBytes(of: SIMD8<UInt16>(truncatingIfNeeded: narrow)) { wide in
              UnsafeMutableRawPointer(output.advanced(by: destination + 1)).copyMemory(
                from: wide.baseAddress!, byteCount: 16)
            }
            source += 8
            destination += 8
          }
        }
      } else if first < 0xE0 {
        output[destination] = UInt16(((first & 31) << 6) | UInt32(bytes[source + 1] & 63))
        source += 2
      } else if first < 0xF0 {
        output[destination] = UInt16(
          ((first & 15) << 12) | (UInt32(bytes[source + 1] & 63) << 6)
            | UInt32(bytes[source + 2] & 63))
        source += 3
      } else {
        let scalar =
          ((first & 7) << 18) | (UInt32(bytes[source + 1] & 63) << 12)
          | (UInt32(bytes[source + 2] & 63) << 6) | UInt32(bytes[source + 3] & 63)
        output[destination] = UInt16(0xD800 + ((scalar - 0x10000) >> 10))
        destination += 1
        output[destination] = UInt16(0xDC00 + ((scalar - 0x10000) & 1023))
        source += 4
      }
      destination += 1
    }
    return destination
  }
}
