#if DEBUG
import UIKit

enum ReloadMode {
  case reload
  case refresh
}

enum ReloadPresentation {
  case reload(window: UIWindow, content: UIView, label: UILabel)
  case refresh(window: UIWindow, container: UIView)

  var window: UIWindow {
    switch self {
    case .reload(let window, _, _), .refresh(let window, _):
      return window
    }
  }

  var mode: ReloadMode {
    switch self {
    case .reload: return .reload
    case .refresh: return .refresh
    }
  }
}
#endif
