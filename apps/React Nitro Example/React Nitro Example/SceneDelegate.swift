//
//  SceneDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import UIKit
import ReactNitroRenderer
#if DEBUG
import ReactNitroDev
#endif

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  
  func mountRoot(in scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else {
      return
    }

    do {
      let window = try RegisterRootCallback.onSceneCreated(windowScene)
      window.makeKeyAndVisible()
      print("Window created! \(window)")
      self.window = window
    } catch {
      print("Failed to create Window via JS `registerRoot(..)` callback! \(error.localizedDescription)")
    }
  }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene else { return }
    #if DEBUG
    DevLauncher.bind(to: windowScene)
    #endif
    mountRoot(in: windowScene)
  }

  func sceneDidDisconnect(_ scene: UIScene) {
    // Called as the scene is being released by the system.
    // This occurs shortly after the scene enters the background, or when its session is discarded.
    // Release any resources associated with this scene that can be re-created the next time the scene connects.
    // The scene may re-connect later, as its session was not necessarily discarded (see `application:didDiscardSceneSessions` instead).
    #if DEBUG
    if let windowScene = scene as? UIWindowScene { DevLauncher.unbind(from: windowScene) }
    #endif
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    // Called when the scene has moved from an inactive state to an active state.
    // Use this method to restart any tasks that were paused (or not yet started) when the scene was inactive.
    #if DEBUG
    if let windowScene = scene as? UIWindowScene { DevLauncher.bind(to: windowScene) }
    #endif
  }

  func sceneWillResignActive(_ scene: UIScene) {
    // Called when the scene will move from an active state to an inactive state.
    // This may occur due to temporary interruptions (ex. an incoming phone call).
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    // Called as the scene transitions from the background to the foreground.
    // Use this method to undo the changes made on entering the background.
  }

  func sceneDidEnterBackground(_ scene: UIScene) {
    // Called as the scene transitions from the foreground to the background.
    // Use this method to save data, release shared resources, and store enough scene-specific state information
    // to restore the scene back to its current state.
  }


}
