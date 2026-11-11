#if DEBUG
import UIKit

final class DevMenuHeaderView: UIView {
  init(onClose: @escaping () -> Void) {
    super.init(frame: .zero)

    let icon = UIImageView(image: Self.appIcon())
    icon.contentMode = .scaleAspectFit
    icon.layer.cornerRadius = DevMenuStyle.cornerRadius
    icon.layer.cornerCurve = .continuous
    icon.clipsToBounds = true
    icon.isAccessibilityElement = false
    if icon.image == nil {
      icon.image = UIImage(systemName: "app.fill")
      icon.preferredSymbolConfiguration = .init(pointSize: 22, weight: .regular)
      icon.backgroundColor = DevMenuStyle.rowColor
      icon.tintColor = DevMenuStyle.iconColor
      icon.contentMode = .center
    }

    let name = UILabel()
    name.text = Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String
      ?? Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String
      ?? "React Nitro"
    name.font = UIFontMetrics(forTextStyle: .headline).scaledFont(for: .systemFont(ofSize: 20, weight: .semibold))
    name.adjustsFontForContentSizeCategory = true
    name.textColor = DevMenuStyle.textColor
    name.numberOfLines = 0
    name.accessibilityTraits = .header

    let version = UILabel()
    if let appVersion = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String {
      version.text = "Version \(appVersion)"
    } else {
      version.text = "Development build"
    }
    version.font = UIFontMetrics(forTextStyle: .subheadline).scaledFont(for: .systemFont(ofSize: 14))
    version.adjustsFontForContentSizeCategory = true
    version.textColor = .secondaryLabel
    version.numberOfLines = 0

    let labels = UIStackView(arrangedSubviews: [name, version])
    labels.axis = .vertical
    labels.spacing = 3

    let close = UIButton(type: .system)
    var configuration: UIButton.Configuration
    if #available(iOS 26, *) {
      configuration = .glass()
    } else {
      configuration = .gray()
    }
    configuration.cornerStyle = .capsule
    close.configuration = configuration
    close.accessibilityLabel = "Close dev menu"
    close.addAction(UIAction { _ in onClose() }, for: .touchUpInside)

    let closeSymbol = UIImage.SymbolConfiguration(pointSize: 14, weight: .semibold)
    let closeIcon = UIImageView(image: UIImage(systemName: "xmark", withConfiguration: closeSymbol))
    closeIcon.contentMode = .center
    closeIcon.tintColor = DevMenuStyle.iconColor
    closeIcon.isAccessibilityElement = false
    closeIcon.translatesAutoresizingMaskIntoConstraints = false
    close.addSubview(closeIcon)

    let content = UIStackView(arrangedSubviews: [icon, labels, close])
    content.spacing = 12
    content.alignment = .center
    content.translatesAutoresizingMaskIntoConstraints = false
    addSubview(content)
    NSLayoutConstraint.activate([
      icon.widthAnchor.constraint(equalToConstant: 44),
      icon.heightAnchor.constraint(equalToConstant: 44),
      close.widthAnchor.constraint(equalToConstant: 44),
      close.heightAnchor.constraint(equalToConstant: 44),
      closeIcon.centerXAnchor.constraint(equalTo: close.centerXAnchor),
      closeIcon.centerYAnchor.constraint(equalTo: close.centerYAnchor),
      closeIcon.widthAnchor.constraint(equalToConstant: 20),
      closeIcon.heightAnchor.constraint(equalToConstant: 20),
      content.topAnchor.constraint(equalTo: topAnchor),
      content.leadingAnchor.constraint(equalTo: leadingAnchor),
      content.trailingAnchor.constraint(equalTo: trailingAnchor),
      content.bottomAnchor.constraint(equalTo: bottomAnchor),
    ])
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  private static func appIcon() -> UIImage? {
    let icons = Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any]
    let primaryIcon = icons?["CFBundlePrimaryIcon"] as? [String: Any]
    guard let iconName = (primaryIcon?["CFBundleIconFiles"] as? [String])?.last else { return nil }
    return UIImage(named: iconName)
  }
}
#endif
