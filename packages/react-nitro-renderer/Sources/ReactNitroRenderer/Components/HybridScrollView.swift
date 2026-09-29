//
//  HybridScrollView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 29.09.2026.
//

import Foundation
import UIKit
import yoga

class HybridScrollView : HybridScrollViewSpec, View {
  let view = UIScrollView();
  
  let yogaNode: YGNode = YGNode()

  override init() {
    super.init()
    // TODO: i potentially want to do this in TSX
    YGNodeStyleSetOverflow(yogaNode.ref, .scroll)
  }
}
