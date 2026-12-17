package com.margelo.nitro.renderer

import android.graphics.Matrix
import android.view.MotionEvent
import android.view.View
import java.lang.ref.WeakReference

/**
 * Keeps a recognizer's latest touch position in pixels of the view that received it. Touch events only store it;
 * [locate] maps it into another view when JavaScript asks.
 */
internal class GestureLocation {
  private var host: WeakReference<View>? = null
  private var x = 0f
  private var y = 0f

  fun update(view: View, event: MotionEvent) {
    if (host?.get() !== view) host = WeakReference(view)
    val count = event.pointerCount
    if (count == 1) {
      x = event.x
      y = event.y
      return
    }
    // Like UIKit, use the centroid of the touches that are still down.
    val lifted = if (event.actionMasked == MotionEvent.ACTION_POINTER_UP) event.actionIndex else -1
    var sumX = 0f
    var sumY = 0f
    for (index in 0 until count) {
      if (index == lifted) continue
      sumX += event.getX(index)
      sumY += event.getY(index)
    }
    val touches = if (lifted < 0) count else count - 1
    x = sumX / touches
    y = sumY / touches
  }

  /** Activations without a touch, such as from TalkBack, happen at the view's center, as on iOS. */
  fun center(view: View) {
    if (host?.get() !== view) host = WeakReference(view)
    x = view.width / 2f
    y = view.height / 2f
  }

  fun locate(target: HybridViewSpec): Point {
    val view = ViewState.of(target).view
    val density = view.resources.displayMetrics.density.toDouble()
    val source = host?.get()
    if (source == null || source === view) return Point(x / density, y / density)
    // Only the views below their closest shared ancestor affect the mapping, so stop there.
    val ancestor = commonAncestor(source, view)
    source.getMatrixTo(ancestor, sourceMatrix)
    view.getMatrixTo(ancestor, targetMatrix)
    require(targetMatrix.invert(inverseMatrix)) { "Cannot resolve gesture coordinates in a view with zero scale." }
    sourceMatrix.postConcat(inverseMatrix)
    point[0] = x
    point[1] = y
    sourceMatrix.mapPoints(point)
    return Point(point[0] / density, point[1] / density)
  }

  companion object {
    /** Returns the closest view that contains both, or null when they are in different windows. */
    private fun commonAncestor(first: View, second: View): View? {
      var a: View? = first
      var b: View? = second
      var depthA = depth(first)
      var depthB = depth(second)
      while (depthA > depthB) {
        a = a?.parent as? View
        depthA--
      }
      while (depthB > depthA) {
        b = b?.parent as? View
        depthB--
      }
      while (a !== b) {
        a = a?.parent as? View
        b = b?.parent as? View
      }
      return a
    }

    private fun depth(view: View): Int {
      var depth = 0
      var parent = view.parent
      while (parent is View) {
        depth++
        parent = parent.parent
      }
      return depth
    }

    // Scratch space for locate, which only runs on the main thread.
    private val sourceMatrix = Matrix()
    private val targetMatrix = Matrix()
    private val inverseMatrix = Matrix()
    private val point = FloatArray(2)
  }
}
