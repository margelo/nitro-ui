internal import Foundation
public import NitroModules
internal import NitroModulesCxx
public import UIKit

public final class HybridViewController: HybridViewControllerSpec {
  private let controller = CustomViewController()

  public var viewController: UIViewController {
    return controller
  }

  public override init() throws {
    try super.init()
  }

  // Created on first access so `viewController.view` isn't loaded at init.
  // Every read must return the same wrapper so its Yoga node keeps its children.
  private lazy var rootView = HybridView(view: viewController.view)

  public var view: any HybridViewSpec {
    return rootView
  }

  public func addOnSafeAreaInsetsChangedListener(listener: any Callback<EdgeInsets, Void>) throws -> ListenerSubscription {
    return controller.addOnSafeAreaInsetsChangedListener { insets in
      do {
        try listener.callSync(insets)
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  public func present(other: any HybridViewControllerSpec, animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.present(other.viewController,
                                animated: animated) {
      do {
        try completion.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  public func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.dismiss(animated: animated) {
      do {
        try completion.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
  
  public func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    controller.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) {
      do {
        try onPress.callSync()
      } catch {
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, error.toCpp())
      }
    }
  }
}
