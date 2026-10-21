//
//  HybridResponse.swift
//  ReactNitroNetworking
//
//  Created by Marc Rousavy on 18.09.26.
//

internal import NitroModulesAppleSwift
internal import NitroModulesCxx
internal import Foundation

final class HybridResponse: HybridResponseSpec {
  private let bytes: URLSession.AsyncBytes
  private let response: URLResponse

  var headers: [String: String] {
    guard let response = response as? HTTPURLResponse else { return [:] }
    var headers: [String: String] = [:]
    for (name, value) in response.allHeaderFields {
      guard let name = name as? String else { continue }
      headers[name.lowercased()] = String(describing: value)
    }
    return headers
  }
  var status: Double { Double((response as? HTTPURLResponse)?.statusCode ?? 0) }
  var ok: Bool { (200..<300).contains(status) }
  var statusText: String { "" }
  var url: String { response.url?.absoluteString ?? "" }
  let redirected: Bool
  var type: ResponseType { .basic }
  private let bodyLock = NSLock()
  private var hasUsedBody = false
  var bodyUsed: Bool {
    return bodyLock.withLock { hasUsedBody }
  }

  private func consumeBody() throws {
    try bodyLock.withLock {
      guard !hasUsedBody else {
        throw RuntimeError("Response body has already been consumed.")
      }
      hasUsedBody = true
    }
  }

  private func readBody() async throws -> ArrayBuffer {
    let expected = response.expectedContentLength
    // Cap initial reservation size at 8MB to not explode memory.
    let cappedLength = min(expected, 8 * 1024 * 1024)
    let reservation = max(0, cappedLength)
    let capacity = Int(reservation)
    guard let data = NSMutableData(capacity: capacity) else {
      throw RuntimeError("Failed to allocate response body storage.")
    }

    for try await byte in bytes {
      var byte = byte
      data.append(&byte, length: 1)
    }
    let size = data.length
    if size == 0 {
      return ArrayBuffer.empty()
    }
    // All resizing is complete. Retain the allocation until the last buffer owner releases it.
    let pointer = data.mutableBytes
    return ArrayBuffer.wrap(dataWithoutCopy: pointer, size: size) { [data] in
      withExtendedLifetime(data) {}
    }
  }
  
  init(bytes: URLSession.AsyncBytes, response: URLResponse, redirected: Bool) {
    self.bytes = bytes
    self.response = response
    self.redirected = redirected
  }
  
  func arrayBuffer() -> any Promise<ArrayBuffer> {
    do {
      try consumeBody()
      return .async {
        return try await self.readBody()
      }
    } catch {
      return .rejected(with: error)
    }
  }
  
  func json() -> any Promise<AnyJSON> {
    do {
      try consumeBody()
      return .async {
        let buffer = try await self.readBody()
        let data = buffer.toData(copyIfNeeded: false)
        // Like text(), skip a leading UTF-8 BOM.
        let content = data.starts(with: [0xEF, 0xBB, 0xBF]) ? data.dropFirst(3) : data
        return AnyJSON(data: content)
      }
    } catch {
      return .rejected(with: error)
    }
  }
  
  func text() -> any Promise<String> {
    do {
      try consumeBody()
      return .async {
        let buffer = try await self.readBody()
        let data = buffer.toData(copyIfNeeded: false)
        // Fetch decodes UTF-8 with replacement and strips a leading UTF-8 BOM.
        let content = data.starts(with: [0xEF, 0xBB, 0xBF]) ? data.dropFirst(3) : data
        return String(decoding: content, as: UTF8.self)
      }
    } catch {
      return .rejected(with: error)
    }
  }
}
