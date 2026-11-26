//
//  HybridResponse.swift
//  ReactNitroNetworking
//
//  Created by Marc Rousavy on 18.09.26.
//

internal import NitroModules
internal import Foundation
internal import os

final class HybridResponse: HybridResponseSpec {
  private let bytes: URLSession.AsyncBytes
  private let response: URLResponse

  var headers: [String: String] {
    var fields: [String: String] = [:]
    forEachHeader { name, value in fields[name] = value }
    return fields
  }

  var headerEntries: [ResponseHeader] {
    var entries: [ResponseHeader] = []
    forEachHeader { name, value in
      if name == "set-cookie" {
        Self.appendSetCookieEntries(value, to: &entries)
      } else {
        let header = ResponseHeader(name: name, value: value)
        entries.append(header)
      }
    }
    return entries
  }

  private func forEachHeader(_ visit: (String, String) -> Void) {
    guard let response = response as? HTTPURLResponse else { return }
    for (name, value) in response.allHeaderFields {
      guard let name = name as? String else { continue }
      let key = name.lowercased()
      let field = String(describing: value)
      visit(key, field)
    }
  }

  private static func appendSetCookieEntries(_ field: String, to entries: inout [ResponseHeader]) {
    // Foundation joins Set-Cookie lines. Skip quoted strings and split only before a cookie-name and equals sign.
    let quotedStringOrSeparator = #/"(?:[^"\\]|\\.)*"|,[ \t]*(?=[!#$%&'*+.\^_`|~0-9A-Za-z-]+[ \t]*=)/#
    var start = field.startIndex
    for match in field.matches(of: quotedStringOrSeparator) where field[match.range.lowerBound] == "," {
      let value = String(field[start..<match.range.lowerBound])
      let header = ResponseHeader(name: "set-cookie", value: value)
      entries.append(header)
      start = match.range.upperBound
    }
    let value = String(field[start...])
    let header = ResponseHeader(name: "set-cookie", value: value)
    entries.append(header)
  }

  var status: Double { Double((response as? HTTPURLResponse)?.statusCode ?? 0) }
  var ok: Bool { (200..<300).contains(status) }
  var statusText: String { "" }
  var url: String { response.url?.absoluteString ?? "" }
  let redirected: Bool
  var type: ResponseType { .basic }
  private let bodyTask = OSAllocatedUnfairLock<Task<Data, Error>?>(initialState: nil)

  var bodyUsed: Bool {
    bodyTask.withLock { $0 != nil }
  }

  private func makeBodyTask() -> Task<Data, Error> {
    Task { [bytes, response] in
      var data = Data()
      let expected = response.expectedContentLength
      if expected > 0 {
        let reservation = Int(min(expected, 8 * 1024 * 1024))
        data.reserveCapacity(reservation)
      }
      for try await byte in bytes {
        data.append(byte)
      }
      return data
    }
  }

  private var data: Data {
    get async throws {
      let task = bodyTask.withLock { existing in
        if let existing { return existing }
        let created = makeBodyTask()
        existing = created
        return created
      }
      return try await task.value
    }
  }

  init(bytes: URLSession.AsyncBytes, response: URLResponse, redirected: Bool) throws {
    self.bytes = bytes
    self.response = response
    self.redirected = redirected
    try super.init()
  }
  
  func arrayBuffer() -> any Promise<ArrayBuffer> {
    return .async {
      // TODO: Maybe we can figure out a way to avoid copying `Data` here and instead map the `ArrayBuffer` zero-copy?
      let data = try await self.data
      return try ArrayBuffer.copy(data: data)
    }
  }
  
  func json() -> any Promise<AnyJSON> {
    return .async {
      let data = try await self.data
      // Like text(), skip a leading UTF-8 BOM.
      let content = data.starts(with: [0xEF, 0xBB, 0xBF]) ? data.dropFirst(3) : data
      return AnyJSON(data: content)
    }
  }
  
  func text() -> any Promise<String> {
    return .async {
      let data = try await self.data
      // Fetch decodes UTF-8 with replacement and strips a leading UTF-8 BOM.
      let content = data.starts(with: [0xEF, 0xBB, 0xBF]) ? data.dropFirst(3) : data
      return String(decoding: content, as: UTF8.self)
    }
  }
}
