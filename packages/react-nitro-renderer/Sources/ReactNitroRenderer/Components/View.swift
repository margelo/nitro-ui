//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public import UIKit
internal import NitroModules
internal import yoga

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  associatedtype AllowedChildrenType
  var view: ViewType { get }
  var yogaNode: YGNode { get }
  var parentReference: (any HybridViewSpec)? { get set }
  var gestureRecognizers: [any HybridGestureRecognizerSpec] { get set }
  var yogaNodePtr: Double { get }
  var cornerCurve: CornerCurve { get set }
}

public extension View {
  var safeAreaInsets: EdgeInsets {
    let insets = view.safeAreaInsets
    return EdgeInsets(insets)
  }

  var parent: (any HybridViewSpec)? {
    return parentReference
  }

  var yogaNodePtr: Double {
    let address = UInt(bitPattern: yogaNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }
  
  //MARK: Props
  
  private var styledContent: UIView {
    if let host = view as? any ShadowContentHost { return host.styledContent }
    return view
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

  func setBackgroundColor(color: Double?) throws {
    guard let color else {
      view.backgroundColor = nil
      return
    }
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.backgroundColor = UIColor(rgba: rgba)
  }

  var opacity: Double {
    get {
      return view.alpha
    }
    set {
      view.alpha = newValue
    }
  }
  
  var borderWidth: Double? {
    get {
      return styledContent.layer.borderWidth
    }
    set {
      styledContent.layer.borderWidth = newValue ?? 0
      (view as? NativeContainerView)?.setNeedsLayout()
    }
  }
  
  var borderColor: Double? {
    guard let color = styledContent.layer.borderColor else {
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
      styledContent.layer.borderColor = nil
      return;
    }
    
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    styledContent.layer.borderColor = UIColor(rgba: rgba).cgColor
  }
  
  var cornerRadius: Double {
    get {
      return styledContent.layer.cornerRadius
    }
    set {
      styledContent.layer.cornerRadius = newValue
      (view as? NativeContainerView)?.updateBackgroundGradientCorners()
    }
  }

  var maskedCorners: [Corner] {
    get {
      let mask = styledContent.layer.maskedCorners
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
      styledContent.layer.maskedCorners = mask
      (view as? NativeContainerView)?.updateBackgroundGradientCorners()
    }
  }

  var cornerCurve: CornerCurve {
    get {
      let curve = styledContent.layer.cornerCurve
      return CornerCurve(curve)
    }
    set {
      let curve = newValue.toUICornerCurve()
      styledContent.layer.cornerCurve = curve
      (view as? NativeContainerView)?.updateBackgroundGradientCorners()
    }
  }

  var translation: Point3D {
    let transform = view.layer.transform
    let x = Double(transform.m41)
    let y = Double(transform.m42)
    let z = Double(transform.m43)
    return Point3D(x: x, y: y, z: z)
  }

  func setTranslation(x: Double, y: Double, z: Double) throws {
    guard x.isFinite && y.isFinite && z.isFinite else {
      throw RuntimeError("Invalid translation (\(x), \(y), \(z)): expected finite numbers.")
    }
    var transform = view.layer.transform
    transform.m41 = CGFloat(x)
    transform.m42 = CGFloat(y)
    transform.m43 = CGFloat(z)
    let isUnchanged = CATransform3DEqualToTransform(view.layer.transform, transform)
    if isUnchanged {
      return
    }
    view.layer.transform = transform
  }

  var scale: Point3D {
    let transform = view.layer.transform
    let x = Double(transform.m11)
    let y = Double(transform.m22)
    let z = Double(transform.m33)
    return Point3D(x: x, y: y, z: z)
  }

  func setScale(x: Double, y: Double, z: Double) throws {
    guard x.isFinite && y.isFinite && z.isFinite else {
      throw RuntimeError("Invalid scale (\(x), \(y), \(z)): expected finite numbers.")
    }
    // TODO: Remove zero substitution once UIKit fixes zero-scale transform interpolation on all supported iOS versions.
    // Reports: https://stackoverflow.com/questions/25964224/cgaffinetransformscale-not-working-with-zero-scale
    // https://stackoverflow.com/questions/75793513/uiview-animation-downscale-instantly-hides-the-view
    let zeroScaleReplacement = 0.00001
    var transform = view.layer.transform
    transform.m11 = CGFloat(x == 0 ? zeroScaleReplacement : x)
    transform.m22 = CGFloat(y == 0 ? zeroScaleReplacement : y)
    transform.m33 = CGFloat(z == 0 ? zeroScaleReplacement : z)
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

  func afterUpdate() {
    defaultAfterUpdate()
  }

  /// Applies the shared view updates before component-specific updates.
  func defaultAfterUpdate() {
    updateClipping()
  }

  func updateClipping() {
    let isYogaNodeDirty = YGNodeIsDirty(yogaNode.ref)
    if isYogaNodeDirty {
      let overflow = YGNodeStyleGetOverflow(yogaNode.ref)
      styledContent.clipsToBounds = overflow == .hidden
    }
  }

  //MARK: Gestures

  func setGestureRecognizers(gestureRecognizers: [any HybridGestureRecognizerSpec]?) throws {
    let nextGestureRecognizers = gestureRecognizers ?? []
    for gesture in self.gestureRecognizers {
      let recognizer = gesture.gestureRecognizer
      view.removeGestureRecognizer(recognizer)
      gesture.owner = nil
    }
    for gesture in nextGestureRecognizers {
      if let previousOwner = gesture.owner {
        previousOwner.gestureRecognizers.removeAll { $0 === gesture }
      }
      let recognizer = gesture.gestureRecognizer
      view.addGestureRecognizer(recognizer)
      gesture.owner = self
    }
    self.gestureRecognizers = nextGestureRecognizers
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

public extension View where Self: HybridViewSpec {
  //MARK: Child mutations

  func appendChild(child: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    styledContent.addSubview(childView)
    child.parentReference = self
  }
  
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    let beforeChildView = try getAllowedChildView(child: beforeChild)
    if child === beforeChild {
      return
    }
    styledContent.insertSubview(childView, belowSubview: beforeChildView)
    child.parentReference = self
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    let childView = try getAllowedChildView(child: child)
    childView.removeFromSuperview()
    child.parentReference = nil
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
