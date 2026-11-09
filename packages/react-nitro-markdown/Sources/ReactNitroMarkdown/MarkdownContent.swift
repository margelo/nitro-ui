internal import SwiftUI

struct MarkdownContent: View {
  @ObservedObject var state: MarkdownContentState
  let heightListeners: MarkdownHeightListeners

  var body: some View {
    let revealIdentity = ObjectIdentifier(state.revealSequence)
    return VStack(alignment: .leading, spacing: 12) {
      ForEach(state.blocks.indices, id: \.self) { index in
        MarkdownBlock(
          markdown: state.blocks[index],
          selectable: state.selectable,
          animateReveal: state.animateReveal,
          revealSequence: state.revealSequence,
          index: index
        )
          .equatable()
          .id(state.blocks[index])
      }
    }
      .id(revealIdentity)
      .frame(maxWidth: .infinity, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
      .onGeometryChange(for: CGFloat.self) { geometry in
        return geometry.size.height
      } action: { measuredHeight in
        let roundedHeight = measuredHeight.rounded(.up)
        let height = Double(roundedHeight)
        heightListeners.emit(height)
      }
  }
}
