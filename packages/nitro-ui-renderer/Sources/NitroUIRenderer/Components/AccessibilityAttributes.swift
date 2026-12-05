//
//  AccessibilityAttributes.swift
//  NitroUIRenderer
//

public import UIKit
internal import NitroModules

/// Accessibility props that UIKit combines into one value, such as traits.
/// Each hybrid view stores one so the props can be read back and cleared.
public struct AccessibilityAttributes {
  var role: AccessibilityRole?
  var disabled = false
  var selected = false
  var checked: AccessibilityCheckedState?
  var expanded: Bool?
  var busy = false
  var valueMin: Double?
  var valueMax: Double?
  var valueNow: Double?
  var valueText: String?
  var actions: [AccessibilityAction]?
  var onAction: (any Callback<(String), Void>)?
  /// The traits the view had before a prop first changed them, restored when the props are cleared.
  var defaultTraits: UIAccessibilityTraits?

  var traits: UIAccessibilityTraits {
    var traits = role?.traits ?? defaultTraits ?? []
    if disabled { traits.insert(.notEnabled) }
    if selected { traits.insert(.selected) }
    return traits
  }

  /// What VoiceOver reads after the label: the value, then the states UIKit has no traits for.
  var value: String? {
    var parts: [String] = []
    if let rangeValue { parts.append(rangeValue) }
    switch checked {
    case .checked: parts.append("checked")
    case .unchecked: parts.append("unchecked")
    case .mixed: parts.append("mixed")
    case nil: break
    }
    if #unavailable(iOS 18.0), let expanded {
      parts.append(expanded ? "expanded" : "collapsed")
    }
    if busy { parts.append("busy") }
    return parts.isEmpty ? nil : parts.joined(separator: ", ")
  }

  /// The text, or the current value as a percentage of the range like `UISlider` reads it.
  private var rangeValue: String? {
    if let valueText { return valueText }
    guard let valueNow else { return nil }
    if let valueMin, let valueMax, valueMax > valueMin {
      let fraction = (valueNow - valueMin) / (valueMax - valueMin)
      return fraction.formatted(.percent.precision(.fractionLength(0)))
    }
    return valueNow.formatted()
  }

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
