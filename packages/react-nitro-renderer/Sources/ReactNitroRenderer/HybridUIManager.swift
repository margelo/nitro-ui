//
//  HybridUIManager.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 18.09.2026.
//

internal import Foundation

final class HybridUIManager: HybridUIManagerSpec {
  static func createView() throws -> any HybridViewSpec {
    return HybridView()
  }
}
