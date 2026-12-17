//
//  AccessibilityActions.swift
//  NitroUIRenderer
//

public import UIKit
public import NitroModules

/// A view that UIKit asks directly for the standard accessibility actions, such as
/// `accessibilityIncrement()`. Views that don't conform only get custom actions.
protocol AccessibilityActionPerforming: AnyObject {
  /// Returns whether the view declared and performed the named action.
  var performAccessibilityAction: ((String) -> Bool)? { get set }
}

enum AccessibilityActionNames {
  /// The actions UIKit asks the view for instead of listing them as custom actions.
  static let standard: Set<String> = ["activate", "increment", "decrement", "escape", "magicTap"]
}

// Callback is a NitroModules type, so these members need its public import.
public extension View {
  var accessibilityActions: [AccessibilityAction]? {
    get { accessibilityAttributes.actions }
    set {
      accessibilityAttributes.actions = newValue
      updateAccessibilityActions()
    }
  }

  var onAccessibilityAction: (any Callback<(String), Void>)? {
    get { accessibilityAttributes.onAction }
    set {
      accessibilityAttributes.onAction = newValue
      updateAccessibilityActions()
    }
  }

  /// The closures capture the callback, not this hybrid view. React clears the callback when it
  /// deletes the view, which breaks a cycle through a callback that captures the view.
  private func updateAccessibilityActions() {
    let performer = view as? any AccessibilityActionPerforming
    guard let onAction = accessibilityAttributes.onAction,
          let actions = accessibilityAttributes.actions,
          !actions.isEmpty else {
      view.accessibilityCustomActions = nil
      performer?.performAccessibilityAction = nil
      return
    }
    let perform: (String) -> Bool = { name in
      do {
        try onAction.callSync(name)
        return true
      } catch {
        return false
      }
    }
    let standardNames = AccessibilityActionNames.standard
    view.accessibilityCustomActions = actions
      .filter { !standardNames.contains($0.name) }
      .map { action in
        UIAccessibilityCustomAction(name: action.label ?? action.name) { _ in perform(action.name) }
      }
    let declaredStandardNames = standardNames.intersection(actions.map(\.name))
    if declaredStandardNames.isEmpty {
      performer?.performAccessibilityAction = nil
    } else {
      performer?.performAccessibilityAction = { name in
        declaredStandardNames.contains(name) && perform(name)
      }
    }
  }
}
