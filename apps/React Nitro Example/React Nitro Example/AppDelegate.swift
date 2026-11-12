//
//  AppDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import ReactNitroRuntime
import ReactNitroRenderer
import Foundation
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate, RuntimeReloadableAppDelegate {
  private var runtime = JSRuntime()
  #if DEBUG
  private let devServerURL = URL(string: "http://localhost:8081")!
  private var loadTask: Task<Void, Never>?
  private var loadGeneration = 0
  #endif

  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    #if DEBUG
    loadDebugBundle()
    #else
    runJS()
    #endif
    return true
  }

  func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
    runtime.handleMemoryPressure()
  }

  // MARK: UISceneSession Lifecycle

  func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    // Called when a new scene session is being created.
    // Use this method to select a configuration to create the new scene with.
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }

  func application(_ application: UIApplication, didDiscardSceneSessions sceneSessions: Set<UISceneSession>) {
    // Called when the user discards a scene session.
    // If any sessions were discarded while the application was not running, this will be called shortly after application:didFinishLaunchingWithOptions.
    // Use this method to release any resources that were specific to the discarded scenes, as they will not return.
  }
  
  func reloadRuntime() {
    DispatchQueue.main.async {
      #if DEBUG
      self.loadDebugBundle()
      #else
      // Re-create JS Runtime
      self.runtime = JSRuntime()
      // Run JS again so a new root can be registered
      self.runJS()
      self.mountRoots()
      #endif
    }
  }

  // Re-run the UIWindowScene activation so registerRoot hooks can pick it up
  private func mountRoots() {
    for scene in UIApplication.shared.connectedScenes {
      guard let delegate = scene.delegate as? SceneDelegate else {
        continue
      }
      delegate.mountRoot(in: scene)
    }
  }

  #if DEBUG
  private func loadDebugBundle() {
    loadTask?.cancel()
    loadGeneration += 1
    let generation = loadGeneration
    loadTask = Task { [weak self] in
      guard let self else { return }
      do {
        let client = try await download("client.js", timeout: 8)
        defer { try? FileManager.default.removeItem(at: client) }
        let app: URL?
        do {
          app = try await download("app.js", timeout: 60)
        } catch {
          print("Could not load Debug app bundle:", error)
          app = nil
        }
        defer { if let app { try? FileManager.default.removeItem(at: app) } }
        guard Task.isCancelled == false, generation == loadGeneration else { return }

        let next = JSRuntime()
        _ = try next.runJavaScript(fromFileURL: client, sourceURL: devServerURL.appendingPathComponent("client.js"))
        runtime = next
        if let app {
          _ = try next.runJavaScript(fromFileURL: app, sourceURL: devServerURL.appendingPathComponent("app.js"))
          mountRoots()
        }
      } catch {
        guard Task.isCancelled == false, generation == loadGeneration else { return }
        print("Could not start Debug JavaScript:", error)
      }
    }
  }

  private func download(_ name: String, timeout: TimeInterval) async throws -> URL {
    var request = URLRequest(url: devServerURL.appendingPathComponent(name))
    request.timeoutInterval = timeout
    let (temporary, response) = try await URLSession.shared.download(for: request)
    try Task.checkCancellation()
    guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent(UUID().uuidString).appendingPathExtension("js")
    try FileManager.default.moveItem(at: temporary, to: file)
    return file
  }
  #endif
  
  private func runJS() {
    do {
      #if DEBUG
      let file = "main.js"
      #else
      let file = "main.hbc"
      #endif
      let url = Bundle.main.bundleURL.appendingPathComponent(file)
      let result = try runtime.runJavaScript(fromFileURL: url, sourceURL: url)
      print("✅ JS returned:", result)
    } catch {
      print("❌ JS threw an error:", error)
    }
  }
}
