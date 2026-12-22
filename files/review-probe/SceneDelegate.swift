import Foundation
import NitroUIRuntime
import UIKit

final class SceneDelegate: NitroUISceneDelegate {
  private var started = false
  private var root: UIViewController?
  private var report: [String: Any] = [:]

  override func sceneDidBecomeActive(_ scene: UIScene) {
    super.sceneDidBecomeActive(scene)
    guard !started, let controller = window?.rootViewController else { return }
    started = true
    root = controller
    report["rootClass"] = String(describing: type(of: controller))
    after(1.0) { self.attach() }
  }

  private func after(_ seconds: Double, _ body: @escaping () -> Void) {
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: body)
  }

  private func descendants(_ view: UIView) -> [UIView] {
    [view] + view.subviews.flatMap { descendants($0) }
  }

  private func label() -> String {
    guard let root else { return "missing" }
    return descendants(root.view).compactMap { ($0 as? UILabel)?.text }.first { $0.hasPrefix("inset:") } ?? "missing"
  }

  private func record(_ phase: String) {
    guard let root else { return }
    let native = root.view.safeAreaInsets.top
    let text = label()
    report[phase] = ["native": String(format: "%.1f", native), "label": text, "matches": text == "inset:" + String(format: "%.1f", native)]
    NSLog("PROBE %@ native=%.1f label=%@", phase, native, text)
  }

  private func attach() {
    guard let root else { return }
    if let scroll = descendants(root.view).compactMap({ $0 as? UIScrollView }).first {
      root.setContentScrollView(scroll, for: .top)
    }
    root.title = "Probe"
    root.navigationItem.largeTitleDisplayMode = .always
    root.navigationItem.searchController = UISearchController(searchResultsController: nil)
    root.navigationItem.hidesSearchBarWhenScrolling = false
    window?.rootViewController = nil
    let navigation = UINavigationController(rootViewController: root)
    navigation.navigationBar.prefersLargeTitles = true
    window?.rootViewController = navigation
    window?.makeKeyAndVisible()
    after(1.5) {
      self.record("phase1_largeTitleWithSearch")
      navigation.navigationBar.prefersLargeTitles = false
      navigation.view.setNeedsLayout()
      navigation.view.layoutIfNeeded()
      self.after(1.5) {
        self.record("phase2_prefersLargeTitlesOff")
        root.navigationItem.searchController = nil
        navigation.view.setNeedsLayout()
        navigation.view.layoutIfNeeded()
        self.after(1.5) {
          self.record("phase3_searchRemoved_control")
          self.write()
        }
      }
    }
  }

  private func write() {
    do {
      let output = URL.documentsDirectory.appendingPathComponent("probe.json")
      try JSONSerialization.data(withJSONObject: report, options: [.sortedKeys]).write(to: output, options: .atomic)
    } catch { NSLog("PROBE write failed %@", String(describing: error)) }
  }
}
