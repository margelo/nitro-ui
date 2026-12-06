internal import UIKit

/// Draws the `TextLine` of a `LabelView` that uses the `core-text` renderer.
/// Its bounds use the label's coordinates, so it can reach past the label for a line with overhang.
final class TextLineLayer: CALayer {
  var line: TextLine? {
    didSet {
      preparation = nil
      setNeedsDisplay()
    }
  }

  /// Draws an image of `line` in the background. Set it after the line. The first display takes the image.
  var preparation: TextLinePreparation?

  /// Where the label lays out its text, in the label's coordinates.
  var textRect: CGRect = .zero {
    didSet {
      guard textRect != oldValue else { return }
      setNeedsDisplay()
    }
  }

  var isRightToLeft = false {
    didSet {
      guard isRightToLeft != oldValue else { return }
      setNeedsDisplay()
    }
  }

  // Text changes take effect at once. A layer without a view would animate them.
  override func action(forKey event: String) -> (any CAAction)? {
    return NSNull()
  }

  override func draw(in context: CGContext) {
    guard let line else { return }
    if let preparation {
      // The layer keeps its drawing, so the image is only needed once.
      self.preparation = nil
      if let image = preparation.takeImage(),
         line.draw(image, in: context, rect: textRect, isRightToLeft: isRightToLeft, displayScale: contentsScale) {
        return
      }
    }
    line.draw(in: context, rect: textRect, isRightToLeft: isRightToLeft, displayScale: contentsScale)
  }
}
