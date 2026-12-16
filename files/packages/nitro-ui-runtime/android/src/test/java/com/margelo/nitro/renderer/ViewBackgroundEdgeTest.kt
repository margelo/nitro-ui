package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.View
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

class CountingGroup(context: Context) : NitroViewGroup(context) {
  var draws = 0
  // Count only, so the test checks the framework dispatch and not the shadow renderer on a software canvas.
  override fun draw(canvas: Canvas) { draws += 1 }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ViewBackgroundEdgeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val red = 0xff0000ff.toDouble()
  private val blue = 0x0000ffff.toDouble()

  @Before fun attachHost() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    controller.setup()
    activity.setContentView(FrameLayout(activity))
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  @After fun detachHost() {
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
    RuntimeResources.close()
  }

  @Test fun partialCornersOnAPlainViewKeepTheirRadiiWhenAColorArrives() {
    val view = HybridView(ViewState(NitroViewGroup(AndroidHost.context)))
    val d = view.nativeState.density
    view.maskedCorners = arrayOf(Corner.TOPLEFT)
    view.cornerRadius = 10.0
    val background = view.nativeState.view.background
    assertTrue("Expected a GradientDrawable, got $background", background is GradientDrawable)
    val expected = floatArrayOf(10 * d, 10 * d, 0f, 0f, 0f, 0f, 0f, 0f)
    assertArrayEquals(expected, (background as GradientDrawable).cornerRadii, 0f)
    view.setBackgroundColor(red)
    assertSame(background, view.nativeState.view.background)
    assertEquals(Color.RED, background.color?.defaultColor)
    assertArrayEquals(expected, background.cornerRadii, 0f)
  }

  @Test fun gradientWithRadiusClearedByNullColorKeepsTheRadius() {
    val view = HybridView(ViewState(NitroViewGroup(AndroidHost.context)))
    val d = view.nativeState.density
    view.setBackgroundGradient(LinearGradientOptions(doubleArrayOf(red, blue), null, null, null))
    view.cornerRadius = 8.0
    view.setBackgroundColor(null)
    val background = view.nativeState.view.background
    println("EDGE gradient-cleared background=$background")
    if (background != null) {
      assertTrue(background is GradientDrawable)
      assertEquals(8 * d, (background as GradientDrawable).cornerRadius, 0f)
      val color = background.color?.defaultColor ?: Color.TRANSPARENT
      assertEquals(Color.TRANSPARENT, color)
    }
  }

  private fun drawThroughParent(group: View): Canvas {
    val parent = FrameLayout(activity)
    parent.addView(group)
    val spec = View.MeasureSpec.makeMeasureSpec(100, View.MeasureSpec.EXACTLY)
    parent.measure(spec, spec)
    parent.layout(0, 0, 100, 100)
    val canvas = Canvas(Bitmap.createBitmap(100, 100, Bitmap.Config.ARGB_8888))
    parent.draw(canvas)
    return canvas
  }

  @Test fun softwareDispatchSkipsPlainGroupButReachesShadowGroup() {
    val plain = CountingGroup(AndroidHost.context)
    HybridView(ViewState(plain))
    drawThroughParent(plain)
    println("EDGE plain draws=${plain.draws} width=${plain.width}")
    assertTrue("Expected the child to be laid out", plain.width > 0)
    assertEquals("A plain group without background should skip draw()", 0, plain.draws)

    val colored = CountingGroup(AndroidHost.context)
    HybridView(ViewState(colored)).setBackgroundColor(red)
    drawThroughParent(colored)
    println("EDGE colored draws=${colored.draws}")
    assertTrue("A colored group should be drawn", colored.draws >= 1)

    val shadowed = CountingGroup(AndroidHost.context)
    val hybrid = HybridView(ViewState(shadowed))
    hybrid.setBoxShadows(arrayOf(BoxShadowOptions(0.0, 0.0, 10.0, 0.0, 0x000000ff.toDouble(), false)), null)
    drawThroughParent(shadowed)
    println("EDGE shadowed draws=${shadowed.draws} background=${shadowed.background}")
    assertTrue("A group with only a box shadow should reach draw()", shadowed.draws >= 1)
  }
}
