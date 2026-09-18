import NitroModulesAppleSwift
import UIKit

class HybridViewController: HybridViewControllerSpec, ViewController {
  let viewController = CustomViewController()
  
  class CustomViewController: UIViewController {
    private var onKeyPressedListeners: [UIKeyCommand: () -> Void] = [:]
    
    func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
      let command = UIKeyCommand(input: key,
                                 modifierFlags: modifiers.toUIKeyModifierFlags(),
                                 action: #selector(handleKeyCommand(_:)))
      self.onKeyPressedListeners[command] = onPress
      self.addKeyCommand(command)
      return ListenerSubscription {
        self.removeKeyCommand(command)
        self.onKeyPressedListeners.removeValue(forKey: command)
      }
    }
    
    @objc func handleKeyCommand(_ command: UIKeyCommand) {
      guard let listener = onKeyPressedListeners[command] else { return }
      listener()
    }
  }

  var view: any HybridViewSpec {
    return HybridView(view: viewController.view)
  }
  
  func present(other: any HybridViewControllerSpec, animated: Bool, completion: @escaping () -> Void) throws {
    guard let otherViewController = other as? any ViewController else {
      throw RuntimeError("`other` is not of type `ViewController`!")
    }
    self.viewController.present(otherViewController.viewController,
                                animated: animated,
                                completion: completion)
  }
  
  func dismiss(animated: Bool, completion: @escaping () -> Void) throws {
    self.viewController.dismiss(animated: animated,
                                completion: completion)
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) throws -> ListenerSubscription {
    self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers,
                                                onPress: onPress)
  }
  
  func removeAllChildren() throws {
    for subview in viewController.view.subviews {
      subview.removeFromSuperview()
    }
  }
}
