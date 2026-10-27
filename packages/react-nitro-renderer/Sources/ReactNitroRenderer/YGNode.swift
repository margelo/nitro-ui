public import yoga

public struct YGNode: ~Copyable {
  typealias MeasureFunction = (Float, YGMeasureMode, Float, YGMeasureMode) -> YGSize

  public let ref: YGNodeRef
  private let measureContext: MeasureContext?

  public init() {
    ref = YGNodeNew()
    measureContext = nil
  }

  init(measure: @escaping MeasureFunction) {
    ref = YGNodeNew()
    let context = MeasureContext(measure: measure)
    measureContext = context

    // The wrapper owns the context; Yoga only borrows its stable address.
    let unmanagedContext = Unmanaged.passUnretained(context)
    let contextPointer = unmanagedContext.toOpaque()
    YGNodeSetContext(ref, contextPointer)
    YGNodeSetMeasureFunc(ref) { nodeRef, width, widthMode, height, heightMode in
      guard let nodeRef, let contextPointer = YGNodeGetContext(nodeRef) else {
        fatalError("Yoga measure callback is missing its context.")
      }
      let unmanagedContext = Unmanaged<MeasureContext>.fromOpaque(contextPointer)
      let context = unmanagedContext.takeUnretainedValue()
      return context.measure(width, widthMode, height, heightMode)
    }
  }

  deinit {
    withExtendedLifetime(measureContext) {
      YGNodeFree(ref)
    }
  }

  private final class MeasureContext {
    let measure: MeasureFunction

    init(measure: @escaping MeasureFunction) {
      self.measure = measure
    }
  }
}
