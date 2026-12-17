package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.view.View
import android.widget.EditText
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ViewBackgroundTest {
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

  private fun mountView() = HybridView(ViewState(NitroViewGroup(AndroidHost.context)))

  private fun solidBackground(view: HybridView): GradientDrawable {
    val background = view.nativeState.view.background
    assertTrue("Expected a solid background, but the view has $background", background is GradientDrawable)
    return background as GradientDrawable
  }

  @Test fun aViewWithoutColorBorderOrCornersHasNoBackground() {
    val view = mountView()
    view.setBackgroundColor(null)
    view.borderWidth = 0.0
    view.setBorderColor(red)
    view.cornerRadius = 0.0
    view.maskedCorners = arrayOf(Corner.TOPLEFT)
    assertNull(view.nativeState.view.background)
  }

  @Test fun aColorSetAfterMountingIsDrawnAndCleared() {
    val view = mountView()
    view.setBackgroundColor(red)
    val background = solidBackground(view)
    assertEquals(Color.RED, background.color?.defaultColor)
    view.setBackgroundColor(null)
    assertSame(background, view.nativeState.view.background)
    assertEquals(Color.TRANSPARENT, background.color?.defaultColor)
    view.setBackgroundColor(blue)
    assertEquals(Color.BLUE, background.color?.defaultColor)
  }

  @Test fun aBorderSetAfterMountingIsDrawn() {
    val view = mountView()
    view.setBorderColor(red)
    assertNull(view.nativeState.view.background)
    view.borderWidth = 2.0
    solidBackground(view)
    assertEquals(2, view.nativeState.borderPixels)
  }

  @Test fun aBorderSetBackToZeroKeepsTheBackground() {
    val view = mountView()
    view.setBorderColor(red)
    view.borderWidth = 2.0
    val background = solidBackground(view)
    view.borderWidth = 0.0
    assertSame(background, view.nativeState.view.background)
    assertEquals(0, view.nativeState.borderPixels)
  }

  @Test fun aBorderSetUnderAGradientIsDrawnOnceTheGradientIsCleared() {
    val view = mountView()
    val gradient = LinearGradientOptions(doubleArrayOf(red, blue), null, null, null)
    view.setBackgroundGradient(gradient)
    view.borderWidth = 2.0
    view.setBorderColor(red)
    view.setBackgroundColor(null)
    solidBackground(view)
    val pixels = (2 * view.nativeState.density).roundToInt()
    assertEquals(pixels, view.nativeState.borderPixels)
  }

  @Test fun anAnimatedRadiusRoundsAViewThatMountedPlain() {
    val view = mountView()
    view.nativeState.applyAnimatedRadius(0.0)
    assertNull(view.nativeState.view.background)
    view.nativeState.applyAnimatedRadius(6.0)
    val background = solidBackground(view)
    assertEquals(6 * view.nativeState.density, background.cornerRadius, 0f)
  }

  @Test fun aRadiusSetBeforeTheColorRoundsTheBackground() {
    val view = mountView()
    view.cornerRadius = 12.0
    val background = solidBackground(view)
    assertEquals(12f, background.cornerRadius, 0f)
    view.setBackgroundColor(blue)
    assertSame(background, view.nativeState.view.background)
    assertEquals(12f, background.cornerRadius, 0f)
    view.cornerRadius = 0.0
    assertEquals(0f, background.cornerRadius, 0f)
  }

  @Test fun aColorReplacesAGradientOnAViewThatMountedPlain() {
    val view = mountView()
    val gradient = LinearGradientOptions(doubleArrayOf(red, blue), null, null, null)
    view.setBackgroundGradient(gradient)
    assertTrue(view.nativeState.view.background is LayerDrawable)
    view.setBackgroundColor(blue)
    val background = solidBackground(view)
    assertEquals(Color.BLUE, background.color?.defaultColor)
  }

  @Test fun clearingAGradientLeavesAPlainViewWithoutBackground() {
    val view = mountView()
    val gradient = LinearGradientOptions(doubleArrayOf(red, blue), null, null, null)
    view.setBackgroundGradient(gradient)
    view.setBackgroundColor(null)
    assertNull(view.nativeState.view.background)
  }

  @Test fun aRadiusSetUnderAGradientRoundsTheColorThatReplacesIt() {
    val view = mountView()
    val gradient = LinearGradientOptions(doubleArrayOf(red, blue), null, null, null)
    view.setBackgroundGradient(gradient)
    view.cornerRadius = 8.0
    assertTrue(view.nativeState.view.background is LayerDrawable)
    view.setBackgroundColor(red)
    val background = solidBackground(view)
    assertEquals(8f, background.cornerRadius, 0f)
  }

  // Android skips draw() for a view group that has no background unless the view asks to be drawn.
  @Test fun aViewWithOnlyABoxShadowIsDrawn() {
    val view = mountView()
    val group = view.nativeState.view as NitroViewGroup
    assertTrue(group.willNotDraw())
    val shadow = BoxShadowOptions(0.0, 0.0, 10.0, 0.0, 0x000000ff.toDouble(), false)
    view.setBoxShadows(arrayOf(shadow), null)
    assertNull(group.background)
    assertFalse("Expected draw() to run for the shadow outsets", group.willNotDraw())
  }

  @Test fun aMaskedViewWithoutBackgroundIsDrawn() {
    val masked = HybridMaskedView.constructor()
    val group = masked.nativeState.view as MaskedViewGroup
    assertNull(group.background)
    assertFalse("Expected draw() to run for the mask", group.willNotDraw())
  }

  @Test fun aStockViewLosesItsThemedBackground() {
    val editor = EditText(activity)
    assertNotNull(editor.background)
    val view: View = HybridView(ViewState(editor)).nativeState.view
    assertNull(view.background)
  }
}
