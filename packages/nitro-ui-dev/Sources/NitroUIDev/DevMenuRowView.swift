#if DEBUG
import UIKit

final class DevMenuRowView: UIControl {
  private let icon = UIImageView()
  private let titleLabel = UILabel()
  private let subtitleLabel = UILabel()

  override var isHighlighted: Bool {
    didSet { alpha = isHighlighted ? 0.7 : 1 }
  }

  init(title: String, subtitle: String? = nil, symbol: String, onPress: (() -> Void)? = nil) {
    super.init(frame: .zero)
    backgroundColor = DevMenuStyle.rowColor
    layer.cornerRadius = DevMenuStyle.cornerRadius
    layer.cornerCurve = .continuous
    clipsToBounds = true
    isAccessibilityElement = true
    isUserInteractionEnabled = onPress != nil
    accessibilityTraits = onPress == nil ? .staticText : .button
    if let onPress {
      addAction(UIAction { _ in onPress() }, for: .touchUpInside)
    }

    icon.contentMode = .center
    icon.isAccessibilityElement = false
    titleLabel.font = DevMenuStyle.font
    titleLabel.adjustsFontForContentSizeCategory = true
    titleLabel.textColor = DevMenuStyle.textColor
    titleLabel.numberOfLines = 0
    subtitleLabel.font = UIFontMetrics(forTextStyle: .subheadline).scaledFont(for: .systemFont(ofSize: 13))
    subtitleLabel.adjustsFontForContentSizeCategory = true
    subtitleLabel.textColor = .secondaryLabel
    subtitleLabel.numberOfLines = 0

    let labels = UIStackView(arrangedSubviews: [titleLabel, subtitleLabel])
    labels.axis = .vertical
    labels.spacing = 3
    let content = UIStackView(arrangedSubviews: [icon, labels])
    content.alignment = .center
    content.spacing = 12
    content.isUserInteractionEnabled = false
    content.translatesAutoresizingMaskIntoConstraints = false
    addSubview(content)
    NSLayoutConstraint.activate([
      icon.widthAnchor.constraint(equalToConstant: 20),
      icon.heightAnchor.constraint(equalToConstant: 20),
      content.topAnchor.constraint(equalTo: topAnchor, constant: 12),
      content.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 16),
      content.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -16),
      content.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -12),
      heightAnchor.constraint(greaterThanOrEqualToConstant: 52),
    ])
    configure(title: title, subtitle: subtitle, symbol: symbol, iconColor: DevMenuStyle.iconColor)
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  func configure(title: String, subtitle: String? = nil, symbol: String, iconColor: UIColor) {
    titleLabel.text = title
    subtitleLabel.text = subtitle
    subtitleLabel.isHidden = subtitle == nil
    let configuration = UIImage.SymbolConfiguration(pointSize: DevMenuStyle.iconSize, weight: .regular)
    icon.image = UIImage(systemName: symbol, withConfiguration: configuration)
    icon.tintColor = iconColor
    accessibilityLabel = title
    accessibilityValue = subtitle
  }

  override func accessibilityActivate() -> Bool {
    guard isUserInteractionEnabled else { return false }
    sendActions(for: .touchUpInside)
    return true
  }

  override func beginTracking(_ touch: UITouch, with event: UIEvent?) -> Bool {
    isHighlighted = true
    return true
  }

  override func continueTracking(_ touch: UITouch, with event: UIEvent?) -> Bool {
    isHighlighted = bounds.contains(touch.location(in: self))
    return true
  }

  override func endTracking(_ touch: UITouch?, with event: UIEvent?) {
    isHighlighted = false
  }

  override func cancelTracking(with event: UIEvent?) {
    isHighlighted = false
  }
}
#endif
