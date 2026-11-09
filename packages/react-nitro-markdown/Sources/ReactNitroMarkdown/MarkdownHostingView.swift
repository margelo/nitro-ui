internal import SwiftUI
internal import UIKit

final class MarkdownHostingView: UIView {
  let state: MarkdownContentState
  let heightListeners: MarkdownHeightListeners
  private let contentView: UIView

  override init(frame: CGRect) {
    let state = MarkdownContentState()
    let heightListeners = MarkdownHeightListeners()
    self.state = state
    self.heightListeners = heightListeners
    let configuration = UIHostingConfiguration {
      GeometryReader { _ in
        MarkdownContent(state: state, heightListeners: heightListeners)
      }
    }
    .margins(.all, 0)
    contentView = configuration.makeContentView()
    super.init(frame: frame)
    addSubview(contentView)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("Use init(frame:) instead.")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    contentView.frame = bounds
  }
}
