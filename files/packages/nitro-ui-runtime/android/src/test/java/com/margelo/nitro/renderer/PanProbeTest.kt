package com.margelo.nitro.renderer

import android.graphics.PointF
import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import kotlin.math.abs
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class PanProbeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private val states = mutableListOf<GestureRecognizerState>()
  private val translations = mutableListOf<Point>()
  private val fingers = sortedMapOf<Int, PointF>()
  private val down = SystemClock.uptimeMillis()
  private var time = down
  private var follow = false
  private lateinit var view: HybridView
  private lateinit var pan: HybridPanGestureRecognizer

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    view = HybridView(ViewState(NitroViewGroup(activity)))
    root.addView(view.nativeState.view)
    view.setFrame(Frame(0.0, 0.0, 400.0, 400.0))
    pan = HybridPanGestureRecognizer.constructor()
    pan.onPan = Callback.native { recognizer: HybridPanGestureRecognizerSpec, target: HybridViewSpec ->
      states += recognizer.state
      val t = recognizer.translation(target)
      translations += t
      if (follow) {
        view.nativeState.view.translationX = (t.x * density).toFloat()
        view.nativeState.view.translationY = (t.y * density).toFloat()
      }
    }
    view.setGestureRecognizers(arrayOf(pan))
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private val density get() = view.nativeState.density.toFloat()

  private fun send(action: Int, finger: Int = 0) {
    val ids = fingers.keys.toList()
    val properties = Array(ids.size) { index ->
      MotionEvent.PointerProperties().apply {
        id = ids[index]
        toolType = MotionEvent.TOOL_TYPE_FINGER
      }
    }
    val coordinates = Array(ids.size) { index ->
      MotionEvent.PointerCoords().apply {
        x = fingers.getValue(ids[index]).x * density
        y = fingers.getValue(ids[index]).y * density
        pressure = 1f
        size = 1f
      }
    }
    val pointerAction =
      if (action == MotionEvent.ACTION_POINTER_DOWN || action == MotionEvent.ACTION_POINTER_UP)
        action or (ids.indexOf(finger) shl MotionEvent.ACTION_POINTER_INDEX_SHIFT)
      else action
    time += 16
    val event = MotionEvent.obtain(down, time, pointerAction, ids.size, properties, coordinates, 0, 0, 1f, 1f, 0, 0, 0, 0)
    root.dispatchTouchEvent(event)
    event.recycle()
    shadowOf(Looper.getMainLooper()).idle()
  }

  private fun land(finger: Int, x: Float, y: Float) {
    fingers[finger] = PointF(x, y)
    send(if (fingers.size == 1) MotionEvent.ACTION_DOWN else MotionEvent.ACTION_POINTER_DOWN, finger)
  }

  private fun lift(finger: Int) {
    send(if (fingers.size == 1) MotionEvent.ACTION_UP else MotionEvent.ACTION_POINTER_UP, finger)
    fingers.remove(finger)
  }

  private fun moveBy(x: Int, y: Int) {
    val steps = maxOf(abs(x), abs(y))
    repeat(steps) {
      for (p in fingers.values) p.offset(x.toFloat() / steps, y.toFloat() / steps)
      send(MotionEvent.ACTION_MOVE)
    }
  }

  private fun report(name: String) {
    val maxJump = translations.zipWithNext().maxOfOrNull { (a, b) -> maxOf(abs(b.x - a.x), abs(b.y - a.y)) } ?: -1.0
    println("PROBE $name last=${translations.lastOrNull()} states=${states.firstOrNull()}..${states.lastOrNull()} count=${states.size} maxJump=$maxJump viewTx=${view.nativeState.view.translationX / density}")
  }

  @Test fun aControlOneFingerNoFollow() {
    land(0, 100f, 100f)
    moveBy(60, 30)
    lift(0)
    report("A_control")
    assertEquals(60.0, translations.last().x, 1.0)
    assertEquals(30.0, translations.last().y, 1.0)
  }

  @Test fun bOneFingerViewFollowsTranslation() {
    follow = true
    land(0, 100f, 100f)
    moveBy(60, 30)
    lift(0)
    report("B_follow")
    assertEquals(60.0, translations.last().x, 1.0)
    assertEquals(30.0, translations.last().y, 1.0)
  }

  @Test fun cTwoFingersViewFollowsAndFirstLifts() {
    follow = true
    land(0, 100f, 100f)
    land(1, 300f, 200f)
    moveBy(40, 0)
    lift(0)
    moveBy(20, 0)
    lift(1)
    report("C_follow_lift")
    assertEquals(60.0, translations.last().x, 1.5)
    val maxJump = translations.zipWithNext().maxOf { (a, b) -> maxOf(abs(b.x - a.x), abs(b.y - a.y)) }
    assertTrue("jump $maxJump", maxJump < 2.0)
  }
}
