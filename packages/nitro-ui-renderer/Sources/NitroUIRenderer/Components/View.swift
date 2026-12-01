//
//  View.swift
//  NitroUIRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

public import UIKit
internal import NitroModules

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  associatedtype AllowedChildrenType
  var view: ViewType { get }
  var layoutNode: LayoutNode { get }
  var parentReference: (any HybridViewSpec)? { get set }
  var gestureRecognizers: [any HybridGestureRecognizerSpec] { get set }
  var layoutNodePtr: Double { get }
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

  func setHidden(hidden: Bool) {
    view.isHidden = hidden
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

  // The x/y translation offsets the view's center instead of living in the layer transform. UIViewPropertyAnimator
  // animates transform changes additively, using the delta between the old and new matrices. When a translation and
  // a rotation share the matrix, that delta carries a translation too, so the view swings along an arc while it
  // rotates. Keeping the translation in the center leaves the transform with rotation and scale around the center.
  private static var planarTranslationKey: String { "nitroUITranslation" }

  private var planarTranslation: CGPoint {
    (view.layer.value(forKey: Self.planarTranslationKey) as? NSValue)?.cgPointValue ?? .zero
  }

  /// The view's center for a layout frame, offset by its translation.
  internal func layoutCenter(for frame: Frame) -> CGPoint {
    let offset = planarTranslation
    return CGPoint(x: frame.x + frame.width / 2 + offset.x,
                   y: frame.y + frame.height / 2 + offset.y)
  }

  var translation: Point3D {
    let offset = planarTranslation
    return Point3D(x: offset.x, y: offset.y, z: Double(view.layer.transform.m43))
  }

  func setTranslation(x: Double, y: Double, z: Double) throws {
    guard x.isFinite && y.isFinite && z.isFinite else {
      throw RuntimeError("Invalid translation (\(x), \(y), \(z)): expected finite numbers.")
    }
    let previous = planarTranslation
    let next = CGPoint(x: x, y: y)
    if previous != next {
      view.layer.setValue(NSValue(cgPoint: next), forKey: Self.planarTranslationKey)
      let center = view.center
      view.center = CGPoint(x: center.x - previous.x + next.x, y: center.y - previous.y + next.y)
    }
    // A z translation commutes with a z rotation, so it can stay in the transform.
    if view.layer.transform.m43 != CGFloat(z) {
      var transform = view.layer.transform
      transform.m43 = CGFloat(z)
      view.layer.transform = transform
    }
  }

  // Scale and rotation share the transform's upper 3x3 matrix, so they go through Core Animation's transform key
  // paths, which decompose the matrix and keep the other component.
  private func transformComponent(_ keyPath: String) -> Double {
    (view.layer.value(forKeyPath: keyPath) as? NSNumber)?.doubleValue ?? 0
  }

  var scale: Point3D {
    let x = transformComponent("transform.scale.x")
    let y = transformComponent("transform.scale.y")
    let z = transformComponent("transform.scale.z")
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
    let next = Point3D(x: x == 0 ? zeroScaleReplacement : x,
                       y: y == 0 ? zeroScaleReplacement : y,
                       z: z == 0 ? zeroScaleReplacement : z)
    let current = scale
    if current.x == next.x && current.y == next.y && current.z == next.z {
      return
    }
    var transform = view.layer.transform
    if transformComponent("transform.rotation.z") == 0 {
      transform.m11 = CGFloat(next.x)
      transform.m22 = CGFloat(next.y)
      transform.m33 = CGFloat(next.z)
      view.layer.transform = transform
      return
    }
    let layer = view.layer
    layer.setValue(next.x, forKeyPath: "transform.scale.x")
    layer.setValue(next.y, forKeyPath: "transform.scale.y")
    layer.setValue(next.z, forKeyPath: "transform.scale.z")
  }

  var rotation: Double {
    transformComponent("transform.rotation.z") * 180 / .pi
  }

  func setRotation(degrees: Double) throws {
    guard degrees.isFinite else {
      throw RuntimeError("Invalid rotation \(degrees): expected a finite number.")
    }
    let radians = degrees.truncatingRemainder(dividingBy: 360) * .pi / 180
    if abs(transformComponent("transform.rotation.z") - atan2(sin(radians), cos(radians))) < 1e-9 {
      return
    }
    view.layer.setValue(radians, forKeyPath: "transform.rotation.z")
  }

  func getFrame() -> Frame {
    let size = view.bounds.size
    let center = view.center
    let offset = planarTranslation
    return Frame(x: center.x - offset.x - size.width / 2,
                 y: center.y - offset.y - size.height / 2,
                 width: size.width,
                 height: size.height)
  }

  func setFrame(frame: Frame) throws {
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = layoutCenter(for: frame)
  }

  func afterUpdate() {}

  var clipsToBounds: Bool {
    get { styledContent.clipsToBounds }
    set { styledContent.clipsToBounds = newValue }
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
  var layoutNodePtr: Double {
    layoutNode.bindFrameOwner(self)
    let address = UInt(bitPattern: layoutNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }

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
