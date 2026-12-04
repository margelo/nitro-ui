#if DEBUG
import UIKit

/// Passes touches outside the overlay through to the app.
final class PassthroughWindow: UIWindow {
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    let view = super.hitTest(point, with: event)
    return view === rootViewController?.view ? nil : view
  }
}
#endif
