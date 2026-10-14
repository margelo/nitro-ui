internal import Foundation
internal import NitroModulesAppleSwift
internal import OSLog
internal import UIKit

class HybridViewController: HybridViewControllerSpec, ViewController {
  private let logger = Logger(
    subsystem: Bundle.main.bundleIdentifier ?? "com.margelo.nitro",
    category: "JavaScript"
  )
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
    guard let otherViewController = other as? any ViewController else {
      throw RuntimeError("`other` is not of type `ViewController`!")
    }
    self.viewController.present(otherViewController.viewController,
                                animated: animated) { [logger] in
      do {
        try completion.callSync()
      } catch {
        logger.error("Presentation completion callback failed: \(error.localizedDescription, privacy: .public)")
      }
    }
  }
  
  func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.dismiss(animated: animated) { [logger] in
      do {
        try completion.callSync()
      } catch {
        logger.error("Dismissal completion callback failed: \(error.localizedDescription, privacy: .public)")
      }
    }
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) { [logger] in
      do {
        try onPress.callSync()
      } catch {
        logger.error("Key press callback failed: \(error.localizedDescription, privacy: .public)")
      }
    }
  }
  
  func removeAllChildren() throws {
    for subview in viewController.view.subviews {
      subview.removeFromSuperview()
    }
  }
}
