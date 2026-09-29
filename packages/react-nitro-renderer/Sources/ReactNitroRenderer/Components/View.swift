//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public import UIKit
internal import NitroModulesAppleSwift

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  var view: ViewType { get }
  var yogaNode: YGNode { get }
  var yogaNodePtr: Double { get }
}

// This extension provides the base implementation for the base props for any view
public extension View {
  var yogaNodePtr: Double {
    let address = UInt(bitPattern: yogaNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }
  
  var backgroundColor: Double? {
    guard let color = view.backgroundColor else {
      return 0
    }
    let resolved = color.resolvedColor(with: view.traitCollection)
    guard let rgba = resolved.rgba else {
      return 0
    }
    return Double(rgba)
  }

  func setBackgroundColor(color: Double) throws {
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.backgroundColor = UIColor(rgba: rgba)
  }
  
  func getFrame() -> Frame {
    return Frame(x: view.frame.minX,
                 y: view.frame.minY,
                 width: view.frame.width,
                 height: view.frame.height)
  }

  func setFrame(frame: Frame) throws {
    view.frame = CGRect(x: frame.x,
                        y: frame.y,
                        width: frame.width,
                        height: frame.height)
  }

  func appendChild(child: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError("Expected child to be a HybridView")
    }

    
    view.addSubview(child.view)
  }
  
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError("Expected child to be a HybridView")
    }
    guard let beforeChild = beforeChild as? any View else {
      throw RuntimeError("Expected beforeChild to be a HybridView")
    }
    
    view.insertSubview(child.view, belowSubview: beforeChild.view)
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError("Expected child to be a HybridView")
    }
    
    child.view.removeFromSuperview()
  }
}
