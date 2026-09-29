//
//  HybridUIManager.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 18.09.2026.
//

internal import Foundation

class HybridUIManager: HybridUIManagerSpec {
  func createView() throws -> any HybridViewSpec {
    return HybridView()
  }
  
  func createLabel() throws -> any HybridLabelSpec {
    return HybridLabel()
  }
  
  func createScrollView() throws -> any HybridScrollViewSpec {
    return HybridScrollView()
  }

  func createScrollViewContent() throws -> any HybridScrollViewContentSpec {
    return HybridScrollViewContent()
  }
}
