internal import NitroModules
internal import UIKit

final class HybridHaptics: HybridHapticsSpec {
  static func impact(style: HapticImpactStyle) throws {
    UIImpactFeedbackGenerator(style: UIImpactFeedbackGenerator.FeedbackStyle(style)).impactOccurred()
  }

  static func notification(type: HapticNotificationType) throws {
    UINotificationFeedbackGenerator().notificationOccurred(UINotificationFeedbackGenerator.FeedbackType(type))
  }

  static func selection() throws {
    UISelectionFeedbackGenerator().selectionChanged()
  }
}

private extension UIImpactFeedbackGenerator.FeedbackStyle {
  init(_ style: HapticImpactStyle) {
    switch style {
    case .light: self = .light
    case .medium: self = .medium
    case .heavy: self = .heavy
    case .soft: self = .soft
    case .rigid: self = .rigid
    }
  }
}

private extension UINotificationFeedbackGenerator.FeedbackType {
  init(_ type: HapticNotificationType) {
    switch type {
    case .success: self = .success
    case .warning: self = .warning
    case .error: self = .error
    }
  }
}
