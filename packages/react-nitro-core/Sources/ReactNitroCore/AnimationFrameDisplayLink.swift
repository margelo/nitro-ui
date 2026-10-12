internal import Foundation
internal import NitroModulesAppleSwift
internal import QuartzCore

#if os(macOS)
  internal import CoreVideo
#endif

/// Delivers native display timestamps on the main queue.
/// The owner serializes start/stop; iOS link mutations and all callbacks run on
/// the main queue. The Core Video thread only enqueues a timestamp.
final class AnimationFrameDisplayLink: NSObject, @unchecked Sendable {
  private let callback: (Double) -> Void

  #if os(macOS)
    private var displayLink: CVDisplayLink?
  #else
    // Accessed only on the main queue, where the run loop owns the display link.
    private var displayLink: CADisplayLink?
  #endif

  init(callback: @escaping (Double) -> Void) throws {
    self.callback = callback
    super.init()

    #if os(macOS)
      let result = CVDisplayLinkCreateWithActiveCGDisplays(&displayLink)
      guard result == kCVReturnSuccess, let displayLink else {
        throw RuntimeError("Could not create a display link (\(result)).")
      }
      let handlerResult = CVDisplayLinkSetOutputHandler(displayLink) {
        [weak self] _, now, _, _, _ in
        let timestamp = Double(now.pointee.hostTime) / CVGetHostClockFrequency()
        DispatchQueue.main.async(
          execute: DispatchWorkItem { [weak self] in
            self?.callback(timestamp)
          })
        return kCVReturnSuccess
      }
      guard handlerResult == kCVReturnSuccess else {
        throw RuntimeError("Could not configure a display link (\(handlerResult)).")
      }
    #endif
  }

  func start() throws {
    #if os(macOS)
      guard let displayLink, !CVDisplayLinkIsRunning(displayLink) else { return }
      let result = CVDisplayLinkStart(displayLink)
      guard result == kCVReturnSuccess else {
        throw RuntimeError("Could not start a display link (\(result)).")
      }
    #else
      DispatchQueue.main.async(
        execute: DispatchWorkItem { [self] in
          guard displayLink == nil else { return }
          let link = CADisplayLink(target: self, selector: #selector(onFrame(_:)))
          displayLink = link
          link.add(to: .main, forMode: .common)
        })
    #endif
  }

  func stop() {
    #if os(macOS)
      if let displayLink, CVDisplayLinkIsRunning(displayLink) {
        CVDisplayLinkStop(displayLink)
      }
    #else
      DispatchQueue.main.async(
        execute: DispatchWorkItem { [self] in
          displayLink?.invalidate()
          displayLink = nil
        })
    #endif
  }

  #if !os(macOS)
    @objc private func onFrame(_ displayLink: CADisplayLink) {
      callback(displayLink.timestamp)
    }
  #endif
}
