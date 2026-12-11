import Foundation
import NitroUIRuntime
import UIKit

// Installed only by the header benchmark staging script.
final class SceneDelegate: NitroUISceneDelegate, UIScrollViewDelegate {
  private var displayLink: CADisplayLink?
  private var timer: ThreadBenchmark?
  private var root: UIViewController?
  private var scroll: UIScrollView?
  private var step = 0
  private var minimumTop = CGFloat.greatestFiniteMagnitude
  private var maximumTop: CGFloat = 0
  private var started = false
  private var expandedOffset: CGFloat = 0
  private var initialTop: CGFloat = 0
  private let touchDriven = ProcessInfo.processInfo.environment["NITRO_PERF_TOUCH"] == "1"
  private var touchReady = false
  private var drags = 0
  private var sample = ""
  private var stopFile: URL?
  private let warmupFrames = 48
  private let measuredFrames = 384

  override func sceneDidBecomeActive(_ scene: UIScene) {
    super.sceneDidBecomeActive(scene)
    guard let sample = ProcessInfo.processInfo.environment["NITRO_PERF_SAMPLE"], UUID(uuidString: sample) != nil else { return }
    self.sample = sample
    stopFile = URL.documentsDirectory.appendingPathComponent("nitro-perf-finish-\(sample)")
    guard !started, let controller = window?.rootViewController else { return }
    started = true
    root = controller
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.attachNavigation() }
  }

  private func attachNavigation() {
    guard let root, let scroll = descendants(root.view).compactMap({ $0 as? UIScrollView }).first else {
      finish(error: "Missing native scroll view")
      return
    }
    self.scroll = scroll
    root.setContentScrollView(scroll, for: .top)
    root.navigationItem.largeTitleDisplayMode = .always
    root.title = "Header collapse"
    root.view.backgroundColor = .systemBackground
    window?.rootViewController = nil
    let navigation = UINavigationController(rootViewController: root)
    navigation.navigationBar.prefersLargeTitles = true
    window?.rootViewController = navigation
    window?.makeKeyAndVisible()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in self?.begin() }
  }

  private func descendants(_ view: UIView) -> [UIView] {
    [view] + view.subviews.flatMap { descendants($0) }
  }

  private func begin() {
    guard let root, let scroll = descendants(root.view).compactMap({ $0 as? UIScrollView }).first else {
      finish(error: "Missing native scroll view")
      return
    }
    guard scroll.contentSize.height > scroll.bounds.height else {
      finish(error: "Scroll content does not exceed its viewport: \(scroll.contentSize) / \(scroll.bounds)")
      return
    }
    scroll.alwaysBounceVertical = true
    // Expand once, then use a fixed offset origin for every collapse/expand cycle.
    scroll.setContentOffset(CGPoint(x: 0, y: -scroll.adjustedContentInset.top - 120), animated: false)
    root.navigationController?.view.layoutIfNeeded()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in
      guard let self else { return }
      self.expandedOffset = -scroll.adjustedContentInset.top
      self.initialTop = root.view.safeAreaInsets.top
      let link = CADisplayLink(target: self, selector: #selector(frame))
      link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 60, preferred: 60)
      self.displayLink = link
      link.add(to: .main, forMode: .common)
    }
  }

  @objc private func frame() {
    guard let root, let scroll else { return }
    do {
      if touchDriven && touchReady {
        guard timer != nil else { return }
        minimumTop = min(minimumTop, root.view.safeAreaInsets.top)
        maximumTop = max(maximumTop, root.view.safeAreaInsets.top)
        step += 1
        if step % 6 == 0, let stopFile, FileManager.default.fileExists(atPath: stopFile.path) {
          try finishMeasurement()
        }
        return
      }
      if step == warmupFrames {
        if touchDriven {
          displayLink?.invalidate()
          displayLink = nil
          touchReady = true
          scroll.delegate = self
          try Data().write(to: URL.documentsDirectory.appendingPathComponent("nitro-perf-ready-\(sample)"))
          return
        }
        timer = try ThreadBenchmark(name: "header-collapse")
      }
      let position = step % 48
      let progress = position < 24 ? CGFloat(position) / 23 : CGFloat(47 - position) / 23
      scroll.setContentOffset(CGPoint(x: 0, y: expandedOffset + progress * 100), animated: false)
      root.navigationController?.view.layoutIfNeeded()
      if step >= warmupFrames {
        minimumTop = min(minimumTop, root.view.safeAreaInsets.top)
        maximumTop = max(maximumTop, root.view.safeAreaInsets.top)
      }
      step += 1
      if step == warmupFrames + measuredFrames {
        try finishMeasurement()
      }
    } catch { finish(error: String(describing: error)) }
  }

  func scrollViewWillBeginDragging(_ scrollView: UIScrollView) {
    guard touchDriven && touchReady else { return }
    drags += 1
    guard timer == nil else { return }
    do {
      timer = try ThreadBenchmark(name: "header-collapse")
      step = 0
      let link = CADisplayLink(target: self, selector: #selector(frame))
      link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 60, preferred: 60)
      displayLink = link
      link.add(to: .main, forMode: .common)
    } catch { finish(error: String(describing: error)) }
  }

  private func finishMeasurement() throws {
    displayLink?.invalidate()
    displayLink = nil
    guard let timer else { throw HeaderError.missingTimer }
    // Include any late inset publication and its React commit in the measured work.
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak self] in
      do {
        let result = try timer.end()
        self?.timer = nil
        self?.finish(result: result)
      } catch { self?.finish(error: String(describing: error)) }
    }
  }

  private func finish(result: ThreadBenchmarkResult? = nil, error: String? = nil) {
    displayLink?.invalidate()
    displayLink = nil
    let environment = ProcessInfo.processInfo.environment
    guard let sample = environment["NITRO_PERF_SAMPLE"], UUID(uuidString: sample) != nil else { return }
    var report: [String: Any] = ["sample": sample, "processId": ProcessInfo.processInfo.processIdentifier]
    if let error { report["error"] = error }
    if let result, let root {
      // The renderer may keep the inset from before the collapse, which UIKit applies to the scroll view instead.
      let prefixes = [root.view.safeAreaInsets.top, initialTop].map { "inset:\(String(format: "%.1f", $0)) render:" }
      let label = descendants(root.view).compactMap { $0 as? UILabel }.compactMap { $0.text }.first { $0.hasPrefix("inset:") }
      let framework = descendants(root.view).compactMap { $0 as? UILabel }.compactMap { $0.text }.first { $0.hasPrefix("framework:") }
      let frameworkId = framework.map { String($0.dropFirst("framework:".count)) } ?? ""
      report["frameworkId"] = frameworkId
      report["workload"] = "header-collapse"
      report["thread"] = "main"
      report["threadId"] = result.threadId
      report["metrics"] = ["elapsedNs": Int64((result.elapsedMs * 1_000_000).rounded()), "threadCpuNs": Int64((result.threadCpuMs * 1_000_000).rounded())]
      report["countersAvailable"] = result.countersAvailable
      report["frames"] = touchDriven ? step : measuredFrames
      report["touchDriven"] = touchDriven
      report["drags"] = drags
      report["rows"] = 64
      if let scroll {
        report["scrollHeight"] = scroll.bounds.height
        report["contentHeight"] = scroll.contentSize.height
        report["scrollOffset"] = scroll.contentOffset.y
        report["adjustedTop"] = scroll.adjustedContentInset.top
      }
      report["initialTop"] = initialTop
      report["minimumTop"] = minimumTop
      report["maximumTop"] = maximumTop
      report["finalLabel"] = label ?? "missing"
      report["verified"] = maximumTop - minimumTop >= 20 && prefixes.contains { label?.hasPrefix($0) == true }
        && frameworkId.count == 64 && frameworkId.allSatisfy { $0.isHexDigit }
    }
    do {
      let output = URL.documentsDirectory.appendingPathComponent("nitro-perf-\(sample).json")
      try JSONSerialization.data(withJSONObject: report).write(to: output, options: .atomic)
    } catch { NSLog("Header benchmark could not write result: %@", String(describing: error)) }
  }

  private enum HeaderError: Error { case missingTimer }
}
