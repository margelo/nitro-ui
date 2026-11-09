internal import EnrichedMarkdown
internal import SwiftUI

struct MarkdownBlock: View, Equatable {
  let markdown: String
  let selectable: Bool
  let animateReveal: Bool
  let revealSequence: MarkdownRevealSequence
  let index: Int

  static func == (lhs: Self, rhs: Self) -> Bool {
    return lhs.markdown == rhs.markdown
      && lhs.selectable == rhs.selectable
      && lhs.animateReveal == rhs.animateReveal
      && lhs.revealSequence === rhs.revealSequence
      && lhs.index == rhs.index
  }

  var body: some View {
    EnrichedMarkdownText(markdown)
      .environment(\.markdownSelectable, selectable)
      .markdownInitialReveal(animateReveal, in: revealSequence, at: index)
      .frame(maxWidth: .infinity, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
  }
}
