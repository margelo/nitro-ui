import NitroUIRuntime
import UIKit

// Installed only by the composition benchmark staging script.
final class SceneDelegate: NitroUISceneDelegate {
  private static let cycles = 64
  private static let text = "HANNO"

  private var started = false
  private var link: CADisplayLink?
  private var editor: UITextField?
  private var step = 0
  private var startCounts = (text: 0, selection: 0)
  private var startCpuNs: UInt64 = 0

  override func sceneDidBecomeActive(_ scene: UIScene) {
    super.sceneDidBecomeActive(scene)
    guard !started else { return }
    started = true
    after(1) { [weak self] in self?.focus() }
  }

  private func focus() {
    guard let editor = descendants().compactMap({ $0 as? UITextField }).first, editor.becomeFirstResponder() else {
      finish(["error": "Could not focus the TextInput"])
      return
    }
    self.editor = editor
    // The keyboard animation stays outside the measured window.
    after(2) { [weak self] in self?.begin() }
  }

  private func begin() {
    guard let counts = counts() else {
      finish(["error": "Missing the counter label"])
      return
    }
    startCounts = counts
    startCpuNs = clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID)
    let link = CADisplayLink(target: self, selector: #selector(frame))
    link.add(to: .main, forMode: .common)
    self.link = link
  }

  /// One composition change per frame: mark the whole unchanged text, then unmark it.
  @objc private func frame() {
    guard let editor else { return }
    if step == Self.cycles * 2 {
      link?.invalidate()
      link = nil
      // The last React commit belongs in the window.
      after(0.25) { [weak self] in self?.report() }
      return
    }
    if step % 2 == 0 {
      editor.selectedTextRange = editor.textRange(from: editor.beginningOfDocument, to: editor.endOfDocument)
      editor.setMarkedText(Self.text, selectedRange: NSRange(location: Self.text.utf16.count, length: 0))
      if editor.markedTextRange == nil {
        link?.invalidate()
        finish(["error": "UIKit did not start a composition"])
        return
      }
    } else {
      editor.unmarkText()
    }
    step += 1
  }

  private func report() {
    let cpuNs = clock_gettime_nsec_np(CLOCK_THREAD_CPUTIME_ID) - startCpuNs
    guard let editor, let counts = counts() else {
      finish(["error": "Missing the final state"])
      return
    }
    finish([
      "cycles": Self.cycles,
      "text": editor.text ?? "",
      "textNotifications": counts.text - startCounts.text,
      "selectionNotifications": counts.selection - startCounts.selection,
      "mainThreadCpuMs": Double(cpuNs) / 1_000_000,
    ])
  }

  private func counts() -> (text: Int, selection: Int)? {
    for label in descendants().compactMap({ $0 as? UILabel }) {
      let numbers = (label.text ?? "").split(separator: " ").map { $0.split(separator: ":") }
      guard numbers.count == 2, numbers[0].first == "text", numbers[1].first == "selection",
        let text = numbers[0].last.flatMap({ Int($0) }), let selection = numbers[1].last.flatMap({ Int($0) })
      else { continue }
      return (text, selection)
    }
    return nil
  }

  private func descendants() -> [UIView] {
    func walk(_ view: UIView) -> [UIView] { [view] + view.subviews.flatMap(walk) }
    return window.map(walk) ?? []
  }

  private func after(_ seconds: Double, _ work: @escaping () -> Void) {
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
  }

  private func finish(_ report: [String: Any]) {
    do {
      let output = URL.documentsDirectory.appendingPathComponent("composition.json")
      try JSONSerialization.data(withJSONObject: report).write(to: output, options: .atomic)
    } catch { NSLog("Composition benchmark could not write its result: %@", String(describing: error)) }
  }
}
