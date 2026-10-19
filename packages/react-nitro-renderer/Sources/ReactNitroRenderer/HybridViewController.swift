internal import Foundation
internal import NitroModulesAppleSwift
internal import NitroModulesCxx
internal import ReactNitroRuntimeSupport
internal import UIKit

final class HybridViewController: HybridViewControllerSpec {
  let viewController = CustomViewController()
  
  class CustomViewController: UIViewController {
    private var onKeyPressedListeners: [UIKeyCommand: () -> Void] = [:]
    
    func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
      let command = UIKeyCommand(input: key,
                                 modifierFlags: modifiers.toUIKeyModifierFlags(),
                                 action: #selector(handleKeyCommand(_:)))
      self.onKeyPressedListeners[command] = onPress
      self.addKeyCommand(command)
      return ListenerSubscription(remove: .native {
        self.removeKeyCommand(command)
        self.onKeyPressedListeners.removeValue(forKey: command)
      })
    }
    
    @objc func handleKeyCommand(_ command: UIKeyCommand) {
      guard let listener = onKeyPressedListeners[command] else { return }
      listener()
    }
  }

  // Created on first access so `viewController.view` isn't loaded at init.
  // Every read must return the same wrapper so its Yoga node keeps its children.
  private lazy var rootView = HybridView(view: viewController.view)

  var view: any HybridViewSpec {
    return rootView
  }
  
  func present(other: any HybridViewControllerSpec, animated: Bool, completion: any Callback<(), Void>) throws {
    let runtimeContext = try JSRuntimeContext.captureCurrent()
    self.viewController.present(other.viewController,
                                animated: animated) {
      do {
        try runtimeContext.withJSEntry {
          try completion.callSync()
        }
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    let runtimeContext = try JSRuntimeContext.captureCurrent()
    self.viewController.dismiss(animated: animated) {
      do {
        try runtimeContext.withJSEntry {
          try completion.callSync()
        }
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    let runtimeContext = try JSRuntimeContext.captureCurrent()
    return self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) {
      do {
        try runtimeContext.withJSEntry {
          try onPress.callSync()
        }
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  func removeAllChildren() throws {
    for subview in viewController.view.subviews {
      subview.removeFromSuperview()
    }
  }
}
