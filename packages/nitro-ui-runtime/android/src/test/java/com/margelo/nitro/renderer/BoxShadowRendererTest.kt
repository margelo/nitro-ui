package com.margelo.nitro.renderer

import android.graphics.RenderNode
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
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
class BoxShadowRendererTest {
  private val activity = Robolectric.buildActivity(FragmentActivity::class.java).setup().get()
  private val root = FrameLayout(activity)
  private val black = 0x000000ff.toDouble()
  private val radii = FloatArray(8)

  @Suppress("UNCHECKED_CAST")
  private fun nodes(renderer: BoxShadowRenderer, name: String): List<RenderNode> {
    val field = BoxShadowRenderer::class.java.getDeclaredField(name)
    field.isAccessible = true
    return field.get(renderer) as List<RenderNode>
  }

  // Android discards the display lists of render nodes, for example while the app is in the background.
  // The shadow geometry is unchanged when the app returns, and the nodes must be recorded again.
  private fun assertRecordsAgainAfterDiscard(useRenderEffectForOutsets: Boolean) {
    val shadows = arrayOf(
      BoxShadowOptions(0.0, 4.0, 8.0, 0.0, black, false),
      BoxShadowOptions(0.0, 2.0, 4.0, 0.0, black, true),
    )
    val renderer = BoxShadowRenderer(shadows, useRenderEffectForOutsets)
    renderer.update(100, 100, root, 0, radii, 2f)
    val recorded = nodes(renderer, "outsets") + nodes(renderer, "insets")
    assertTrue(recorded.isNotEmpty())
    assertTrue(recorded.all { it.hasDisplayList() })

    for (node in recorded) node.discardDisplayList()
    renderer.update(100, 100, root, 0, radii, 2f)

    val drawn = nodes(renderer, "outsets") + nodes(renderer, "insets")
    assertTrue("Expected every shadow to have a display list to draw", drawn.all { it.hasDisplayList() })
  }

  @Test fun recordsShadowsAgainAfterTheirDisplayListsAreDiscarded() {
    assertRecordsAgainAfterDiscard(useRenderEffectForOutsets = false)
  }

  @Test fun recordsRenderEffectShadowsAgainAfterTheirDisplayListsAreDiscarded() {
    assertRecordsAgainAfterDiscard(useRenderEffectForOutsets = true)
  }
}
