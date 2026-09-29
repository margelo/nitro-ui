//
//  HybridScrollView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//
// .contentSize is set by HybridScrollViewContent

import Foundation
import UIKit
import yoga

class HybridScrollView : HybridScrollViewSpec, View {
  let view = UIScrollView();
  
  let yogaNode: YGNode = YGNode()
}
