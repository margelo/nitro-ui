package com.margelo.nitroui.runtime

import android.os.Looper
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import com.margelo.nitro.renderer.HybridApplication
import com.margelo.nitro.renderer.HybridViewController
import com.margelo.nitro.renderer.HybridWindow
import com.margelo.nitro.renderer.HybridWindowSceneSpec
import com.margelo.nitro.renderer.HybridWindowSpec
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowJSRuntime::class, ShadowMMKV::class, ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class ReviewEarlyFinishTest {
  private val windows = mutableListOf<HybridWindow>()
  private var bundleRuns = 0
  private val controllers = mutableListOf<ActivityController<TestActivity>>()

  @Before fun writeBundle() {
    NitroApplication.loadsFromDevServer = false
    ShadowJSRuntime.bundle = {
      bundleRuns++
      HybridApplication.registerRoot(
        Callback.native { scene: HybridWindowSceneSpec ->
          val window = HybridWindow.constructor(scene, HybridViewController())
          windows.add(window)
          window as HybridWindowSpec
        }
      )
    }
  }

  @After fun endSession() {
    for (c in controllers) {
      val a = c.get()
      if (a.isDestroyed == false) {
        runCatching { c.pause().stop().destroy() }
      }
    }
    NitroApplication.stop()
    idle()
    NitroApplication.loadsFromDevServer = true
    HybridApplication.clearRoot()
    RuntimeResources.close()
    ShadowJSRuntime.created.clear()
    ShadowJSRuntime.contexts.clear()
    ShadowJSRuntime.evaluated.clear()
    ShadowJSRuntime.active.clear()
    ShadowJSRuntime.closed.clear()
    ShadowJSRuntime.collections.clear()
  }

  private fun idle() {
    shadowOf(Looper.getMainLooper()).idle()
  }

  @Test fun anActivityThatFinishesBeforeItsFirstLayoutLeavesTheServiceRuntimeUsable() {
    Robolectric.buildService(StartingService::class.java).create()
    assertEquals(1, ShadowJSRuntime.created.size)
    val early = Robolectric.buildActivity(TestActivity::class.java)
    controllers.add(early)
    early.create()
    early.get().finish()
    early.destroy()
    idle()
    println("REVIEW after early finish: isRunning=${NitroApplication.isRunning} closed=${ShadowJSRuntime.closed.size}")
    assertTrue(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    val next = Robolectric.buildActivity(TestActivity::class.java)
    controllers.add(next)
    val result = runCatching {
      next.setup()
      idle()
    }
    println("REVIEW next activity error: ${result.exceptionOrNull()}")
    result.getOrThrow()
    println("REVIEW next activity runtimes=${ShadowJSRuntime.created.size} windows=${windows.size} bundleRuns=$bundleRuns")
    assertSame(ShadowJSRuntime.created.single(), next.get().session.runtime)
    assertSame(windows.single(), next.get().session.window)
    assertEquals(1, bundleRuns)
  }
}
