internal import Foundation
internal import NitroModules
internal import NitroModulesCxx
internal import UIKit

final class HybridViewController: HybridViewControllerSpec {
  let viewController = CustomViewController()

  // Created on first access so `viewController.view` isn't loaded at init.
  // Every read must return the same wrapper so its Yoga node keeps its children.
  private lazy var rootView = HybridView(view: viewController.view)

  var view: any HybridViewSpec {
    return rootView
  }

  var window: (any HybridWindowSpec)? {
    guard let window = viewController.viewIfLoaded?.window else { return nil }
    return HybridWindow(window: window)
  }

  var safeAreaInsets: EdgeInsets {
    let insets = viewController.view.safeAreaInsets
    return EdgeInsets(insets)
  }

  func addOnSafeAreaInsetsChangedListener(listener: any Callback<EdgeInsets, Void>) throws -> ListenerSubscription {
    return viewController.addOnSafeAreaInsetsChangedListener { insets in
      do {
        try listener.callSync(insets)
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func present(other: any HybridViewControllerSpec, animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.present(other.viewController,
                                animated: animated) {
      do {
        try completion.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.dismiss(animated: animated) {
      do {
        try completion.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) {
      do {
        try onPress.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
}
