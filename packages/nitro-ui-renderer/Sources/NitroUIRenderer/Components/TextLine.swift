internal import CoreText
internal import UIKit

/// One line of single-style text for the `core-text` renderer. It is shaped once and reused to measure and draw.
struct TextLine {
  /// Everything besides the text that decides how the line looks.
  struct Style {
    var font: UIFont
    var color: CGColor
    var alignment: TextAlignment?
    var truncatesTail: Bool
    /// A fixed line height that replaces the font's own, like the paragraph style of the `label` renderer.
    var lineHeight: CGFloat?
  }

  /// How far the drawn glyphs reach from the baseline.
  private struct Reach {
    var above: CGFloat
    var below: CGFloat
  }

  let text: String
  let style: Style
  private let attributes: CFDictionary
  private let line: CTLine
  private let width: CGFloat
  /// Set when part of the line uses a fallback font, which can be taller than the font the text asks for.
  private let fallbackReach: Reach?

  /// Returns nil for text that draws nothing. Reuses what `previous` shaped when its text and font still apply.
  init?(text: String?, style: Style, reusing previous: TextLine?) {
    guard let text, !text.isEmpty else { return nil }
    self.text = text
    self.style = style

    let sameFont = previous?.style.font == style.font
    if let previous, sameFont, previous.text == text {
      attributes = previous.attributes
      line = previous.line
      width = previous.width
      fallbackReach = previous.fallbackReach
      return
    }

    if let previous, sameFont {
      attributes = previous.attributes
    } else {
      // The line takes its color from the context, so a color change needs no new line.
      let values: [CFString: Any] = [
        kCTFontAttributeName: style.font,
        kCTForegroundColorFromContextAttributeName: true,
      ]
      attributes = values as CFDictionary
    }
    let displayed = TextLine.firstLine(of: text)
    let attributed = CFAttributedStringCreate(kCFAllocatorDefault, displayed as CFString, attributes)!
    line = CTLineCreateWithAttributedString(attributed)
    let typographicWidth = CTLineGetTypographicBounds(line, nil, nil, nil)
    width = CGFloat(typographicWidth)
    if TextLine.usesFallbackFont(line, font: style.font) {
      let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
      fallbackReach = Reach(above: ink.maxY, below: -ink.minY)
    } else {
      fallbackReach = nil
    }
  }

  /// The size the line needs, rounded up to whole pixels.
  func size(displayScale: CGFloat) -> CGSize {
    let height = style.lineHeight ?? style.font.lineHeight
    let pixelWidth = (width * displayScale).rounded(.up)
    let pixelHeight = (height * displayScale).rounded(.up)
    return CGSize(width: pixelWidth / displayScale, height: pixelHeight / displayScale)
  }

  /// How far the line reaches above and below `frame` when it is drawn in `rect`, rounded out to whole pixels.
  /// Glyphs of the text's own font end at the frame, like in the `label` renderer. Fallback fonts get the room they need.
  func overhang(beyond frame: CGRect, drawnIn rect: CGRect, displayScale: CGFloat) -> UIEdgeInsets {
    guard let fallbackReach else { return .zero }
    let baseline = baseline(in: rect, displayScale: displayScale)
    let above = frame.minY - (baseline - fallbackReach.above)
    let below = (baseline + fallbackReach.below) - frame.maxY
    // One more pixel covers the antialiased edge of the glyphs.
    let top = above > 0 ? ((above * displayScale).rounded(.up) + 1) / displayScale : 0
    let bottom = below > 0 ? ((below * displayScale).rounded(.up) + 1) / displayScale : 0
    return UIEdgeInsets(top: top, left: 0, bottom: bottom, right: 0)
  }

  /// Draws the line vertically centered in `rect`, in a context whose y axis points down.
  func draw(in context: CGContext, rect: CGRect, isRightToLeft: Bool, displayScale: CGFloat) {
    guard rect.width > 0, rect.height > 0 else { return }

    var visibleLine = line
    var visibleWidth = width
    let overflows = width > rect.width
    if overflows, style.truncatesTail {
      let ellipsis = CFAttributedStringCreate(kCFAllocatorDefault, "\u{2026}" as CFString, attributes)!
      let token = CTLineCreateWithAttributedString(ellipsis)
      if let truncated = CTLineCreateTruncatedLine(line, Double(rect.width), .end, token) {
        visibleLine = truncated
        let truncatedWidth = CTLineGetTypographicBounds(truncated, nil, nil, nil)
        visibleWidth = CGFloat(truncatedWidth)
      }
    }

    context.saveGState()
    defer { context.restoreGState() }
    if visibleWidth > rect.width {
      context.clip(to: rect)
    }

    let origin = origin(ofWidth: visibleWidth, in: rect, isRightToLeft: isRightToLeft, displayScale: displayScale)
    context.setFillColor(style.color)
    context.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
    context.textPosition = origin
    CTLineDraw(visibleLine, context)
  }

  /// Where a line of `lineWidth` starts when it is drawn in `rect`: its left edge and its baseline.
  private func origin(ofWidth lineWidth: CGFloat, in rect: CGRect, isRightToLeft: Bool, displayScale: CGFloat) -> CGPoint {
    let freeWidth = max(rect.width - lineWidth, 0)
    let leading = isRightToLeft ? rect.maxX - lineWidth : rect.minX
    let x: CGFloat
    switch style.alignment {
    case .center:
      x = rect.minX + freeWidth / 2
    case .end:
      x = isRightToLeft ? rect.minX : rect.minX + freeWidth
    case .start, .justify, nil:
      // A single line has nothing to justify, so it starts at the leading edge.
      x = leading
    }
    return CGPoint(x: x, y: baseline(in: rect, displayScale: displayScale))
  }

