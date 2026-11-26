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
