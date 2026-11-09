internal import Combine
internal import EnrichedMarkdown

final class MarkdownContentState: ObservableObject {
  @Published var blocks: [String] = []
  @Published var selectable = true
  @Published var animateReveal = false
  private(set) var revealSequence = MarkdownRevealSequence()

  func setBlocks(_ blocks: [String]) {
    guard self.blocks != blocks else { return }
    if blocks.starts(with: self.blocks) == false {
      resetRevealSequence()
    }
    self.blocks = blocks
  }

  func setAnimateReveal(_ enabled: Bool) {
    guard animateReveal != enabled else { return }
    resetRevealSequence()
    animateReveal = enabled
  }

  private func resetRevealSequence() {
    revealSequence.cancel()
    revealSequence = MarkdownRevealSequence()
  }
}
