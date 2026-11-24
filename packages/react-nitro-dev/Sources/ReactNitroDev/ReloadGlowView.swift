#if DEBUG
import UIKit

final class ReloadGlowView: UIView {
  private let rings = (0..<80).map { _ in CALayer() }

  override init(frame: CGRect) {
    super.init(frame: frame)
    isUserInteractionEnabled = false
    let color = UIColor(red: 0x82 / 255.0, green: 0x32 / 255.0, blue: 1, alpha: 1)
    for (inset, ring) in rings.enumerated() {
      ring.borderColor = color.withAlphaComponent(0.65 * pow(1 - CGFloat(inset) / CGFloat(rings.count), 2)).cgColor
      ring.borderWidth = 1
      ring.cornerCurve = .continuous
      layer.addSublayer(ring)
    }
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    setNeedsLayout()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let radius = window?.screen.displayCornerRadius ?? 0
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for (inset, ring) in rings.enumerated() {
      let distance = CGFloat(inset)
      ring.frame = bounds.insetBy(dx: distance, dy: distance)
      ring.cornerRadius = max(0, radius - distance)
    }
    CATransaction.commit()
  }
}
#endif
