internal import CoreText
internal import UIKit

/// Primes Core Text’s color glyph cache during the initial foreground label mount.
final class ColorGlyphPreparation: NSObject {
  private struct Request: Hashable, Sendable {
    let emoji: Character
    let font: UIFont
    let scale: CGFloat
  }

  private static let queue = DispatchQueue(label: "NitroUI.ColorGlyphPreparation", qos: .userInitiated)
  private static let maximumRequests = 32
  private static let maximumPixels: CGFloat = 256
  @MainActor private static var jobs: [Request: DispatchWorkItem] = [:]
  @MainActor private static weak var firstScene: UIWindowScene?
  @MainActor private static var registeredFirstScene = false
  @MainActor private static var scheduledEnd = false

  @preconcurrency @MainActor
  static func register(_ scene: UIWindowScene) {
    if registeredFirstScene {
      // Labels have no window during creation, so stop when a second root could supply them.
      if firstScene != nil { finish() }
      return
    }
    registeredFirstScene = true
    let connectedScenes = UIApplication.shared.connectedScenes
    guard scene.activationState == .unattached, connectedScenes.allSatisfy({ $0 === scene }) else { return }
    firstScene = scene
    let center = NotificationCenter.default
    for name in [UIScene.didActivateNotification, UIScene.didEnterBackgroundNotification, UIScene.didDisconnectNotification] {
      center.addObserver(self, selector: #selector(finish(_:)), name: name, object: scene)
    }
  }

  @objc @MainActor private static func finish(_: Notification? = nil) {
    NotificationCenter.default.removeObserver(self)
    firstScene = nil
    for job in jobs.values { job.cancel() }
    jobs.removeAll()
  }

  @preconcurrency @MainActor
  static func prepare(_ string: String, font: UIFont, scale: CGFloat) {
    guard let scene = firstScene, jobs.count < maximumRequests else { return }
    if scheduledEnd == false {
      guard scene.activationState == .foregroundInactive else { return }
      scheduledEnd = true
      DispatchQueue.main.async { finish() }
    }
    let pixelSize = font.pointSize * scale
    guard pixelSize > 0, pixelSize <= maximumPixels else { return }
    let prefix = string.utf8.prefix(129)
    guard prefix.count <= 128 else { return }
    let hasEmoji = string.unicodeScalars.contains(where: isEmojiScalar)
    guard hasEmoji else { return }
    for character in string {
      let scalars = character.unicodeScalars
      let usesColor = scalars.contains(where: isEmojiScalar)
      guard usesColor, scalars.last?.value != 0xFE0E else { continue }
      let request = Request(emoji: character, font: font, scale: scale)
      guard jobs[request] == nil else { continue }
      let job = DispatchWorkItem { @Sendable in
        autoreleasepool { prepare(request) }
      }
      jobs[request] = job
      queue.async(execute: job)
      if jobs.count == maximumRequests { break }
    }
  }

  private static func isEmojiScalar(_ scalar: Unicode.Scalar) -> Bool {
    return scalar.properties.isEmojiPresentation || scalar.value == 0xFE0F
  }

  private static func prepare(_ request: Request) {
    let attributes: [NSAttributedString.Key: Any] = [.font: request.font]
    let string = String(request.emoji)
    let text = NSAttributedString(string: string, attributes: attributes)
    let line = CTLineCreateWithAttributedString(text)
    // A small crop asks Core Text for the glyph at its real display scale.
    // UIKit will paint the complete label when Core Animation requests it.
    let space = CGColorSpaceCreateDeviceRGB()
    let alphaInfo = CGImageAlphaInfo.premultipliedLast.rawValue
    guard let context = CGContext(data: nil, width: 8, height: 8, bitsPerComponent: 8,
                                  bytesPerRow: 32, space: space, bitmapInfo: alphaInfo) else { return }
    let halfEm = request.font.pointSize * 0.5
    context.scaleBy(x: request.scale, y: request.scale)
    context.textPosition = CGPoint(x: -halfEm, y: -halfEm)
    CTLineDraw(line, context)
  }
}
