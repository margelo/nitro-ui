package com.margelo.nitro.renderer

import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.time.Duration
import org.junit.After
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
class TextInputPanProbeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val root = FrameLayout(activity)
  private lateinit var input: HybridTextInput
  private var taps = 0
  private val panStates = mutableListOf<GestureRecognizerState>()
  private val pressStates = mutableListOf<GestureRecognizerState>()

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    val screen = HybridApplication.createView()
    input = HybridTextInput.create(multiline = false)
    screen.appendChild(input)
    root.addView(ViewState.of(screen).view)
    screen.setFrame(Frame(0.0, 0.0, 300.0, 300.0))
    input.setFrame(Frame(0.0, 0.0, 300.0, 50.0))
    input.blur()
    root.isFocusableInTouchMode = true
    root.requestFocus()
    println("PROBE setup focusedBefore=${input.isFocused}")
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun send(down: Long, time: Long, action: Int, x: Float, y: Float) {
    val density = root.resources.displayMetrics.density
    val event = MotionEvent.obtain(down, time, action, x * density, y * density, 0)
    root.dispatchTouchEvent(event)
    event.recycle()
  }

  private fun drag(fromX: Float, toX: Float, y: Float) {
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, fromX, y)
    val moves = 10
    for (step in 1..moves) {
      shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(16))
      val x = fromX + (toX - fromX) * step / moves
      send(down, SystemClock.uptimeMillis(), MotionEvent.ACTION_MOVE, x, y)
    }
    send(down, SystemClock.uptimeMillis(), MotionEvent.ACTION_UP, toX, y)
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(1))
  }

  private fun press(holdFor: Long) {
    val down = SystemClock.uptimeMillis()
    send(down, down, MotionEvent.ACTION_DOWN, 100f, 25f)
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(holdFor))
    send(down, SystemClock.uptimeMillis(), MotionEvent.ACTION_UP, 100f, 25f)
    shadowOf(Looper.getMainLooper()).idleFor(Duration.ofSeconds(1))
  }

  @Test fun panDragInsideInput() {
    val pan = HybridPanGestureRecognizer()
    pan.onPan = Callback.native { r: HybridPanGestureRecognizerSpec, _: HybridViewSpec -> panStates += r.state }
    input.setGestureRecognizers(arrayOf(pan))
    drag(30f, 200f, 25f)
    println("PROBE pan-drag panStates=$panStates focusedAfter=${input.isFocused}")
  }

  @Test fun dragInsideInputWithoutGesture() {
    drag(30f, 200f, 25f)
    println("PROBE nogesture-drag focusedAfter=${input.isFocused}")
  }

  @Test fun tapControl() {
    val tap = HybridTapGestureRecognizer()
    tap.onTap = Callback.native { _: HybridTapGestureRecognizerSpec, _: HybridViewSpec -> taps++ }
    input.setGestureRecognizers(arrayOf(tap))
    press(50)
    println("PROBE tap taps=$taps focusedAfter=${input.isFocused}")
  }

  @Test fun longPressInsideInput() {
    val lp = HybridLongPressGestureRecognizer()
    lp.onLongPress = Callback.native { r: HybridLongPressGestureRecognizerSpec, _: HybridViewSpec -> pressStates += r.state }
    input.setGestureRecognizers(arrayOf(lp))
    press(1000)
    println("PROBE longpress states=$pressStates focusedAfter=${input.isFocused}")
  }
}
