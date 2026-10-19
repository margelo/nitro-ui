internal import ObjectiveC
public import UIKit

private var hybridViewKey: UInt8 = 0

private final class WeakHybridView {
  weak var value: (any HybridViewSpec)?

  init(_ value: any HybridViewSpec) {
    self.value = value
  }
}

public extension UIView {
  /// The original hybrid that owns this view, or `nil` if it has no live owner.
  var hybridView: (any HybridViewSpec)? {
    let reference = objc_getAssociatedObject(self, &hybridViewKey) as? WeakHybridView
    return reference?.value
  }
}

internal extension View where Self: HybridViewSpec {
  func attachHybridView() {
    #if NITRO_DEBUG
    let existingReference = objc_getAssociatedObject(view, &hybridViewKey)
    assert(existingReference == nil, "This UIView is already registered to a hybrid view.")
    #endif
    let reference = WeakHybridView(self)
    objc_setAssociatedObject(view, &hybridViewKey, reference, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
  }
}
