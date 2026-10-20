//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public import UIKit
internal import NitroModulesAppleSwift
internal import yoga

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  associatedtype AllowedChildrenType
  var view: ViewType { get }
  var yogaNode: YGNode { get }
  var parentReference: (any HybridViewSpec)? { get set }
  var parentGeneration: UInt64 { get set }
  var childrenGeneration: UInt64 { get set }
  var yogaNodePtr: Double { get }
  var cornerCurve: CornerCurve { get set }
}

public extension View {
  var parent: (any HybridViewSpec)? {
    guard let parentReference else {
      return nil
    }
    guard parentGeneration == parentReference.childrenGeneration else {
      self.parentReference = nil
      return nil
    }
    return parentReference
  }

  var yogaNodePtr: Double {
    let address = UInt(bitPattern: yogaNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }
  
  //MARK: Props
  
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
  
  var cornerRadius: Double {
    get {
      return view.layer.cornerRadius
    }
    set {
      view.layer.cornerRadius = newValue
    }
  }

  var maskedCorners: [Corner] {
    get {
      let mask = view.layer.maskedCorners
      let corners: [Corner] = [.topleft, .topright, .bottomleft, .bottomright]
      return corners.filter { corner in
        let cornerMask = corner.toCACornerMask()
        return mask.contains(cornerMask)
      }
    }
    set {
      var mask: CACornerMask = []
      for corner in newValue {
        let cornerMask = corner.toCACornerMask()
        mask.formUnion(cornerMask)
      }
      view.layer.maskedCorners = mask
    }
  }

  var cornerCurve: CornerCurve {
    get {
      let curve = view.layer.cornerCurve
      return CornerCurve(curve)
    }
    set {
      let curve = newValue.toUICornerCurve()
      view.layer.cornerCurve = curve
    }
  }

  func setTranslation(x: Double, y: Double, z: Double) throws {
    guard x.isFinite && y.isFinite && z.isFinite else {
      throw RuntimeError("Invalid translation (\(x), \(y), \(z)): expected finite numbers.")
    }
    let transform = CATransform3DMakeTranslation(x, y, z)
    let isUnchanged = CATransform3DEqualToTransform(view.layer.transform, transform)
    if isUnchanged {
      return
    }
    view.layer.transform = transform
  }

  func getFrame() -> Frame {
    let size = view.bounds.size
    let center = view.center
    return Frame(x: center.x - size.width / 2,
                 y: center.y - size.height / 2,
                 width: size.width,
                 height: size.height)
  }

  func setFrame(frame: Frame) throws {
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2,
                          y: frame.y + frame.height / 2)
  }
}

public extension View where Self: HybridViewSpec {
  //MARK: Child mutations

  func appendChild(child: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    view.addSubview(childView)
    child.parentReference = self
    child.parentGeneration = childrenGeneration
  }
  
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    let beforeChildView = try getAllowedChildView(child: beforeChild)
    guard beforeChild.parent === self else {
      throw RuntimeError("Cannot insert child: beforeChild is not a child of this view.")
    }
    if child === beforeChild {
      return
    }
    view.insertSubview(childView, belowSubview: beforeChildView)
    child.parentReference = self
    child.parentGeneration = childrenGeneration
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    guard child.parent === self else {
      throw RuntimeError("Cannot remove child: child is not a child of this view.")
    }
    childView.removeFromSuperview()
    child.parentReference = nil
  }

  func removeAllChildren() {
    // Invalidate direct children's links without retaining their wrappers.
    childrenGeneration += 1
    for subview in view.subviews {
      subview.removeFromSuperview()
    }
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
}

public extension View {
  func afterUpdate() {
    let isYogaNodeDirty = YGNodeIsDirty(yogaNode.ref)
    if isYogaNodeDirty {
      let overflow = YGNodeStyleGetOverflow(yogaNode.ref)
      view.clipsToBounds = overflow == .hidden
    }
  }

  //MARK: Gestures

  func setGestureRecognizers(gestureRecognizers: [any HybridGestureRecognizerSpec]?) throws {
    view.gestureRecognizers?.forEach { prevGestureRecognizer in
      view.removeGestureRecognizer(prevGestureRecognizer)
    }
    gestureRecognizers?.forEach { newGestureRecognizer in
      view.addGestureRecognizer(newGestureRecognizer.gestureRecognizer)
    }
  }
  
  var isUserInteractionEnabled: Bool {
    get {
      return view.isUserInteractionEnabled
    }
    set {
      view.isUserInteractionEnabled = newValue
    }
  }
}
