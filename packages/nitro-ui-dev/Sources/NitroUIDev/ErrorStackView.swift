#if DEBUG
import UIKit

final class ErrorStackView: UIStackView {
  private weak var scrollView: UIScrollView?

  init(scrollView: UIScrollView) {
    self.scrollView = scrollView
    super.init(frame: .zero)
    axis = .vertical
    spacing = 8
  }

  required init(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  func update(_ frames: [ErrorStackFrame]) {
    arrangedSubviews.forEach { $0.removeFromSuperview() }
    let title = UILabel()
    title.text = "Call Stack"
    title.font = .preferredFont(forTextStyle: .headline)
    title.adjustsFontForContentSizeCategory = true
    addArrangedSubview(title)
    for frame in frames where frame.internal == false { addArrangedSubview(row(frame)) }
    let framework = frames.filter(\.internal)
    if framework.isEmpty == false {
      let rows = UIStackView(arrangedSubviews: framework.map(row))
      rows.axis = .vertical
      rows.spacing = 8
      rows.alpha = 0
      rows.translatesAutoresizingMaskIntoConstraints = false
      let container = UIView()
      container.clipsToBounds = true
      container.addSubview(rows)
      let height = container.heightAnchor.constraint(equalToConstant: 0)
      NSLayoutConstraint.activate([
        rows.topAnchor.constraint(equalTo: container.topAnchor),
        rows.leadingAnchor.constraint(equalTo: container.leadingAnchor),
        rows.trailingAnchor.constraint(equalTo: container.trailingAnchor),
        height,
      ])
      var style = UIButton.Configuration.plain()
      style.title = "Framework frames (\(framework.count))"
      style.contentInsets.leading = 18
      style.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
        var attributes = attributes
        attributes.font = UIFont.preferredFont(forTextStyle: .footnote)
        return attributes
      }
      style.baseForegroundColor = .secondaryLabel
      let toggle = UIButton(configuration: style)
      toggle.contentHorizontalAlignment = .leading
      let chevron = UIImageView(image: UIImage(systemName: "chevron.right"))
      chevron.preferredSymbolConfiguration = .init(pointSize: 11, weight: .medium)
      chevron.tintColor = .secondaryLabel
      chevron.contentMode = .center
      chevron.translatesAutoresizingMaskIntoConstraints = false
      toggle.addSubview(chevron)
      NSLayoutConstraint.activate([
        chevron.leadingAnchor.constraint(equalTo: toggle.leadingAnchor),
        chevron.centerYAnchor.constraint(equalTo: toggle.centerYAnchor),
        chevron.widthAnchor.constraint(equalToConstant: 12),
        chevron.heightAnchor.constraint(equalToConstant: 14),
      ])
      toggle.addAction(UIAction { [weak self, weak rows, weak chevron] _ in
        guard let self, let rows, let chevron else { return }
        self.toggleFrameworkRows(rows, in: container, height: height, chevron: chevron)
      }, for: .touchUpInside)
      addArrangedSubview(toggle)
      addArrangedSubview(container)
    }
    if frames.isEmpty {
      let empty = UILabel()
      empty.text = "No call stack available."
      empty.font = .preferredFont(forTextStyle: .subheadline)
      empty.textColor = .secondaryLabel
      addArrangedSubview(empty)
    }
  }

  private func toggleFrameworkRows(_ rows: UIStackView, in container: UIView, height: NSLayoutConstraint, chevron: UIImageView) {
    guard let scrollView,
          container.layer.mask == nil else { return }
    scrollView.layoutIfNeeded()
    let expanded = height.constant == 0
    let rowsHeight = expanded ? ceil(rows.systemLayoutSizeFitting(
      CGSize(width: bounds.width, height: UIView.layoutFittingCompressedSize.height),
      withHorizontalFittingPriority: .required,
      verticalFittingPriority: .fittingSizeLevel
    ).height) : height.constant
    let offset = scrollView.contentOffset
    if expanded {
      UIView.performWithoutAnimation {
        height.constant = rowsHeight
        scrollView.layoutIfNeeded()
        scrollView.contentOffset = offset
      }
    }

    let mask = CALayer()
    mask.backgroundColor = UIColor.black.cgColor
    mask.anchorPoint = CGPoint(x: 0.5, y: 0)
    mask.position = CGPoint(x: container.bounds.midX, y: 0)
    mask.bounds = CGRect(x: 0, y: 0, width: container.bounds.width, height: expanded ? rowsHeight : 0)
    container.layer.mask = mask
    let reveal = CABasicAnimation(keyPath: "bounds.size.height")
    reveal.fromValue = expanded ? 0 : rowsHeight
    reveal.toValue = expanded ? rowsHeight : 0
    reveal.duration = 0.22
    reveal.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
    CATransaction.begin()
    CATransaction.setCompletionBlock {
      if expanded == false {
        UIView.performWithoutAnimation {
          height.constant = 0
          scrollView.layoutIfNeeded()
          let maxY = max(0, scrollView.contentSize.height - scrollView.bounds.height)
          scrollView.contentOffset.y = min(offset.y, maxY)
        }
      }
      container.layer.mask = nil
    }
    mask.add(reveal, forKey: "reveal")
    CATransaction.commit()
    UIView.animate(withDuration: 0.22, delay: 0, options: [.beginFromCurrentState, .curveEaseInOut]) {
      rows.alpha = expanded ? 1 : 0
      chevron.transform = expanded ? CGAffineTransform(rotationAngle: .pi / 2) : .identity
    }
  }

  private func row(_ frame: ErrorStackFrame) -> UIButton {
    var style = UIButton.Configuration.plain()
    style.title = frame.name
    style.subtitle = "\(frame.file):\(frame.line):\(frame.column)"
    style.titleLineBreakMode = .byTruncatingMiddle
    style.subtitleLineBreakMode = .byTruncatingMiddle
    style.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
      var attributes = attributes
      attributes.font = UIFont.preferredFont(forTextStyle: .subheadline)
      attributes.foregroundColor = UIColor.label
      return attributes
    }
    style.subtitleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
      var attributes = attributes
      attributes.font = UIFont.preferredFont(forTextStyle: .caption1)
      attributes.foregroundColor = UIColor.secondaryLabel
      return attributes
    }
    style.titlePadding = 4
    style.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 12, bottom: 10, trailing: 12)
    style.background.backgroundColor = .tertiarySystemFill
    style.background.cornerRadius = 12
    let button = UIButton(configuration: style)
    button.contentHorizontalAlignment = .leading
    button.isUserInteractionEnabled = frame.editorLocation != nil
    if let location = frame.editorLocation {
      button.addAction(UIAction { _ in ErrorEditor.open(location) }, for: .touchUpInside)
    }
    return button
  }
}
#endif
