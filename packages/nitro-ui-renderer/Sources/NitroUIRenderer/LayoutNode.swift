public import NitroLayout
internal import UIKit

public struct LayoutNode: ~Copyable {
  typealias MeasureFunction = (Float, NLConstraintMode, Float, NLConstraintMode) -> NLSize

  /// Pixels per point for new nodes, so layout rounds frames to the screen's pixel grid rather than to whole points.
  /// Set from the window scene before JavaScript renders into it. Views and their nodes are created on the main thread.
  static var pixelsPerPoint: Float = 1

  static func useDisplayScale(of scene: UIWindowScene) {
    let scale = scene.traitCollection.displayScale
    if scale > 0 {
      pixelsPerPoint = Float(scale)
    }
  }

  public let ref: NLNodeRef
  private let measureContext: MeasureContext?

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
