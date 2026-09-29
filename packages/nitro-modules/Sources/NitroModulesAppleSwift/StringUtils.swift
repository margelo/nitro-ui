//
//  StringUtils.swift
//  NitroModules
//

public final class StringUtils {
  private init() {}

  /// Copies counted UTF-8, preserving nulls and repairing malformed sequences.
  @inlinable
  public static func fromUTF8(_ bytes: UnsafePointer<UInt8>?, _ count: Int) -> String {
    String(decoding: UnsafeBufferPointer(start: bytes, count: count), as: UTF8.self)
  }

  /// Copies counted UTF-16, replacing unpaired surrogates with U+FFFD.
  /// The pointer must cover `count` units and may be nil only when `count` is zero.
  @inlinable
  public static func fromUTF16(_ units: UnsafePointer<UInt16>?, _ count: Int) -> String {
    guard count != 0 else { return "" }
    // Keep the scalar loop small for short strings and non-Latin text.
    if count >= 32 && units![0] < 0x800 {
      return decodeUTF16(units!, count, true)
    }
    return decodeUTF16(units!, count, false)
  }

  @usableFromInline
  @inline(__always)
  internal static func decodeUTF16(_ units: UnsafePointer<UInt16>, _ count: Int, _ vectorize: Bool)
    -> String
  {
    // At most three UTF-8 bytes per UTF-16 unit, including replacement characters.
    if count <= 128 {
      return withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 384) { buffer in
        let written = writeUTF8(units, count, buffer.baseAddress!, vectorize)
        return fromUTF8(buffer.baseAddress, written)
      }
    }
    return String(unsafeUninitializedCapacity: count * 3) { buffer in
      writeUTF8(units, count, buffer.baseAddress!, vectorize)
    }
  }

  @inlinable
  public static func appendASCII(
    _ result: inout String, _ bytes: UnsafePointer<UInt8>?, _ count: Int
  ) {
    let chunk = fromUTF8(bytes, count)
    if result.isEmpty {
      result = chunk
    } else {
      result.append(chunk)
    }
  }

  @inlinable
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

  @usableFromInline
  @inline(__always)
  internal static func writeUTF8(
    _ units: UnsafePointer<UInt16>, _ count: Int, _ output: UnsafeMutablePointer<UInt8>,
    _ vectorize: Bool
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
        if vectorize {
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
        }
      } else if scalar < 0x800 {
        output[destination] = UInt8(0xC0 | (scalar >> 6))
        output[destination + 1] = UInt8(0x80 | (scalar & 63))
        destination += 2
        if vectorize {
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
        }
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

}
