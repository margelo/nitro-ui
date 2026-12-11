package com.margelo.nitro.renderer

import android.graphics.Canvas
import android.graphics.RectF
import android.view.View
import android.view.ViewGroup
import java.lang.ref.WeakReference
import kotlin.math.ceil

/**
 * One capture and filter chain for every uniform blur view over the same source with the same radius. The
 * chain covers the union of their areas plus the blur's reach and lives in the overlay of the parent they share
 * with the source. Each blur view draws the chain's last layer by reference with its own offset and clip, so
 * the layers render once per frame however many views show them, and a view above another still covers it.
 *
 * The source owns its shared backdrops. A backdrop refers back to the source and to its members weakly, and the
 * members join and leave explicitly: on their first layer frame, and when they release their backdrop.
 */
internal class SharedBackdrop(source: BlurTargetGroup, private val radius: Float, val host: ViewGroup) {
  private val source = WeakReference(source)
  private val renderer = LayerBackdropRenderer(host)
  private val members = ArrayList<WeakReference<View>>()
  private val area = RectF()
  private val memberArea = RectF()

  fun join(member: View) {
    if (members.none { it.get() === member }) members += WeakReference(member)
  }

  /** Removes a member. The last one releases the chain. */
  fun leave(member: View) {
    members.removeAll { it.get().let { view -> view == null || view === member } }
    if (members.isNotEmpty()) return
    renderer.release()
    source.get()?.forgetSharedBackdrop(radius, this)
  }

  /** Drops the chain and every member, for example when the source moved to another parent. */
  fun release() {
    members.clear()
    renderer.release()
  }

  /** Brings the chain up to date for every member. Returns false when it does not fit into textures. */
  fun update(source: BlurTargetGroup, parameters: BackdropParameters, maximumLayerSize: Int): Boolean {
    area.setEmpty()
    var count = 0
    for (reference in members) {
      val member = reference.get() ?: continue
      val x = member.left + member.translationX
      val y = member.top + member.translationY
      memberArea.set(x, y, x + member.width, y + member.height)
      area.union(memberArea)
      count++
    }
    renderer.drawers = count
    val width = ceil(area.width()).toInt()
    val height = ceil(area.height()).toInt()
    val result = renderer.update(source, area.left, area.top, width, height, parameters, maximumLayerSize)
    if (result == LayerBackdropRenderer.Result.TOO_LARGE) {
      // A chain built while the area was smaller would otherwise stay in the overlay.
      renderer.release()
      return false
    }
    if (result == LayerBackdropRenderer.Result.CHANGED) {
      for (reference in members) reference.get()?.invalidate()
    }
    return true
  }

  /** The offset `member` draws the chain at. It changes when the member moves within an unchanged area. */
  fun offsetX(member: View): Float = area.left - member.left - member.translationX

  fun offsetY(member: View): Float = area.top - member.top - member.translationY

  /** Draws the blurred backdrop in `member`'s coordinates. */
  fun draw(canvas: Canvas, member: View, drawChild: (View) -> Unit) {
    renderer.draw(canvas, offsetX(member), offsetY(member), drawChild)
  }
}