  /// The baseline of the line when it is vertically centered in `rect`, on a whole pixel.
  private func baseline(in rect: CGRect, displayScale: CGFloat) -> CGFloat {
    let font = style.font
    let lineHeight = style.lineHeight ?? font.lineHeight
    let top = rect.minY + (rect.height - lineHeight) / 2
    // A fixed line height keeps the glyphs at the bottom of the line, like the `label` renderer.
    let baselineOffset = style.lineHeight == nil ? font.ascender : lineHeight + font.descender
    return ((top + baselineOffset) * displayScale).rounded() / displayScale
  }

  private static func usesFallbackFont(_ line: CTLine, font: UIFont) -> Bool {
    let runs = CTLineGetGlyphRuns(line) as? [CTRun] ?? []
    for run in runs {
      let attributes = CTRunGetAttributes(run) as NSDictionary
      guard let runFont = attributes[kCTFontAttributeName] else { continue }
      if !CFEqual(runFont as CFTypeRef, font) {
        return true
      }
    }
    return false
  }

  /// The text up to its first line break. Like the `label` renderer, the line ends there without an ellipsis.
  private static func firstLine(of text: String) -> String {
    guard let lineBreak = text.firstIndex(where: \.isNewline) else { return text }
    return String(text[..<lineBreak])
  }
}

/// A `TextLine` drawn ahead of time, off the main thread. Copying it into a layer costs less than drawing the glyphs there.
struct TextLineImage {
  fileprivate let image: CGImage
  fileprivate let displayScale: CGFloat
  /// The part of a pixel the line's left edge was drawn at. The image only fits a line that lands on the same part.
  fileprivate let subpixelX: CGFloat
  /// Where the image's top left pixel is, in pixels from the pixel of the line's left edge and from its baseline.
  fileprivate let left: Int
  fileprivate let top: Int
}

extension TextLine {
  /// Draws the line into an image, placed like in a label that got the size the line asked for. Safe to call on any thread.
  /// Returns nil for a line without visible glyphs.
  func makeImage(isRightToLeft: Bool, displayScale: CGFloat) -> TextLineImage? {
    let size = size(displayScale: displayScale)
    let rect = CGRect(origin: .zero, size: size)
    let origin = origin(ofWidth: width, in: rect, isRightToLeft: isRightToLeft, displayScale: displayScale)
    let ink = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)
    guard !ink.isNull, ink.width > 0, ink.height > 0 else { return nil }

    let deviceX = origin.x * displayScale
    let subpixelX = deviceX - deviceX.rounded(.down)
    // The image covers everything the glyphs paint, and one more pixel for their antialiased edge.
    let left = Int((subpixelX + ink.minX * displayScale).rounded(.down)) - 1
    let right = Int((subpixelX + ink.maxX * displayScale).rounded(.up)) + 1
    let top = Int((-ink.maxY * displayScale).rounded(.down)) - 1
    let bottom = Int((-ink.minY * displayScale).rounded(.up)) + 1
    // Layers draw into the same pixel format, so the copy needs no conversion.
    let bitmapInfo = CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let context = CGContext(data: nil,
                                  width: right - left,
                                  height: bottom - top,
                                  bitsPerComponent: 8,
                                  bytesPerRow: 0,
                                  space: colorSpace,
                                  bitmapInfo: bitmapInfo)
    else { return nil }
    // A bitmap context counts pixels from its bottom left corner.
    context.scaleBy(x: displayScale, y: displayScale)
    context.setFillColor(style.color)
    context.textPosition = CGPoint(x: (subpixelX - CGFloat(left)) / displayScale, y: CGFloat(bottom) / displayScale)
    CTLineDraw(line, context)
    guard let image = context.makeImage() else { return nil }
    return TextLineImage(image: image, displayScale: displayScale, subpixelX: subpixelX, left: left, top: top)
  }

  /// Copies `image` to where `draw(in:rect:isRightToLeft:displayScale:)` would draw the line.
  /// Returns false when the line needs to be drawn instead: it does not fit `rect`, or lands on other pixels than in the image.
  func draw(_ image: TextLineImage, in context: CGContext, rect: CGRect, isRightToLeft: Bool, displayScale: CGFloat) -> Bool {
    guard image.displayScale == displayScale, rect.height > 0, width <= rect.width else { return false }
    let origin = origin(ofWidth: width, in: rect, isRightToLeft: isRightToLeft, displayScale: displayScale)
    let deviceX = origin.x * displayScale - image.subpixelX
    let pixelX = deviceX.rounded()
    guard abs(deviceX - pixelX) < 0.01 else { return false }
    let pixelBaseline = (origin.y * displayScale).rounded()
    let target = CGRect(x: (pixelX + CGFloat(image.left)) / displayScale,
                        y: (pixelBaseline + CGFloat(image.top)) / displayScale,
                        width: CGFloat(image.image.width) / displayScale,
                        height: CGFloat(image.image.height) / displayScale)
    context.saveGState()
    defer { context.restoreGState() }
    context.interpolationQuality = .none
    // Nothing else draws into the line's layer, so the pixels can be copied instead of blended.
    context.setBlendMode(.copy)
    // The context's y axis points down, which would draw the image upside down.
    context.translateBy(x: target.minX, y: target.maxY)
    context.scaleBy(x: 1, y: -1)
    context.draw(image.image, in: CGRect(origin: .zero, size: target.size))
    return true
  }
}
