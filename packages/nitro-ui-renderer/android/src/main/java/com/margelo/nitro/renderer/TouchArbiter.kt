package com.margelo.nitro.renderer

import android.graphics.Matrix
import android.view.MotionEvent
import android.view.View

/**
 * Gives the gestures of a touch each single-pointer move before Android dispatches it.
 *
 * Android hands a touch to one view at a time. A scroll view takes a drag from its content in `onInterceptTouchEvent`,
 * which runs before the content sees the move that crosses the touch slop, so a pan in the content never got a drag
 * along the scroll axis. On iOS that pan takes the drag. The outermost [GestureHost] under a touch owns an arbiter. The
 * gestures that `ACTION_DOWN` reaches through normal dispatch join it, and the arbiter hands them each later move before
 * it dispatches the move. A pan that begins on that move calls `requestDisallowInterceptTouchEvent`, so the scroll view
 * leaves the drag to it. When an ancestor takes the touch anyway, the gesture still gets `ACTION_CANCEL` from normal
 * dispatch and leaves.
 *
 * Android still decides which views take part, since only views that `ACTION_DOWN` reaches join. Moves with more than
 * one pointer go through normal dispatch, which splits them between the views the pointers went down on. The arbiter
 * keeps its gestures only until the touch ends.
 */
class TouchArbiter internal constructor(private val root: View) {
  private val participants = ArrayList<GestureDispatcher>(4)
  private val delivering = ArrayList<GestureDispatcher>(4)
  private val transform = Matrix()
  private val inverse = Matrix()
  private val path = ArrayList<View>(16)

  /** Whether the participants already received the event the root is dispatching. */
  internal var deliveredEarly = false
    private set

  /** Called by the root host before it dispatches [event]. */
  internal fun beforeDispatch(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> participants.clear()
      MotionEvent.ACTION_MOVE -> if (event.pointerCount == 1 && participants.isNotEmpty()) deliverEarly(event)
    }
  }

  /** Called by the root host after it dispatched [event], also when dispatching threw. */
  internal fun afterDispatch(event: MotionEvent) {
    deliveredEarly = false
    val action = event.actionMasked
    if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) participants.clear()
  }

  internal fun join(participant: GestureDispatcher) {
    if (participant !in participants) participants.add(participant)
  }

  internal fun leave(participant: GestureDispatcher) {
    participants.remove(participant)
  }

  internal fun contains(participant: GestureDispatcher) = participant in participants

  private fun deliverEarly(event: MotionEvent) {
    deliveredEarly = true
    // A gesture's callback can detach a view, and that view's gestures leave during the loop.
    for (index in participants.indices) delivering.add(participants[index])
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
