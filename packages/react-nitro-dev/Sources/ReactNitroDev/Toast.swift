#if DEBUG
import UIKit

/// A pink glass pill that slides in below the status bar.
@MainActor
final class Toast: NSObject {
  static let shared = Toast()

  private var window: UIWindow?
  private var animator: UIViewPropertyAnimator?
  private var content: (message: String, symbol: String)?
  private var onPress: (() -> Void)?

  func show(_ message: String, symbol: String, onPress: (() -> Void)?) {
    guard Launcher.shared.isVisible == false else { return }
    if let content, content.message == message && content.symbol == symbol {
      self.onPress = onPress
      return
    }
    remove()
    guard let scene = DevTools.scene, scene.activationState == .foregroundActive else { return }

    let window = PassthroughWindow(windowScene: scene)
    // Above the app, below the error sheet. Never key, so ⌘R still reaches the app.
    window.windowLevel = .alert - 1
    let controller = UIViewController()
    window.rootViewController = controller
    let pill = makePill(message, symbol: symbol)
    controller.view.addSubview(pill)
    NSLayoutConstraint.activate([
      pill.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
      pill.topAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.topAnchor, constant: 8),
      pill.widthAnchor.constraint(lessThanOrEqualTo: controller.view.widthAnchor, constant: -32),
    ])
    window.isHidden = false
    controller.view.layoutIfNeeded()
    pill.transform = CGAffineTransform(translationX: 0, y: -pill.frame.maxY)
    self.window = window
    content = (message, symbol)
    self.onPress = onPress
    let entrance = UIViewPropertyAnimator(duration: 0.5, dampingRatio: 0.75) { pill.transform = .identity }
    animator = entrance
    entrance.addCompletion { [weak self] _ in
      guard self?.window === window else { return }
      self?.animator = nil
    }
    entrance.startAnimation()
  }

  func hide(animated: Bool = true) {
    if animated == false { return remove() }
    guard content != nil, let window, let pill = window.rootViewController?.view.subviews.first else { return }
    content = nil
    onPress = nil
    animator?.stopAnimation(true)
    let exit = UIViewPropertyAnimator(duration: 0.25, curve: .easeIn) {
      pill.transform = CGAffineTransform(translationX: 0, y: -pill.frame.maxY)
    }
    animator = exit
    exit.addCompletion { [weak self] _ in
      guard let self, self.window === window else { return }
      self.animator = nil
      self.remove()
    }
    exit.startAnimation()
  }

  private func remove() {
    animator?.stopAnimation(true)
    animator = nil
    window?.isHidden = true
    window = nil
    content = nil
    onPress = nil
  }

  private func makePill(_ message: String, symbol: String) -> UIView {
    let pill = UIVisualEffectView()
    if #available(iOS 26, *) {
      let glass = UIGlassEffect(style: .regular)
      glass.tintColor = UIColor.systemPink.withAlphaComponent(0.7)
      glass.isInteractive = true
      pill.effect = glass
    } else {
      pill.effect = UIBlurEffect(style: .systemThinMaterial)
      pill.contentView.backgroundColor = UIColor.systemPink.withAlphaComponent(0.85)
    }
    pill.layer.cornerRadius = 18
    pill.layer.cornerCurve = .continuous
    pill.clipsToBounds = true
    pill.translatesAutoresizingMaskIntoConstraints = false
    pill.isAccessibilityElement = true
    pill.accessibilityLabel = message
    pill.accessibilityTraits = .button
    pill.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(press)))

    let icon = UIImageView(image: UIImage(systemName: symbol))
    icon.preferredSymbolConfiguration = UIImage.SymbolConfiguration(pointSize: 13, weight: .semibold)
    let label = UILabel()
    label.text = message
    label.font = .systemFont(ofSize: 14, weight: .semibold)
    label.textColor = .white
    let content = UIStackView(arrangedSubviews: [icon, label])
    content.spacing = 6
    content.alignment = .center
    content.tintColor = .white
    content.translatesAutoresizingMaskIntoConstraints = false
    pill.contentView.addSubview(content)
    NSLayoutConstraint.activate([
      pill.heightAnchor.constraint(equalToConstant: 36),
      content.centerYAnchor.constraint(equalTo: pill.contentView.centerYAnchor),
      content.leadingAnchor.constraint(equalTo: pill.contentView.leadingAnchor, constant: 14),
      content.trailingAnchor.constraint(equalTo: pill.contentView.trailingAnchor, constant: -16),
    ])
    return pill
  }

  @objc private func press() {
    onPress?()
  }
}

#endif
