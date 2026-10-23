//
//  HybridImageFactory.swift
//  react-native-nitro-image
//
//  Created by Marc Rousavy on 10.06.25.
//

import Foundation
import UIKit
internal import NitroModules
internal import NitroModulesCxx

final class HybridImageFactory: HybridImageFactorySpec {

  /**
   * Create new blank Image
   */
  func createBlankImage(width: Double, height: Double, enableAlpha: Bool, fill: Color?) throws -> any HybridImageSpec {
    // 1. Prepare image config
    let size = CGSize(width: width, height: height)
    let format = UIGraphicsImageRendererFormat()
    format.opaque = !enableAlpha
    format.scale = 1
    // 2. Create a new UIImage
    let uiImage = UIGraphicsImageRenderer(size: size, format: format).image { canvas in
      if let fill {
        // 3. If we have a fill, fill the screen with that color
        let color = fill.toUIColor()
        color.setFill()
        let wholeArea = CGRect(origin: .zero, size: size)
        canvas.fill(wholeArea)
      }
    }
    // 4. Wrap it in HybridImage
    return try HybridImage(uiImage: uiImage)
  }

  func createBlankImageAsync(width: Double, height: Double, enableAlpha: Bool, fill: Color?) throws -> any Promise<any HybridImageSpec> {
    return .async {
      return try self.createBlankImage(width: width, height: height, enableAlpha: enableAlpha, fill: fill)
    }
  }

  /**
   * Load Image from file path
   */
  func loadFromFile(filePath rawFilePath: String) throws -> any HybridImageSpec {
    let filePath = rawFilePath.normalizedFilePath
    guard let uiImage = UIImage(contentsOfFile: filePath) else {
      throw RuntimeError("Failed to read image from file \"\(filePath)\"!")
    }
    return try HybridImage(uiImage: uiImage)
  }
  func loadFromFileAsync(filePath: String) throws -> any Promise<any HybridImageSpec> {
    return .async {
      return try self.loadFromFile(filePath: filePath)
    }
  }

  /**
   * Load Image from resources
   */
  func loadFromResources(name: String) throws -> any HybridImageSpec {
    guard let uiImage = UIImage(named: name) else {
      throw RuntimeError("Image \"\(name)\" cannot be found in main resource bundle!")
    }
    return try HybridImage(uiImage: uiImage)
  }
  func loadFromResourcesAsync(name: String) throws -> any Promise<any HybridImageSpec> {
    return .async {
      return try self.loadFromResources(name: name)
    }
  }

  /**
   * Load Image from SF Symbol Name
   */
  func loadFromSymbol(symbolName: String) throws -> any HybridImageSpec {
    guard let uiImage = UIImage(systemName: symbolName) else {
      throw RuntimeError("No Image with the symbol name \"\(symbolName)\" found!")
    }
    return try HybridImage(uiImage: uiImage)
  }
}
