package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.RectF
import android.view.View
import android.view.animation.AnimationUtils
import android.view.ViewGroup
import java.lang.ref.WeakReference
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/**
 * One capture and filter chain for every blur view over a source on the layer path when they need more distinct
 * chains than [BlurTargetGroup.SEPARATE_CHAINS]: different radii, or progressive blurs. A chain's cost is mostly its
 * filter layers, not its capture, so one chain per radius costs about the same per view whatever the views share.
 *
 * The chain is a progressive one, built for the largest sigma among the views. Its levels are mixed per view instead
 * of along one gradient: each level's mask gives every view's area the alpha that the view's own sigma, or sigma
 * gradient, sets for that level. So each view shows the two levels around its own sigma, as a progressive blur does
 * along its axis, and the chain costs the same for one view or many.
 */
internal class MultiBackdrop(source: BlurTargetGroup, val host: ViewGroup) {
  private val source = WeakReference(source)
  private val renderer = LayerBackdropRenderer(host)
  private val members = ArrayList<Member>()
  private val targets = ArrayList<BlurTarget>()
  private val area = RectF()
  private val neededArea = RectF()
  private var updatedAt = -1L
  private var dirty = true
  private var fits = true

  private class Member(view: View, var parameters: BackdropParameters) {
    val view = WeakReference(view)
  }

  /** Adds `member` with its current parameters, or updates them. */
  fun join(member: View, parameters: BackdropParameters) {
    val current = members.firstOrNull { it.view.get() === member }
    if (current != null) {
      if (current.parameters != parameters) dirty = true
      current.parameters = parameters
    } else {
      members += Member(member, parameters)
      dirty = true
    }
  }

  /** Removes a member. The last one releases the chain. */
  fun leave(member: View) {
    members.removeAll { it.view.get().let { view -> view == null || view === member } }
    dirty = true
    if (members.isNotEmpty()) return
    renderer.release()
    source.get()?.forgetMultiBackdrop(this)
  }

  /** Drops the chain and every member, for example when the source moved to another parent. */
  fun release() {
    members.clear()
    renderer.release()
  }

  /** Brings the chain up to date for every member. Returns false when it does not fit into textures. */
  fun update(source: BlurTargetGroup, maximumLayerSize: Int): Boolean {
    // Every member calls this before each frame. The chain is brought up to date once per frame, or again when a member
    // joined or changed its parameters.
    val frame = AnimationUtils.currentAnimationTimeMillis()
    if (frame == updatedAt && !dirty) return fits
    updatedAt = frame
    dirty = false
    fits = updateChain(source, maximumLayerSize)
    return fits
  }

  private fun updateChain(source: BlurTargetGroup, maximumLayerSize: Int): Boolean {
    var count = 0
    var maximum = source.sharedMaximumRadius
    while (targets.size < members.size) targets += BlurTarget()
    for (member in members) {
      val view = member.view.get() ?: continue
      // A member that this frame's decision moved off the shared chain leaves at its own update, which may come later.
      if (!source.drawsSharedChain(view)) continue
      val parameters = member.parameters
      val x = view.left + view.translationX
      val y = view.top + view.translationY
      val target = targets[count]
      target.area.set(x, y, x + view.width, y + view.height)
      // Each view keeps the strength it has on its own chain.
      val downscale = backdropDownscale(parameters.maximumRadius)
      target.startSigma = backdropSigma(parameters.start, downscale)
      target.endSigma = backdropSigma(parameters.end, downscale)
      target.axis = parameters.axis
      maximum = max(maximum, parameters.maximumRadius)
      count++
    }
    if (count == 0) return true
    // The area and the plan come from every view that shares the chain in this frame, which the source decided before
    // any of them updated, so that views joining one after another do not build the chain again each time.
    for (index in 0 until count) neededArea.union(targets[index].area)
    neededArea.union(source.sharedArea)
    anchor(neededArea)
    neededArea.setEmpty()
    val shown = targets.subList(0, count)
    // Two targets keep apart along the axis on which they are further apart, so each may reach half the way there on its
    // side facing the other, and as far as it likes on the others: their masks never meet.
    for (target in shown) target.margins.set(Float.MAX_VALUE, Float.MAX_VALUE, Float.MAX_VALUE, Float.MAX_VALUE)
    for ((index, target) in shown.withIndex()) {
      for (other in shown.subList(index + 1, count)) {
        val right = other.area.left - target.area.right
        val left = target.area.left - other.area.right
        val below = other.area.top - target.area.bottom
        val above = target.area.top - other.area.bottom
        val apart = max(max(right, left), max(below, above))
        val half = max(apart, 0f) / 2f
        when (apart) {
          right -> { target.margins.right = min(target.margins.right, half); other.margins.left = min(other.margins.left, half) }
          left -> { target.margins.left = min(target.margins.left, half); other.margins.right = min(other.margins.right, half) }
          below -> { target.margins.bottom = min(target.margins.bottom, half); other.margins.top = min(other.margins.top, half) }
          else -> { target.margins.top = min(target.margins.top, half); other.margins.bottom = min(other.margins.bottom, half) }
        }
      }
    }
    renderer.drawers = count
    // The chain is built for the largest radius rounded up to steps of 10%, so that a radius that changes a little
    // changes the masks and not the chain.
    val radius = 1.1f.pow(ceil(ln11(maximum))).coerceAtLeast(maximum)
    val parameters = BackdropParameters(BlurAxis.VERTICAL, 0f, radius, ceil(area.width()).toInt(), ceil(area.height()).toInt())
    val result = renderer.update(source, area.left, area.top, parameters.width, parameters.height, parameters, maximumLayerSize, shown)
    if (result == LayerBackdropRenderer.Result.TOO_LARGE) {
      renderer.release()
      return false
    }
    if (result == LayerBackdropRenderer.Result.CHANGED) {
      for (member in members) member.view.get()?.invalidate()
    }
    return true
  }

  private fun ln11(value: Float): Float = (kotlin.math.ln(value.toDouble()) / kotlin.math.ln(1.1)).toFloat()

  /**
   * Keeps [area] while it holds `needed` and is no more than half again as large, or two [SLACK]s larger, on either
   * axis; or else sets it to `needed` grown by [SLACK]. The chain's layers keep their size while a view moves within it,
   * as a sheet sliding in does, instead of being built again on every frame.
   */
  private fun anchor(needed: RectF) {
    if (!area.isEmpty && area.contains(needed) && area.width() <= max(1.5f * needed.width(), needed.width() + 2 * SLACK) &&
        area.height() <= max(1.5f * needed.height(), needed.height() + 2 * SLACK)) return
    area.set(needed.left - SLACK, needed.top - SLACK, needed.right + SLACK, needed.bottom + SLACK)
  }

  private companion object {
    /** How far, in pixels, the chain's area reaches past what its views need. */
    const val SLACK = 64f
  }

  /** The offset `member` draws the chain at. It changes when the member moves within an unchanged area. */
  fun offsetX(member: View): Float = area.left - member.left - member.translationX

  fun offsetY(member: View): Float = area.top - member.top - member.translationY

  /** Draws the blurred backdrop in `member`'s coordinates. */
  fun draw(canvas: Canvas, member: View, drawChild: (View) -> Unit) {
    renderer.draw(canvas, offsetX(member), offsetY(member), drawChild)
  }
}
