internal import NitroModules
internal import UIKit

final class HybridNativeBlurView: HybridNativeBlurViewSpec {
  typealias AllowedChildrenType = any View

  let view = UIVisualEffectView(effect: UIBlurEffect(style: .systemMaterial))
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var material: BlurMaterial? = .systemmaterial {
    didSet {
      guard material != oldValue else { return }
      view.effect = material.map { UIBlurEffect(style: $0.style) }
    }
  }

  func setAndroidBlur(target: (any HybridNativeBlurTargetViewSpec)?, radii: BlurRadii?) throws {}

  private(set) var backgroundColor: Double?

  func setBackgroundColor(color: Double?) throws {
    guard let color else {
      backgroundColor = nil
      view.contentView.backgroundColor = nil
      return
    }
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer in 0xRRGGBBAA format.")
    }
    backgroundColor = color
    view.contentView.backgroundColor = UIColor(rgba: rgba)
  }

  func appendChild(child: any HybridViewSpec) throws {
    view.contentView.addSubview(child.view)
    child.parentReference = self
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    view.contentView.insertSubview(child.view, belowSubview: beforeChild.view)
    child.parentReference = self
  }

  func removeChild(child: any HybridViewSpec) throws {
    child.view.removeFromSuperview()
    child.parentReference = nil
  }
}

private extension BlurMaterial {
  var style: UIBlurEffect.Style {
    switch self {
    case .extralight: return .extraLight
    case .light: return .light
    case .dark: return .dark
    case .regular: return .regular
    case .prominent: return .prominent
    case .systemultrathinmaterial: return .systemUltraThinMaterial
    case .systemthinmaterial: return .systemThinMaterial
    case .systemmaterial: return .systemMaterial
    case .systemthickmaterial: return .systemThickMaterial
    case .systemchromematerial: return .systemChromeMaterial
    case .systemultrathinmateriallight: return .systemUltraThinMaterialLight
    case .systemthinmateriallight: return .systemThinMaterialLight
    case .systemmateriallight: return .systemMaterialLight
    case .systemthickmateriallight: return .systemThickMaterialLight
    case .systemchromemateriallight: return .systemChromeMaterialLight
    case .systemultrathinmaterialdark: return .systemUltraThinMaterialDark
    case .systemthinmaterialdark: return .systemThinMaterialDark
    case .systemmaterialdark: return .systemMaterialDark
    case .systemthickmaterialdark: return .systemThickMaterialDark
    case .systemchromematerialdark: return .systemChromeMaterialDark
    }
  }
}
