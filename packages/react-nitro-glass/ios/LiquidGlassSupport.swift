internal import UIKit

enum LiquidGlassSupport {
  static let isSupported: Bool = {
    guard #available(iOS 26.0, *) else {
      return false
    }
    // React Nitro apps build with the iOS 27 SDK, so iOS 27 ignores UIDesignRequiresCompatibility.
    if #available(iOS 27.0, *) {
      return true
    }
    // An absent key means the app uses the new design.
    let requiresCompatibility = Bundle.main.object(forInfoDictionaryKey: "UIDesignRequiresCompatibility") as? Bool ?? false
    return !requiresCompatibility
  }()
}
