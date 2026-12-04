#if DEBUG
import UIKit

@MainActor
enum DevTools {
  static weak var scene: UIWindowScene?

  /// The visible app window in the app's scene. Dev windows sit above the normal level.
  static var appWindow: UIWindow? {
    scene?.windows.first { $0.windowLevel == .normal && $0.isHidden == false }
  }
}
#endif
