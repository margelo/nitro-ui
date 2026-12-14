package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.view.TextureView
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import kotlin.math.roundToInt
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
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
class ViewBackgroundEdgeTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private val red = 0xff0000ff.toDouble()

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

  @Test fun anAnimationAtItsStartLeavesAPlainViewPlain() {
    val state = mountView().nativeState
    val start = AnimationSnapshot.read(state)
    val end = start.copy(backgroundColor = red, borderColor = red, borderWidth = 2.0, radius = 6.0)
    start.apply(state, end, 0f)
    assertNull("background after fraction 0: ${state.view.background}", state.view.background)
  }

  @Test fun anAnimationMidwayDrawsColorBorderAndRadius() {
    val state = mountView().nativeState
    val start = AnimationSnapshot.read(state)
    val end = start.copy(backgroundColor = red, borderColor = red, borderWidth = 2.0, radius = 6.0)
    start.apply(state, end, 0.5f)
    val background = state.view.background
    assertTrue("Expected a GradientDrawable mid-animation, got $background", background is GradientDrawable)
    background as GradientDrawable
    val color = background.color?.defaultColor ?: 0
    assertTrue("Expected a visible mid color, got ${Integer.toHexString(color)}", Color.alpha(color) > 0)
    assertEquals((1.0 * state.density).roundToInt(), state.borderPixels)
    assertEquals((3.0 * state.density).toFloat(), background.cornerRadius, 0.001f)
    start.apply(state, end, 1f)
    assertEquals(Color.RED, background.color?.defaultColor)
    assertEquals(6f * state.density, background.cornerRadius, 0.001f)
  }

  @Test fun aRadiusOnMaskedOutCornersAddsNoBackgroundUntilACornerIsUnmasked() {
    val view = mountView()
    view.maskedCorners = emptyArray()
    view.cornerRadius = 10.0
    assertNull(view.nativeState.view.background)
    view.maskedCorners = arrayOf(Corner.TOPLEFT)
    val background = view.nativeState.view.background
    assertTrue("Expected a GradientDrawable, got $background", background is GradientDrawable)
    val radii = (background as GradientDrawable).cornerRadii
    val px = 10f * view.nativeState.density
    assertEquals(px, radii!![0], 0.001f)
    assertEquals(0f, radii[2], 0.001f)
  }

  @Test fun aTextureViewTakesStylesWithoutABackground() {
    val view = HybridView(ViewState(TextureView(activity)))
    view.setBackgroundColor(red)
    view.setBorderColor(red)
    view.borderWidth = 2.0
    view.cornerRadius = 4.0
    view.setBackgroundColor(null)
    assertNull(view.nativeState.view.background)
  }
}
