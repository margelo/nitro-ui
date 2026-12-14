//
//  RegisterRootCallback.swift
//  NitroUIRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

internal import NitroModules
public import UIKit

// TODO: Do we want to put this into something like AppDelegate or SceneDelegate instead? Like "ReactHost" or whatever?
public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var onSceneCreated: (any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>)? = nil

  public static var isRegistered: Bool { onSceneCreated != nil }

  public static func clear() {
    Self.onSceneCreated = nil
  }

  internal static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    Self.onSceneCreated = onSceneCreated
  }
  
  public static func onSceneCreated(_ scene: UIWindowScene) throws -> UIWindow {
    guard let onSceneCreated = Self.onSceneCreated else {
      throw RuntimeError("No `onSceneCreated` listener was installed - was `registerRoot(..)` called?")
    }
    let hybridWindowScene = HybridWindowScene(scene: scene)
    let hybridWindow = try onSceneCreated.callSync(hybridWindowScene)
    return hybridWindow.window
  }
}
