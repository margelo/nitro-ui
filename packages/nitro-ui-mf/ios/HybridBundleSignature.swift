internal import CryptoKit
internal import Foundation
internal import NitroModules
internal import Security

final class HybridBundleSignature: HybridBundleSignatureSpec {
  func sha256(data: ArrayBuffer) throws -> String {
    let bytes = data.toData(copyIfNeeded: false)
    let digest = SHA256.hash(data: bytes)

    return digest.map { String(format: "%02x", $0) }.joined()
  }

  func verifyRS256(message: String, signature: String, publicKey: String) throws -> Bool {
    guard let signatureData = Self.decodeBase64URL(signature) else {
      return false
    }

    let key = try Self.makePublicKey(pem: publicKey)
    let messageData = Data(message.utf8)

    return SecKeyVerifySignature(
      key,
      .rsaSignatureMessagePKCS1v15SHA256,
      messageData as CFData,
      signatureData as CFData,
      nil
    )
  }

  private static func decodeBase64URL(_ value: String) -> Data? {
    var base64 = value
      .replacingOccurrences(of: "-", with: "+")
      .replacingOccurrences(of: "_", with: "/")

    let remainder = base64.count % 4
    if remainder != 0 {
      base64.append(String(repeating: "=", count: 4 - remainder))
    }

    return Data(base64Encoded: base64)
  }

  /// Creates a key from a `-----BEGIN PUBLIC KEY-----` PEM, which holds a SubjectPublicKeyInfo.
  private static func makePublicKey(pem: String) throws -> SecKey {
    let body = pem
      .split(whereSeparator: \.isNewline)
      .map { $0.trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty && !$0.hasPrefix("-----") }
      .joined()

    guard let der = Data(base64Encoded: body) else {
      throw RuntimeError("The public key is not valid PEM.")
    }

    // Security expects the PKCS #1 RSAPublicKey inside the SubjectPublicKeyInfo.
    let rsaKey = try subjectPublicKey(fromSubjectPublicKeyInfo: der)
    let attributes: [String: Any] = [
      kSecAttrKeyType as String: kSecAttrKeyTypeRSA,
      kSecAttrKeyClass as String: kSecAttrKeyClassPublic,
    ]

    var error: Unmanaged<CFError>?
    guard let key = SecKeyCreateWithData(rsaKey as CFData, attributes as CFDictionary, &error) else {
      let reason = error?.takeRetainedValue().localizedDescription ?? "unknown error"
      throw RuntimeError("The public key is not an RSA key: \(reason)")
    }

    return key
  }

  /// SubjectPublicKeyInfo ::= SEQUENCE { algorithm AlgorithmIdentifier, subjectPublicKey BIT STRING }
  private static func subjectPublicKey(fromSubjectPublicKeyInfo der: Data) throws -> Data {
    var reader = DERReader(Array(der))
    var info = DERReader(try reader.read(tag: 0x30))
    _ = try info.read(tag: 0x30)
    let bitString = try info.read(tag: 0x03)

    // The first byte counts unused bits, which a key never has.
    guard bitString.first == 0 else {
      throw RuntimeError("The public key is not a SubjectPublicKeyInfo.")
    }

    return Data(bitString.dropFirst())
  }
}

/// Reads the few DER elements of a SubjectPublicKeyInfo.
private struct DERReader {
  private let bytes: [UInt8]
  private var index = 0

  init(_ bytes: [UInt8]) {
    self.bytes = bytes
  }

  mutating func read(tag: UInt8) throws -> [UInt8] {
    guard index < bytes.count, bytes[index] == tag else {
      throw RuntimeError("The public key is not a SubjectPublicKeyInfo.")
    }

    index += 1

    let length = try readLength()
    guard length <= bytes.count - index else {
      throw RuntimeError("The public key is truncated.")
    }

    let value = Array(bytes[index..<index + length])
    index += length

    return value
  }

  private mutating func readLength() throws -> Int {
    guard index < bytes.count else {
      throw RuntimeError("The public key is truncated.")
    }

    let first = bytes[index]
    index += 1

    if first < 0x80 {
      return Int(first)
    }

    let count = Int(first & 0x7f)
    guard count > 0, count <= 4, count <= bytes.count - index else {
      throw RuntimeError("The public key has an invalid length.")
    }

    var length = 0
    for _ in 0..<count {
      length = (length << 8) | Int(bytes[index])
      index += 1
    }

    return length
  }
}
