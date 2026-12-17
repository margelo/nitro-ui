#if DEBUG
import UIKit

@MainActor
final class ReloadAnimation: NSObject {
  static let shared = ReloadAnimation()

  private var presentation: ReloadPresentation?
  private var animator: UIViewPropertyAnimator?
  private var hideRequested = false
  private var finishing = false
  // Most hot updates finish sooner than this, so they don't flash the glow.
  private static let refreshDelay: TimeInterval = 0.15
  private var refreshShownAt: CFTimeInterval = 0

  private override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self, selector: #selector(sceneDidEnterBackground),
      name: UIScene.didEnterBackgroundNotification, object: nil
    )
  }

  func show(mode: ReloadMode) {
    hideRequested = false
    if presentation?.mode == mode && finishing == false { return }
    remove()
    // There is no app to animate during the first launch.
    guard let appWindow = DevTools.appWindow, let scene = appWindow.windowScene,
          scene.activationState == .foregroundActive else {
      DevSession.shared.isReloading = false
      return
    }

    DevSession.shared.isReloading = mode == .reload
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .normal + 1
    window.isUserInteractionEnabled = mode == .reload
    let controller = UIViewController()
    controller.view.backgroundColor = mode == .reload ? .black : .clear
    window.rootViewController = controller

    let view: UIView
    let entrance: UIViewPropertyAnimator
    if mode == .reload {
      let container = UIView(frame: window.bounds)
      container.backgroundColor = .black
      container.layer.cornerCurve = .continuous
      container.layer.cornerRadius = scene.screen.displayCornerRadius
      container.clipsToBounds = true
      updateSnapshot(in: container, afterScreenUpdates: false)
      view = container

      let scale: CGFloat = 0.84
      let label = UILabel()
      label.text = "Loading JS bundle"
      label.font = .systemFont(ofSize: 14, weight: .medium)
      label.textColor = .white
      label.alpha = 0
      label.translatesAutoresizingMaskIntoConstraints = false
      controller.view.addSubview(label)
      NSLayoutConstraint.activate([
        label.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
        // Halfway between the scaled app's bottom edge and the screen's bottom edge.
        NSLayoutConstraint(
          item: label, attribute: .centerY, relatedBy: .equal,
          toItem: controller.view, attribute: .bottom, multiplier: (3 + scale) / 4, constant: 0
        ),
      ])
      presentation = .reload(window: window, content: view, label: label)
      entrance = UIViewPropertyAnimator(duration: 0.35, dampingRatio: 0.98) {
        view.transform = CGAffineTransform(scaleX: scale, y: scale)
        label.alpha = 1
      }
    } else {
      view = ReloadGlowView(frame: window.bounds)
      controller.view.alpha = 0
      presentation = .refresh(window: window, container: controller.view)
      entrance = UIViewPropertyAnimator(duration: 0.4, curve: .easeInOut) {
        controller.view.alpha = 1
      }
      entrance.addCompletion { _ in
        let pulse = CABasicAnimation(keyPath: "opacity")
        pulse.fromValue = 1
        pulse.toValue = 0
        pulse.duration = 0.4
        pulse.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        pulse.autoreverses = true
        pulse.repeatCount = .infinity
        view.layer.add(pulse, forKey: "pulse")
      }
    }
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    controller.view.insertSubview(view, at: 0)
    window.isHidden = false
    controller.view.layoutIfNeeded()
    animator = entrance
    entrance.addCompletion { [self] _ in
      guard presentation?.window === window else { return }
      animator = nil
      if hideRequested { finish() }
    }
    if mode == .refresh {
      refreshShownAt = CACurrentMediaTime()
      // Core Animation starts the delayed glow even while JavaScript blocks the main thread.
      entrance.startAnimation(afterDelay: Self.refreshDelay)
    } else {
      entrance.startAnimation()
    }
    // Submit before JavaScript can block the main thread.
    CATransaction.flush()
  }

  func hide() {
    // The glow hasn't started yet, so there is nothing to fade out.
    if presentation?.mode == .refresh, finishing == false, CACurrentMediaTime() - refreshShownAt < Self.refreshDelay {
      return cancel()
    }
    hideRequested = true
    if animator == nil { finish() }
  }

  private func finish() {
    guard let presentation, finishing == false else { return }
    finishing = true
    if case .reload(_, let content, _) = presentation {
      updateSnapshot(in: content, afterScreenUpdates: true)
    }
    let exit = UIViewPropertyAnimator(duration: 0.3, curve: .easeInOut) {
      switch presentation {
      case .reload(_, let content, let label):
        content.transform = .identity
        label.alpha = 0
      case .refresh(_, let container):
        container.alpha = 0
      }
    }
    animator = exit
    exit.addCompletion { [self] _ in
      if self.presentation?.window === presentation.window {
        animator = nil
        cancel()
      }
    }
    exit.startAnimation()
  }

  private func updateSnapshot(in view: UIView, afterScreenUpdates: Bool) {
    guard let snapshot = DevTools.appWindow?.snapshotView(afterScreenUpdates: afterScreenUpdates) else { return }
    view.subviews.forEach { $0.removeFromSuperview() }
    snapshot.frame = view.bounds
    snapshot.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(snapshot)
  }

  @objc private func sceneDidEnterBackground(_ notification: Notification) {
    if notification.object as? UIWindowScene === presentation?.window.windowScene { cancel() }
  }

  func cancel() {
    remove()
    DevSession.shared.isReloading = false
  }

  private func remove() {
    animator?.stopAnimation(true)
    animator = nil
    presentation?.window.isHidden = true
    presentation = nil
    hideRequested = false
    finishing = false
  }
}
#endif
