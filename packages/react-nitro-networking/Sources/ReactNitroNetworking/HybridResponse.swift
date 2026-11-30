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
  private let task: URLSessionDataTask
  private let body: ResponseBodyDelegate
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
    bodyTask.withLock { $0 != nil } || body.isStreaming
  }

  private func makeBodyTask() -> Task<Data, Error> {
    Task { [body] in try await body.body }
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

  init(task: URLSessionDataTask, body: ResponseBodyDelegate, response: URLResponse, redirected: Bool) throws {
    self.task = task
    self.body = body
    self.response = response
    self.redirected = redirected
    try super.init()
  }

  deinit {
    // Nothing can read the body anymore, so stop downloading it.
    task.cancel()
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
  
  func readBodyChunk() -> any Promise<ArrayBuffer?> {
    let promise: any Promise<ArrayBuffer?> = .pending()
    body.readChunk { result in
      do {
        promise.resolve(result: try result.get().map { try ArrayBuffer.copy(data: $0) })
      } catch {
        promise.reject(error: error)
      }
    }
    return promise
  }

  func cancelBody() {
    task.cancel()
  }

  /// The charset the Content-Type declares, if the platform supports it.
  private var declaredEncoding: String.Encoding? {
    guard let name = response.textEncodingName else { return nil }
    let encoding = CFStringConvertIANACharSetNameToEncoding(name as CFString)
    if encoding == kCFStringEncodingInvalidId { return nil }
    return String.Encoding(rawValue: CFStringConvertEncodingToNSStringEncoding(encoding))
  }

  func text() -> any Promise<String> {
    return .async {
      let data = try await self.data
      if let encoding = self.declaredEncoding, encoding != .utf8, let text = String(data: data, encoding: encoding) {
        return text
      }
      // Fetch decodes UTF-8 with replacement and strips a leading UTF-8 BOM.
      let content = data.starts(with: [0xEF, 0xBB, 0xBF]) ? data.dropFirst(3) : data
      return String(decoding: content, as: UTF8.self)
    }
  }
}
