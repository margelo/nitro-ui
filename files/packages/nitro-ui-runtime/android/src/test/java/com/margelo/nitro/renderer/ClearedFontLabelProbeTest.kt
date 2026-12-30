package com.margelo.nitro.renderer

import android.graphics.Typeface
import android.widget.FrameLayout
import android.widget.TextView
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import java.lang.ref.Reference
import java.nio.ByteBuffer
import java.util.WeakHashMap
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertSame
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class, ShadowGlobalErrorHandler::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ClearedFontLabelProbeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private var nextFont = 0

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(FrameLayout(activity))
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
    ShadowGlobalErrorHandler.errors.clear()
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  private fun expectedFont(): String {
    val name = "nitro_font_probe_${nextFont++}_${System.nanoTime()}"
    AssetFonts.expectFont(name)
    return name
  }

  private fun label(font: String): HybridLabel {
    val label = HybridLabel.constructor(null)
    label.text = "Hello"
    label.font = font
    label.afterUpdate()
    return label
  }

  @Suppress("UNCHECKED_CAST")
  private fun waiting(name: String): WeakHashMap<*, *> {
    val field = AssetFonts::class.java.getDeclaredField("waiting")
    field.isAccessible = true
    val map = field.get(AssetFonts) as Map<String, WeakHashMap<*, *>>
    return map.getValue(name)
  }

  private fun register(name: String) {
    AssetFonts.registerFont(name, ByteBuffer.wrap(byteArrayOf(0, 1, 0, 0)))
  }

  @Test
  fun registeringAFontWhoseOnlyWaitingLabelWasClearedDoesNotThrow() {
    val name = expectedFont()
    val shown = label(name)
    val labels = waiting(name)
    val entry = labels.entries.single()
    assertSame(shown, entry.key)
    (entry as Reference<*>).clear()
    assertEquals(1, labels.size)
    val outcome = try {
      register(name)
      "returned"
    } catch (error: Throwable) {
      "threw ${error.javaClass.name}"
    }
    System.out.println("PROBE cleared-singleton: $outcome")
    assertEquals("returned", outcome)
  }

  @Test
  fun controlALiveSingleWaitingLabelGetsTheFont() {
    val name = expectedFont()
    val shown = label(name)
    assertSame(Typeface.DEFAULT, (shown.nativeState.view as TextView).typeface)
    register(name)
    val updated = (shown.nativeState.view as TextView).typeface != Typeface.DEFAULT
    System.out.println("PROBE live-control: updated=$updated errors=${ShadowGlobalErrorHandler.errors.size}")
    assertNotEquals(Typeface.DEFAULT, (shown.nativeState.view as TextView).typeface)
  }
}
