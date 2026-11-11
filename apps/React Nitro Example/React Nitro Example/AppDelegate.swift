//
//  AppDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import ReactNitroRuntime
import ReactNitroRenderer
#if DEBUG
import ReactNitroDev
#endif
import UIKit

@main
class AppDelegate: UIResponder, UIApplicationDelegate, RuntimeReloadableAppDelegate {
  #if !DEBUG
  private var runtime = JSRuntime()
  #endif

  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    #if DEBUG
    DevSession.shared.showLauncher { [weak self] in self?.mountRoots() }
    #else
    runJS()
    #endif
    return true
  }

  func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
    #if DEBUG
    DevSession.shared.handleMemoryPressure()
    #else
    runtime.handleMemoryPressure()
    #endif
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
      DevSession.shared.showLauncher { [weak self] in self?.mountRoots() }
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

  #if !DEBUG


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
  #endif
}
