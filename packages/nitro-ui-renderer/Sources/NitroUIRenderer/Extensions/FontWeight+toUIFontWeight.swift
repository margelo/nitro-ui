internal import UIKit

extension FontWeight {
  func toUIFontWeight() -> UIFont.Weight {
    switch self {
    case .regular: return .regular
    case .medium: return .medium
    case .semibold: return .semibold
    case .bold: return .bold
    }
  }
}
