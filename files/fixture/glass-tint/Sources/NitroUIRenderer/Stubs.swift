// Minimal test doubles for the NitroUIRenderer View protocol surface used by the glass view.
public import UIKit

public final class LayoutNode {
  public init() {}
}

public protocol HybridGestureRecognizerSpec: AnyObject {}

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  associatedtype AllowedChildrenType
  var view: ViewType { get }
  var layoutNode: LayoutNode { get }
  var parentReference: (any HybridViewSpec)? { get set }
  var gestureRecognizers: [any HybridGestureRecognizerSpec] { get set }
}

public protocol HybridViewSpec: View {}

// Mirrors the renderer's default no-op afterUpdate in `public extension View`.
public extension View {
  func afterUpdate() {}
}
