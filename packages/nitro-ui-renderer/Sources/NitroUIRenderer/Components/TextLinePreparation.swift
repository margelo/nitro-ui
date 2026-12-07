internal import Foundation
internal import UIKit
internal import os

/// Shapes the first line of a `core-text` label and draws it into an image on a background queue,
/// while the main thread goes on creating the other views. The main thread does itself what no worker has started.
final class TextLinePreparation: @unchecked Sendable {
  private static let queue = DispatchQueue(label: "com.margelo.nitro.renderer.text-line",
                                           qos: .userInitiated,
                                           attributes: .concurrent)

  private let text: String
  private let style: TextLine.Style
  private let isRightToLeft: Bool
  private let displayScale: CGFloat
  // The thread that holds a lock does that step. A main thread that waits for it lends the worker its priority.
  // Layout only needs the line, so it never waits for the image.
  private let lineLock = OSAllocatedUnfairLock()
  private var isShaped = false
  private var line: TextLine?
  private let imageLock = OSAllocatedUnfairLock()
  private var needsImage = true
  private var image: TextLineImage?

  /// `text` must not be empty. `isRightToLeft` and `displayScale` say where the line will most likely be drawn.
  init(text: String, style: TextLine.Style, isRightToLeft: Bool, displayScale: CGFloat) {
    self.text = text
    self.style = style
    self.isRightToLeft = isRightToLeft
    self.displayScale = displayScale
    Self.queue.async { self.prepare() }
  }

  /// The shaped line. Waits for a worker that is shaping it, and shapes it here when none has started.
  func takeLine() -> TextLine? {
    lineLock.lock()
    defer { lineLock.unlock() }
    if !isShaped {
      line = TextLine(text: text, style: style, reusing: nil)
      isShaped = true
    }
    return line
  }

  /// The image of the line. Waits for a worker that is drawing it. Returns nil when none has started,
  /// and the caller then draws the line itself.
  func takeImage() -> TextLineImage? {
    imageLock.lock()
    defer { imageLock.unlock() }
    needsImage = false
    let taken = image
    image = nil
    return taken
  }

  private func prepare() {
    let line = takeLine()
    imageLock.lock()
    defer { imageLock.unlock() }
    guard needsImage, let line else { return }
    image = line.makeImage(isRightToLeft: isRightToLeft, displayScale: displayScale)
  }
}
