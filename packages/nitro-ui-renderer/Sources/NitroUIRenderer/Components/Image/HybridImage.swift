//
//  HybridImage.swift
//  react-native-nitro-image
//
//  Created by Marc Rousavy on 10.06.25.
//

import Foundation
public import UIKit
internal import NitroModules

public class HybridImage: HybridImageSpec {
  public let uiImage: UIImage

  public init(uiImage: UIImage) throws {
    self.uiImage = uiImage
    try super.init()
  }
}
