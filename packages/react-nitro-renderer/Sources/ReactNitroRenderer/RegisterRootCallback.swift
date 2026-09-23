//
//  RegisterRootCallback.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift
import UIKit

public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var onSceneCreated: (any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>)? = nil
  
  internal static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    if #available(iOS 16.0.0, *) {
      guard Self.onSceneCreated == nil else {
        throw RuntimeError("Tried to call registerRoot(..) twice!")
      }
      Self.onSceneCreated = onSceneCreated
    } else {
      // TODO: I think we really need to make react nitro iOS 16+...
      fatalError("wtf")
    }
  }
  
  public static func onSceneCreated(_ scene: UIWindowScene) throws -> UIWindow {
    if #available(iOS 16.0.0, *) {
      guard let onSceneCreated = Self.onSceneCreated else {
        throw RuntimeError("No `onSceneCreated` listener was installed - was `registerRoot(..)` called?")
      }
      let hybridWindowScene = HybridWindowScene(scene: scene)
      let hybridWindow = onSceneCreated.callSync(hybridWindowScene)
      guard let window = hybridWindow as? any Window else {
        throw RuntimeError("Returned `HybridWindow` is not of type `Window`!")
      }
      return window.window
    } else {
      // TODO: I think we really need to make react nitro iOS 16+...
      fatalError("wtf")
    }
  }
}
