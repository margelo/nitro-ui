package com.margelo.nitro.renderer

import android.graphics.Matrix
import android.view.MotionEvent
import android.view.View

/**
 * Hands the gestures of a touch its single-pointer events, and decides between gestures that want the same touch.
 *
 * Android hands a touch to one view at a time. A scroll view takes a drag from its content in `onInterceptTouchEvent`,
 * which runs before the content sees the move that crosses the touch slop, so a pan in the content never got a drag
 * along the scroll axis. On iOS that pan takes the drag. The outermost [GestureHost] under a touch owns an arbiter. The
 * gestures that `ACTION_DOWN` reaches through normal dispatch join it. The arbiter hands them that `ACTION_DOWN` after
 * dispatching it, and later single-pointer events before dispatching them, innermost view first, so a view's gesture
 * gets to recognize before its ancestors' gestures as on iOS. When an ancestor takes the touch, a gesture still gets
 * `ACTION_CANCEL` from normal dispatch and leaves, unless that ancestor is a scroll view whose
 * [HybridScrollPanGestureRecognizer] the gesture recognizes simultaneously with.
 *
 * Gestures are exclusive by default, like `UIGestureRecognizer`. A gesture that is ready to begin asks [decide]. It
 * waits while a gesture it requires to fail is possible, and fails when a gesture it cannot run with is active. When
 * it begins, the possible gestures it cannot run with fail. A continuous gesture that cannot run with scrolling then
 * calls `requestDisallowInterceptTouchEvent`, so scroll views leave the drag to it. A gesture that is still possible
 * when the touch ends, such as a tap waiting for a second tap, stays until it fails or recognizes.
 *
 * Android still decides which views take part, since only views that `ACTION_DOWN` reaches join. Events with more
 * than one pointer go through normal dispatch, which splits them between the views the pointers went down on.
 */
class TouchArbiter internal constructor(private val root: View) {
  private class Member(val gesture: ArbitratedGesture, val view: View)

  private val participants = ArrayList<GestureDispatcher>(4)
  private val delivering = ArrayList<GestureDispatcher>(4)
  private val members = ArrayList<Member>(8)
  private val transform = Matrix()
  private val inverse = Matrix()
  private val path = ArrayList<View>(16)

  /**
   * The action of the event the root is dispatching when the participants already received it, or -1. A view that
   * takes the touch during that dispatch sends `ACTION_CANCEL`, which the participants did not receive yet.
   */
  private var deliveredAction = NOT_DELIVERED

  /** Whether the root is dispatching `ACTION_DOWN`. The participants get it after dispatch. */
  internal var dispatchingDown = false
    private set

  /** The scroll view that took the touch from its content during the current dispatch. */
  private var takingScroll: NitroScrollView? = null

