//
//  RuntimeReloadableAppDelegate.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 28.09.26.
//

/**
 * Conform `AppDelegate` to `RuntimeReloadableAppDelegate` so
 * `Application.reloadRuntime()` can reload the JS Runtime.
 */
public protocol RuntimeReloadableAppDelegate {
  func reloadRuntime()
}
