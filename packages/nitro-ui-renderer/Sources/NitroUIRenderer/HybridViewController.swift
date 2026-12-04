internal import Foundation
public import NitroModules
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
  // Every read must return the same wrapper so its layout node keeps its children.
  private lazy var rootView = HybridView(view: viewController.view)

  public var view: any HybridViewSpec {
    return rootView
  }

  public var keyboardInset: Double {
    return controller.keyboard.inset
  }

  public func addOnKeyboardInsetChangedListener(listener: any Callback<Double, Void>) throws -> ListenerSubscription {
    return controller.keyboard.addInsetListener { inset in
      do {
        try listener.callSync(inset)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  public var keyboardHeight: Double {
    return controller.keyboard.height
  }

  public func addOnKeyboardHeightChangedListener(listener: any Callback<(Double, Double), Void>) throws -> ListenerSubscription {
    return controller.keyboard.addHeightListener { height, targetHeight in
      do {
        try listener.callSync(height, targetHeight)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  public func addOnSizeChangedListener(listener: any Callback<Size, Void>) throws -> ListenerSubscription {
    return controller.addOnSizeChangedListener { size in
      do {
        try listener.callSync(size)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  public func addOnSafeAreaInsetsChangedListener(listener: any Callback<EdgeInsets, Void>) throws -> ListenerSubscription {
    return controller.addOnSafeAreaInsetsChangedListener { insets in
      do {
        try listener.callSync(insets)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
  
  public func present(other: any HybridViewControllerSpec, animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.present(other.viewController,
                                animated: animated) {
      do {
        try completion.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
  
  public func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.dismiss(animated: animated) {
      do {
        try completion.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
  
  public func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    controller.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) {
      do {
        try onPress.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}
