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
    /// Space added after each character. Zero turns off the font's kerning, nil keeps it.
    var letterSpacing: CGFloat?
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

  /// Returns nil for text that draws nothing. Reuses what `previous` shaped when its text, font and letter spacing still apply.
  init?(text: String?, style: Style, reusing previous: TextLine?) {
    guard let text, !text.isEmpty else { return nil }
    self.text = text
    self.style = style

    let sameShape = previous?.style.font == style.font && previous?.style.letterSpacing == style.letterSpacing
    if let previous, sameShape, previous.text == text {
      attributes = previous.attributes
      line = previous.line
      width = previous.width
      fallbackReach = previous.fallbackReach
      return
    }

    if let previous, sameShape {
      attributes = previous.attributes
    } else {
      // The line takes its color from the context, so a color change needs no new line.
      var values: [CFString: Any] = [
        kCTFontAttributeName: style.font,
        kCTForegroundColorFromContextAttributeName: true,
      ]
      if let letterSpacing = style.letterSpacing {
        values[kCTKernAttributeName] = letterSpacing
      }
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

    let freeWidth = max(rect.width - visibleWidth, 0)
    let leading = isRightToLeft ? rect.maxX - visibleWidth : rect.minX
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

    context.setFillColor(style.color)
    context.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
    context.textPosition = CGPoint(x: x, y: baseline(in: rect, displayScale: displayScale))
    CTLineDraw(visibleLine, context)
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
