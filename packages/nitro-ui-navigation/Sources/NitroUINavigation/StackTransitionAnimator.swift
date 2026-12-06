internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class StackTransitionAnimator: NSObject, UIViewControllerAnimatedTransitioning {
  private let operation: StackTransitionOperation
  private let interpolate: any Callback<StackTransitionInput, StackTransitionFrame?>
  private let size: CGSize
  private let isRTL: Bool
  private var initialFrame: StackTransitionFrame?
  private var failed = false
  private var displayLink: CADisplayLink?
  private var update: ((Double) -> Void)?
  private var startTime: CFTimeInterval = 0
  private static let duration = 0.3

  init(operation: UINavigationController.Operation, view: UIView,
       interpolate: any Callback<StackTransitionInput, StackTransitionFrame?>) {
    self.operation = operation == .push ? .push : .pop
    self.interpolate = interpolate
    size = view.bounds.size
    isRTL = view.effectiveUserInterfaceLayoutDirection == .rightToLeft
    super.init()
    initialFrame = frame(at: 0)
  }

  func transitionDuration(using transitionContext: (any UIViewControllerContextTransitioning)?) -> TimeInterval {
    return initialFrame == nil ? 0 : Self.duration
  }

  func animateTransition(using context: any UIViewControllerContextTransitioning) {
    guard let toController = context.viewController(forKey: .to), let incoming = context.view(forKey: .to) else {
      context.completeTransition(false)
      return
    }
    let container = context.containerView
    incoming.frame = context.finalFrame(for: toController)
    guard let initialFrame, let outgoing = context.view(forKey: .from) else {
      container.addSubview(incoming)
      context.completeTransition(!context.transitionWasCancelled)
      return
    }
    let incomingWasInContainer = incoming.superview === container
    if operation == .pop && outgoing.superview === container {
      container.insertSubview(incoming, belowSubview: outgoing)
    } else {
      container.addSubview(incoming)
    }
    container.layoutIfNeeded()
    let leaving = Surface(outgoing)
    let entering = Surface(incoming)
    leaving.apply(initialFrame.outgoing)
    entering.apply(initialFrame.incoming)
    update = { [weak self] progress in
      guard let self else { return }
      let next = frame(at: progress)
      leaving.apply(next?.outgoing)
      entering.apply(next?.incoming)
      if progress >= 1 || context.transitionWasCancelled {
        displayLink?.invalidate()
        displayLink = nil
        update = nil
        let completed = !context.transitionWasCancelled
        if completed && operation == .pop && outgoing.superview === container {
          // Remove the popped view before clearing its final visual frame.
          outgoing.removeFromSuperview()
        } else if !completed && !incomingWasInContainer && incoming.superview === container {
          incoming.removeFromSuperview()
        }
        leaving.apply(nil)
        entering.apply(nil)
        context.completeTransition(completed)
      }
    }
    startTime = CACurrentMediaTime()
    let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
    displayLink = link
    link.add(to: .main, forMode: .common)
  }

  @objc private func tick(_ link: CADisplayLink) {
    update?(min(1, max(0, (link.timestamp - startTime) / Self.duration)))
  }

  private func frame(at progress: Double) -> StackTransitionFrame? {
    guard !failed else { return nil }
    do {
      return try interpolate.callSync(StackTransitionInput(operation: operation, progress: progress,
                                                          width: size.width, height: size.height,
                                                          isRTL: isRTL, isAndroid: false))
    } catch {
      failed = true
      UIErrorHandler.report(error)
      return nil
    }
  }

  private final class Surface {
    private static let transformKey = "nitroStackTransform"
    private static let opacityKey = "nitroStackOpacity"
    private let view: UIView
    private let initialMask: CALayer?
    private let dim = CALayer()
    private let clip = CAShapeLayer()
    private let motionAnimation = CABasicAnimation(keyPath: "transform")
    private let opacityAnimation = CABasicAnimation(keyPath: "opacity")

    init(_ view: UIView) {
      self.view = view
      initialMask = view.layer.mask
      dim.backgroundColor = UIColor.black.cgColor
      clip.fillColor = UIColor.black.cgColor
      for animation in [motionAnimation, opacityAnimation] {
        animation.duration = 1
        animation.fillMode = .both
        animation.isRemovedOnCompletion = false
      }
    }

    func apply(_ style: StackTransitionStyle?) {
      CATransaction.begin()
      CATransaction.setDisableActions(true)
      let scale = finite(style?.scale, fallback: 1)
      let angle = finite(style?.rotationY) * .pi / 180
      var motion = CATransform3DIdentity
      if angle != 0 { motion.m34 = -1 / 1000 }
      motion = CATransform3DTranslate(motion, finite(style?.translateX), finite(style?.translateY), 0)
      motion = CATransform3DScale(motion, scale, scale, 1)
      motion = CATransform3DRotate(motion, angle, 0, 1, 0)
      // Apply motion to the presentation layer so UIKit continues to lay out the screen in its final frame.
      if CATransform3DIsIdentity(motion) {
        view.layer.removeAnimation(forKey: Self.transformKey)
      } else {
        let value = NSValue(caTransform3D: CATransform3DConcat(motion, view.layer.transform))
        motionAnimation.fromValue = value
        motionAnimation.toValue = value
        view.layer.add(motionAnimation, forKey: Self.transformKey)
      }

      let opacity = fraction(style?.opacity, fallback: 1)
      if opacity == 1 {
        view.layer.removeAnimation(forKey: Self.opacityKey)
      } else {
        let value = CGFloat(view.layer.opacity) * opacity
        opacityAnimation.fromValue = value
        opacityAnimation.toValue = value
        view.layer.add(opacityAnimation, forKey: Self.opacityKey)
      }

      let dimOpacity = fraction(style?.dimOpacity)
      if dimOpacity > 0 {
        dim.frame = view.bounds
        dim.opacity = Float(dimOpacity)
        if dim.superlayer == nil { view.layer.addSublayer(dim) }
      } else {
        dim.removeFromSuperlayer()
      }
      let left = fraction(style?.clipLeft)
      let right = fraction(style?.clipRight)
      let top = fraction(style?.clipTop)
      let bottom = fraction(style?.clipBottom)
      if left + right + top + bottom > 0 {
        let size = view.bounds.size
        let rect = CGRect(x: left * size.width, y: top * size.height,
                          width: max(0, 1 - left - right) * size.width,
                          height: max(0, 1 - top - bottom) * size.height)
        clip.frame = view.bounds
        clip.path = CGPath(rect: rect, transform: nil)
        view.layer.mask = clip
      } else if view.layer.mask === clip {
        view.layer.mask = initialMask
      }
      CATransaction.commit()
    }

    private func finite(_ value: Double?, fallback: CGFloat = 0) -> CGFloat {
      guard let value, value.isFinite else { return fallback }
      return CGFloat(value)
    }

    private func fraction(_ value: Double?, fallback: CGFloat = 0) -> CGFloat {
      return min(1, max(0, finite(value, fallback: fallback)))
    }
  }
}
