internal import UIKit

/// The labels of the visible accessibility elements under a glass view's `contentView`, joined with commas.
/// A glass view keeps its children in `contentView`, so `NativeContainerView`'s walk of its own subviews doesn't
/// reach them. This reads them the same way: hidden children are skipped and groups are searched.
func joinedAccessibilityLabel(in contentView: UIView) -> String? {
  var labels: [String] = []
  appendAccessibilityLabels(in: contentView, to: &labels)
  return labels.isEmpty ? nil : labels.joined(separator: ", ")
}

private func appendAccessibilityLabels(in parent: UIView, to labels: inout [String]) {
  for child in parent.subviews {
    // The same alpha threshold UIKit uses to skip views when hit-testing.
    if child.isHidden || child.alpha < 0.01 || child.accessibilityElementsHidden { continue }
    guard child.isAccessibilityElement else {
      appendAccessibilityLabels(in: child, to: &labels)
      continue
    }
    if let label = child.accessibilityLabel, !label.isEmpty { labels.append(label) }
  }
}

/// A `UIVisualEffectView` that, when grouped without its own label, reads its children's labels.
class AccessibleEffectView: UIVisualEffectView {
  /// VoiceOver asks for this only while it runs, so the subtree walk costs nothing otherwise.
  override var accessibilityLabel: String? {
    get {
      if let label = super.accessibilityLabel { return label }
      guard isAccessibilityElement else { return nil }
      return joinedAccessibilityLabel(in: contentView)
    }
    set { super.accessibilityLabel = newValue }
  }
}
