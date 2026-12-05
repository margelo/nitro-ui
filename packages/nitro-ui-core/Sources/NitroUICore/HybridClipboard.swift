internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridClipboard: HybridClipboardSpec {
  // Each pasteboard call is a round trip to the pasteboard server that takes milliseconds, and JavaScript runs on the
  // main thread. UIPasteboard is Sendable, so writes run on this serial queue, in call order, and reads wait for the
  // writes queued before them.
  private static let writes = DispatchQueue(label: "com.margelo.nitro.clipboard", qos: .userInitiated)

  static func getString() throws -> any Promise<String?> {
    return .parallel(.global(qos: .userInitiated)) {
      writes.sync {}
      // Reading text another app copied can show the paste prompt, which blocks this thread until the person answers.
      // Reading outside the write queue keeps writes and hasString() from waiting for that answer.
      let pasteboard = UIPasteboard.general
      // A copied link may only be on the pasteboard as a URL.
      return pasteboard.string ?? pasteboard.url?.absoluteString
    }
  }

  static func setString(text: String) throws -> any Promise<Void> {
    return .parallel(writes) {
      UIPasteboard.general.string = text
    }
  }

  static func hasString() throws -> any Promise<Bool> {
    // Runs after the writes queued before it, so the answer matches what JavaScript wrote.
    return .parallel(writes) {
      // These checks read only the types on the pasteboard, so they don't show the paste prompt.
      let pasteboard = UIPasteboard.general
      return pasteboard.hasStrings || pasteboard.hasURLs
    }
  }
}
