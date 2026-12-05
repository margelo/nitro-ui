public import NitroLayout
internal import UIKit

public struct LayoutNode: ~Copyable {
  typealias MeasureFunction = (Float, NLConstraintMode, Float, NLConstraintMode) -> NLSize

  public let ref: NLNodeRef
  private let measureContext: MeasureContext?

  /// Layout rounds frames to the screen's pixels.
  /// A node keeps the scale it was created with, also when its view moves to a screen with another scale.
  private static var pixelsPerPoint: Float {
    let scale = UITraitCollection.current.displayScale
    return scale > 0 ? Float(scale) : 1
  }

  public init() {
    ref = NLCreate(Self.pixelsPerPoint)
    measureContext = nil
  }

  init(measure: @escaping MeasureFunction) {
    ref = NLCreate(Self.pixelsPerPoint)
    let context = MeasureContext(measure: measure)
    measureContext = context
    let unmanaged = Unmanaged.passUnretained(context)
    let pointer = unmanaged.toOpaque()
    NLSetMeasureCallback(ref, pointer) { pointer, width, widthMode, height, heightMode in
      guard let pointer else { fatalError("Missing layout measurement context") }
      let unmanaged = Unmanaged<MeasureContext>.fromOpaque(pointer)
      let context = unmanaged.takeUnretainedValue()
      return context.measure(width, widthMode, height, heightMode)
    }
  }

  var contentInsets: UIEdgeInsets {
    let insets = NLGetInsets(ref)
    let top = CGFloat(insets.top)
    let left = CGFloat(insets.left)
    let bottom = CGFloat(insets.bottom)
    let right = CGFloat(insets.right)
    return UIEdgeInsets(top: top, left: left, bottom: bottom, right: right)
  }

  func bindFrameOwner(_ owner: any HybridViewSpec) {
    // The view owns this node, so its address remains valid for synchronous frame callbacks.
    let unmanaged = Unmanaged.passUnretained(owner as AnyObject)
    let pointer = unmanaged.toOpaque()
    NLSetFrameCallback(ref, pointer) { pointer, x, y, width, height in
      guard let pointer else { fatalError("Missing layout frame owner") }
      let unmanaged = Unmanaged<AnyObject>.fromOpaque(pointer)
      let view = unmanaged.takeUnretainedValue() as! any HybridViewSpec
      let left = Double(x)
      let top = Double(y)
      let frameWidth = Double(width)
      let frameHeight = Double(height)
      let frame = Frame(x: left, y: top, width: frameWidth, height: frameHeight)
      do {
        try view.setFrame(frame: frame)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  deinit {
    withExtendedLifetime(measureContext) {
      NLDestroy(ref)
    }
  }

  private final class MeasureContext {
    let measure: MeasureFunction

    init(measure: @escaping MeasureFunction) {
      self.measure = measure
    }
  }
}
