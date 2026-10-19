//
//  RegisterRootCallback.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

internal import NitroModulesAppleSwift
internal import ReactNitroRuntimeSupport
public import UIKit

// TODO: Do we want to put this into something like AppDelegate or SceneDelegate instead? Like "ReactHost" or whatever?
public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var rootRegistration: (callback: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>, runtimeContext: JSRuntimeContext)? = nil
  
  internal static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    let runtimeContext = try JSRuntimeContext.captureCurrent()
    Self.rootRegistration = (callback: onSceneCreated, runtimeContext: runtimeContext)
  }
  
  public static func onSceneCreated(_ scene: UIWindowScene) throws -> UIWindow {
    guard let rootRegistration = Self.rootRegistration else {
      throw RuntimeError("No `onSceneCreated` listener was installed - was `registerRoot(..)` called?")
    }
    let hybridWindowScene = HybridWindowScene(scene: scene)
    return try rootRegistration.runtimeContext.withJSEntry {
      let hybridWindow = try rootRegistration.callback.callSync(hybridWindowScene)
      return hybridWindow.window
    }
  }
}
