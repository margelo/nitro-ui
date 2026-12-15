package com.margelo.nitro.renderer

import android.graphics.RenderNode
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class BoxShadowRendererReviewTest {
  private val activity = Robolectric.buildActivity(FragmentActivity::class.java).setup().get()
  private val root = FrameLayout(activity)
  private val black = 0x000000ff.toDouble()
  private val radii = FloatArray(8)

  @Suppress("UNCHECKED_CAST")
  private fun nodes(renderer: BoxShadowRenderer, name: String): List<RenderNode> {
    val field = BoxShadowRenderer::class.java.getDeclaredField(name)
    field.isAccessible = true
    return ArrayList(field.get(renderer) as List<RenderNode>)
  }

  private fun all(renderer: BoxShadowRenderer) = nodes(renderer, "outsets") + nodes(renderer, "insets")

  private fun assertNoRerecordWhenIntact(useRenderEffectForOutsets: Boolean) {
    val shadows = arrayOf(
      BoxShadowOptions(0.0, 4.0, 8.0, 0.0, black, false),
      BoxShadowOptions(0.0, 2.0, 4.0, 0.0, black, true),
    )
    val renderer = BoxShadowRenderer(shadows, useRenderEffectForOutsets)
    renderer.update(100, 100, root, 0, radii, 2f)
    val first = all(renderer)
    assertEquals(2, first.size)
    for (frame in 0 until 5) renderer.update(100, 100, root, 0, radii, 2f)
    val later = all(renderer)
    assertEquals(first.size, later.size)
    for (i in first.indices) assertSame("Expected node $i to be reused across unchanged frames", first[i], later[i])
  }

  @Test fun intactNodesAreReusedAcrossFrames() = assertNoRerecordWhenIntact(false)

  @Test fun intactRenderEffectNodesAreReusedAcrossFrames() = assertNoRerecordWhenIntact(true)

  @Test fun discardingOneNodeRecordsAgainThenSettles() {
    val shadows = arrayOf(
      BoxShadowOptions(0.0, 4.0, 8.0, 0.0, black, false),
      BoxShadowOptions(0.0, 2.0, 4.0, 0.0, black, true),
    )
    val renderer = BoxShadowRenderer(shadows, false)
    renderer.update(100, 100, root, 0, radii, 2f)
    nodes(renderer, "insets").first().discardDisplayList()
    renderer.update(100, 100, root, 0, radii, 2f)
    val after = all(renderer)
    assertTrue("Expected all nodes to have display lists after one discard", after.all { it.hasDisplayList() })
    renderer.update(100, 100, root, 0, radii, 2f)
    val settled = all(renderer)
    for (i in after.indices) assertSame("Expected no further recording once restored", after[i], settled[i])
  }
}
