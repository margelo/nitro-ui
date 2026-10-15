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
  associatedtype AllowedChildrenType
  var view: ViewType { get }
  var yogaNode: YGNode { get }
  var yogaNodePtr: Double { get }

  var borderRadiusState: BorderRadiusState { get set }
}

public extension View {
  var yogaNodePtr: Double {
    let address = UInt(bitPattern: yogaNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }
  
  var backgroundColor: Double? {
    guard let color = view.backgroundColor else {
      return nil
    }
    let resolved = color.resolvedColor(with: view.traitCollection)
    guard let rgba = resolved.rgba else {
      return nil
    }
    return Double(rgba)
  }

  func setBackgroundColor(color: Double) throws {
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.backgroundColor = UIColor(rgba: rgba)
  }
  
  var borderWidth: Double? {
    get {
      return view.layer.borderWidth
    }
    set {
      view.layer.borderWidth = newValue ?? 0
    }
  }
  
  var borderColor: Double? {
    guard let color = view.layer.borderColor else {
      return nil
    }
    let uiColor = UIColor(cgColor: color)
    guard let rgba = uiColor.rgba else {
      return nil
    }
    return Double(rgba)
  }
  
  func setBorderColor(color: Double?) throws {
    guard let color else {
      view.layer.borderColor = nil
      return;
    }
    
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.layer.borderColor = UIColor(rgba: rgba).cgColor
  }
  
  var borderRadiusTopLeft: Double {
    get {
      return borderRadiusState.topLeft
    }
    set {
      borderRadiusState.topLeft = newValue
    }
  }

  var borderRadiusTopRight: Double {
    get {
      return borderRadiusState.topRight
    }
    set {
      borderRadiusState.topRight = newValue
    }
  }

  var borderRadiusBottomLeft: Double {
    get {
      return borderRadiusState.bottomLeft
    }
    set {
      borderRadiusState.bottomLeft = newValue
    }
  }

  var borderRadiusBottomRight: Double {
    get {
      return borderRadiusState.bottomRight
    }
    set {
      borderRadiusState.bottomRight = newValue
    }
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
    let childView = try getAllowedChildView(child: child)
    view.addSubview(childView)
  }
  
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    let beforeChildView = try getAllowedChildView(child: beforeChild)
    view.insertSubview(childView, belowSubview: beforeChildView)
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    childView.removeFromSuperview()
  }

  private func getAllowedChildView(child: any HybridViewSpec) throws -> UIView {
    if AllowedChildrenType.self == Never.self {
      throw RuntimeError("\(Self.self) does not support children!")
    }
    guard child is AllowedChildrenType else {
      let expectedType = String(describing: AllowedChildrenType.self)
      throw RuntimeError("Unsupported child View type for \(Self.self). Expected \(expectedType).")
    }
    return child.view
  }

  func afterUpdate() {
    if borderRadiusState.needsUpdate {
      // TODO: in the future use UICornerConfiguration (iOS 26+)
      let cornerRadius = max(
        borderRadiusTopLeft,
        borderRadiusTopRight,
        borderRadiusBottomRight,
        borderRadiusBottomLeft
      )
  
      view.layer.cornerRadius = cornerRadius
  
      var maskedCorners: CACornerMask = []
      if borderRadiusTopLeft > 0 {
        maskedCorners.formUnion(.layerMinXMaxYCorner)
      }
      if borderRadiusTopRight > 0 {
        maskedCorners.formUnion(.layerMaxXMaxYCorner)
      }
      if borderRadiusBottomRight > 0 {
        maskedCorners.formUnion(.layerMaxXMinYCorner)
      }
      if borderRadiusBottomLeft > 0 {
        maskedCorners.formUnion(.layerMinXMinYCorner)
      }
  
      view.layer.maskedCorners = maskedCorners
      borderRadiusState.needsUpdate = false
    }
  }
}
