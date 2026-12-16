import Foundation

struct UIAccessibilityTraits: OptionSet {
  let rawValue: UInt64
  static let button = UIAccessibilityTraits(rawValue: 1 << 0)
  static let toggleButton = UIAccessibilityTraits(rawValue: 1 << 1)
  static let link = UIAccessibilityTraits(rawValue: 1 << 2)
  static let searchField = UIAccessibilityTraits(rawValue: 1 << 3)
  static let image = UIAccessibilityTraits(rawValue: 1 << 4)
  static let adjustable = UIAccessibilityTraits(rawValue: 1 << 5)
  static let header = UIAccessibilityTraits(rawValue: 1 << 6)
  static let updatesFrequently = UIAccessibilityTraits(rawValue: 1 << 7)
  static let tabBar = UIAccessibilityTraits(rawValue: 1 << 8)
  static let notEnabled = UIAccessibilityTraits(rawValue: 1 << 9)
  static let selected = UIAccessibilityTraits(rawValue: 1 << 10)
}

enum AccessibilityCheckedState { case checked, unchecked, mixed }

enum AccessibilityRole {
  case button, checkbox, combobox, menuitem, radio, tab, `switch`, link, searchbox, img, slider, spinbutton, heading, progressbar, timer, tablist, alert, dialog, grid, group, list, listitem, menu, menubar, radiogroup, scrollbar, toolbar
}