  /** Called by the root host before it dispatches [event]. */
  internal fun beforeDispatch(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        participants.clear()
        dispatchingDown = true
        // Gestures that are still possible, such as a double tap after its first tap, take part in this touch too.
        val iterator = members.iterator()
        while (iterator.hasNext()) {
          val gesture = iterator.next().gesture
          if (gesture.recognizer.state == GestureRecognizerState.POSSIBLE) continue
          iterator.remove()
          gesture.arbiter = null
        }
      }
      MotionEvent.ACTION_MOVE -> if (event.pointerCount == 1 && participants.isNotEmpty()) deliver(event)
      MotionEvent.ACTION_UP,
      MotionEvent.ACTION_CANCEL -> if (participants.isNotEmpty()) deliver(event)
    }
  }

  /** Called by the root host after it dispatched [event], also when dispatching threw. */
  internal fun afterDispatch(event: MotionEvent) {
    deliveredAction = NOT_DELIVERED
    takingScroll = null
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        dispatchingDown = false
        if (participants.isNotEmpty()) deliver(event)
        deliveredAction = NOT_DELIVERED
      }
      MotionEvent.ACTION_UP,
      MotionEvent.ACTION_CANCEL -> participants.clear()
    }
  }

  internal fun join(participant: GestureDispatcher) {
    if (participant !in participants) participants.add(participant)
    for (gesture in participant.gestures) add(gesture, participant.view)
  }

  internal fun leave(participant: GestureDispatcher) {
    participants.remove(participant)
  }

  /** Whether [participant] already received the event with [action] that the root is dispatching. */
  internal fun delivered(participant: GestureDispatcher, action: Int) =
    deliveredAction == action && participant in participants

  /** Adds [gesture], on [view], to the gestures this arbiter decides between. */
  internal fun add(gesture: ArbitratedGesture, view: View) {
    val current = gesture.arbiter
    if (current === this && members.any { it.gesture === gesture }) return
    current?.remove(gesture)
    members.add(Member(gesture, view))
    gesture.arbiter = this
  }

  internal fun remove(gesture: ArbitratedGesture) {
    members.removeAll { it.gesture === gesture }
    if (gesture.arbiter === this) gesture.arbiter = null
  }

  /** Whether [gesture] may leave `POSSIBLE` now. Called before its `gestureRecognizerShouldBegin`. */
  internal fun decide(gesture: ArbitratedGesture): GestureDecision {
    var waits = false
    // A relation callback runs JavaScript, which can change the gestures, so this reads the list by index.
    var index = 0
    while (index < members.size) {
      val other = members[index++].gesture
      if (other === gesture) continue
      val state = other.recognizer.state
      if (state == GestureRecognizerState.FAILED || state == GestureRecognizerState.CANCELLED) continue
      if (requiresFailure(gesture, of = other)) {
        if (state == GestureRecognizerState.POSSIBLE) waits = true else return GestureDecision.FAIL
      } else if (state.isActive && !simultaneous(gesture, other)) {
        return GestureDecision.FAIL
      }
    }
    return if (waits) GestureDecision.WAIT else GestureDecision.BEGIN
  }

  /** Called by a gesture when its state changes from [previous] to [next]. */
  internal fun stateChanged(gesture: ArbitratedGesture, previous: GestureRecognizerState, next: GestureRecognizerState) {
    if (previous != GestureRecognizerState.POSSIBLE) return
    when (next) {
      GestureRecognizerState.BEGAN -> recognized(gesture, continuous = true)
      GestureRecognizerState.ENDED -> recognized(gesture, continuous = false)
      GestureRecognizerState.FAILED,
      GestureRecognizerState.CANCELLED -> failed()
      else -> Unit
    }
  }

  private fun recognized(gesture: ArbitratedGesture, continuous: Boolean) {
    val scrolls = gesture is HybridScrollPanGestureRecognizer
    var runsWithScrolling = false
    for (member in members.toList()) {
      val other = member.gesture
      if (other === gesture || other.arbiter !== this) continue
      val otherScrolls = other is HybridScrollPanGestureRecognizer
      val possible = other.recognizer.state == GestureRecognizerState.POSSIBLE
      // Relation callbacks run JavaScript, so they run only for gestures this one can still fail, and for scrolling.
      if (!possible && !otherScrolls) continue
      val waits = requiresFailure(other, of = gesture)
      val together = !waits && simultaneous(gesture, other)
      if (otherScrolls && together) runsWithScrolling = true
      if (possible && !together && (waits || gesture.canPrevent(other))) other.prevent()
    }
    if (!continuous || scrolls || runsWithScrolling) return
    // Scrolling ancestors without a stand-in gesture, such as a list, leave the drag to the gesture too.
    val view = members.firstOrNull { it.gesture === gesture }?.view ?: return
    view.parent?.requestDisallowInterceptTouchEvent(true)
  }

  private fun failed() {
    for (member in members.toList()) {
      val other = member.gesture
      if (other.arbiter === this && other.recognizer.state == GestureRecognizerState.POSSIBLE) other.retry()
    }
  }

  private fun simultaneous(a: ArbitratedGesture, b: ArbitratedGesture): Boolean =
    a.relates(GestureRelation.RECOGNIZE_SIMULTANEOUSLY, b.recognizer) ||
      b.relates(GestureRelation.RECOGNIZE_SIMULTANEOUSLY, a.recognizer)

  private fun requiresFailure(gesture: ArbitratedGesture, of: ArbitratedGesture): Boolean =
    gesture.relates(GestureRelation.REQUIRE_FAILURE_OF, of.recognizer) ||
      of.relates(GestureRelation.BE_REQUIRED_TO_FAIL_BY, gesture.recognizer)

  /** Called when [scrollView] takes the touch from its content during the current dispatch. */
  internal fun scrollTookTouch(scrollView: NitroScrollView) {
    takingScroll = scrollView
  }

  /**
   * Whether [participant] keeps the touch after the scroll view that took it in this dispatch sent it
   * `ACTION_CANCEL`. Its gestures that are still in progress recognize simultaneously with scrolling, and the arbiter
   * keeps handing them the touch.
   */
  internal fun keepsTouch(participant: GestureDispatcher): Boolean {
    val scrollView = takingScroll ?: return false
    if (participant !in participants || !participant.view.isDescendant(of = scrollView)) return false
    return participant.gestures.any { it.recognizer.state.isInProgress }
  }

  /**
   * Called when [scrollView] got `ACTION_CANCEL` from an ancestor after it took the touch. Its content no longer gets
   * events through normal dispatch, so the participants in it get `ACTION_CANCEL` here.
   */
  internal fun scrollLostTouch(scrollView: NitroScrollView, event: MotionEvent) {
    if (deliveredAction == MotionEvent.ACTION_CANCEL) return
    for (participant in participants.toList()) {
      if (!participant.view.isDescendant(of = scrollView)) continue
      participants.remove(participant)
      val local = MotionEvent.obtain(event)
      try {
        if (mapToLocal(participant.view, local)) participant.receive(local)
      } finally {
        local.recycle()
      }
    }
  }

  private fun View.isDescendant(of: View): Boolean {
    var current = parent
    while (current != null) {
      if (current === of) return true
      current = current.parent
    }
    return false
  }

  /** Hands [event] to the participants, innermost view first. */
  private fun deliver(event: MotionEvent) {
    deliveredAction = event.actionMasked
    // A gesture's callback can detach a view, and that view's gestures leave during the loop.
    for (index in participants.indices.reversed()) delivering.add(participants[index])
    try {
      for (index in delivering.indices) {
        val participant = delivering[index]
        if (participant !in participants) continue
        val local = MotionEvent.obtain(event)
        try {
          if (mapToLocal(participant.view, local)) participant.receive(local)
        } finally {
          local.recycle()
        }
      }
    } finally {
      delivering.clear()
    }
  }

  /**
   * Maps [event] from the root's coordinates into [view]'s, the way `ViewGroup` does when it dispatches to a child.
   * Returns false when the view is no longer below the root.
   */
  private fun mapToLocal(view: View, event: MotionEvent): Boolean {
    path.clear()
    var current = view
    while (current !== root) {
      path.add(current)
      val parent = current.parent as? View
      if (parent == null) {
        path.clear()
        return false
      }
      current = parent
    }
    var offsetX = 0f
    var offsetY = 0f
    var transformed = false
    transform.reset()
    for (index in path.indices.reversed()) {
      val child = path[index]
      val parent = child.parent as View
      val dx = (parent.scrollX - child.left).toFloat()
      val dy = (parent.scrollY - child.top).toFloat()
      val matrix = child.matrix
      if (!transformed && matrix.isIdentity) {
        offsetX += dx
        offsetY += dy
        continue
      }
      if (!transformed) {
        transform.setTranslate(offsetX, offsetY)
        transformed = true
      }
      transform.postTranslate(dx, dy)
      if (!matrix.isIdentity && matrix.invert(inverse)) transform.postConcat(inverse)
    }
    path.clear()
    if (transformed) event.transform(transform) else event.offsetLocation(offsetX, offsetY)
    return true
  }

  companion object {
    private const val NOT_DELIVERED = -1

    /** The arbiter of the outermost host above [view], created when first needed. */
    internal fun of(view: View): TouchArbiter? {
      var root: View? = view.takeIf { it is GestureHost }
      var current = view.parent
      while (current != null) {
        if (current is GestureHost && current is View) root = current
        current = current.parent
      }
      val host = root as? GestureHost ?: return null
      return host.touchArbiter ?: TouchArbiter(root).also { host.touchArbiter = it }
    }
  }
}
