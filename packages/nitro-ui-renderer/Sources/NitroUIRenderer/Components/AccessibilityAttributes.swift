//
//  AccessibilityAttributes.swift
//  NitroUIRenderer
//

public import UIKit

/// Accessibility props that UIKit combines into one value, such as traits.
/// Each hybrid view stores one so the props can be read back and cleared.
public struct AccessibilityAttributes {
  var role: AccessibilityRole?
  /// The traits the view had before a prop first changed them, restored when the props are cleared.
  var defaultTraits: UIAccessibilityTraits?

  public init() {}
}

extension AccessibilityRole {
  var traits: UIAccessibilityTraits {
    switch self {
    case .button, .checkbox, .combobox, .menuitem, .radio, .tab:
      return .button
    case .switch:
      if #available(iOS 17.0, *) {
        return .toggleButton
      }
      return .button
    case .link:
      return .link
    case .searchbox:
      return .searchField
    case .img:
      return .image
    case .slider, .spinbutton:
      return .adjustable
    case .heading:
      return .header
    case .progressbar, .timer:
      return .updatesFrequently
    case .tablist:
      return .tabBar
    case .alert, .dialog, .grid, .group, .list, .listitem, .menu, .menubar, .radiogroup, .scrollbar, .toolbar:
      return []
    }
  }
}
