package com.margelo.nitro.renderer

import com.margelo.nitro.core.Callback

interface ViewOperations {
  val parent: HybridViewSpec?
  val safeAreaInsets: EdgeInsets
  val layoutNodePtr: Double
  val backgroundColor: Double?
  var clipsToBounds: Boolean
  var opacity: Double
  var borderWidth: Double?
  val borderColor: Double?
  var cornerRadius: Double
  var maskedCorners: Array<Corner>
  var cornerCurve: CornerCurve
  val translation: Point3D
  val scale: Point3D
  val rotation: Double
  var isUserInteractionEnabled: Boolean
  var accessible: Boolean
  var ariaLabel: String?
  var accessibilityHint: String?
  var role: AccessibilityRole?
  var ariaDisabled: Boolean
  var ariaSelected: Boolean
  var ariaChecked: AccessibilityCheckedState?
  var ariaExpanded: Boolean?
  var ariaBusy: Boolean
  var ariaHidden: Boolean
  var ariaValueMin: Double?
  var ariaValueMax: Double?
  var ariaValueNow: Double?
  var ariaValueText: String?
  var accessibilityActions: Array<AccessibilityAction>?
  var onAccessibilityAction: Callback<(actionName: String) -> Unit>?
  var ariaModal: Boolean

  fun setBackgroundColor(color: Double?)

  fun setHidden(hidden: Boolean)

  fun setBorderColor(color: Double?)

  fun setTranslation(x: Double, y: Double, z: Double)

  fun setScale(x: Double, y: Double, z: Double)

  fun setRotation(degrees: Double)

  fun getFrame(): Frame

  fun getFrameInWindow(): Frame

  fun setFrame(frame: Frame)

  fun appendChild(child: HybridViewSpec)

  fun insertBefore(child: HybridViewSpec, beforeChild: HybridViewSpec)

  fun removeChild(child: HybridViewSpec)

  fun afterUpdate()

  fun setGestureRecognizers(gestureRecognizers: Array<HybridGestureRecognizerSpec>?)

  fun animate(
    duration: Double,
    curve: AnimationCurve,
    animations: Callback<() -> Unit>,
  ): HybridAnimatorSpec

  fun animateSpring(
    duration: Double,
    dampingRatio: Double,
    animations: Callback<() -> Unit>,
  ): HybridAnimatorSpec
}
