package com.margelo.nitroui.runtime

import android.app.Service
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.res.AssetManager
import android.os.Bundle
import android.os.IBinder
import android.os.Looper
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridApplication
import com.margelo.nitro.renderer.HybridViewController
import com.margelo.nitro.renderer.HybridWindow
import com.margelo.nitro.renderer.HybridWindowSceneSpec
import com.margelo.nitro.renderer.HybridWindowSpec
import kotlin.concurrent.thread
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.annotation.LooperMode
import org.robolectric.annotation.RealObject

/** Stands in for Hermes, which the JVM cannot load. Its bundle is the block a test supplies. */
@Implements(JSRuntime::class, isInAndroidSdk = false, callThroughByDefault = false)
class ShadowJSRuntime {
  @RealObject private lateinit var real: JSRuntime

  @Implementation
  fun __constructor__(context: Context) {
    RuntimeResources.setActive(true)
    created.add(real)
    contexts.add(context)
    active.add(real)
  }

  @Implementation
  fun evaluateAsset(assets: AssetManager, name: String): String {
    evaluated.add(name)
    bundle()
    return ""
  }

  // The name Kotlin gives the internal function.
  @Implementation
  @JvmName("setActive\$runtime_debug")
  fun setActive(isActive: Boolean) {
    RuntimeResources.setActive(isActive)
    if (isActive) active.add(real) else active.remove(real)
  }

  @Implementation
  @JvmName("handleMemoryPressure\$runtime_debug")
  fun handleMemoryPressure() {
    collections.add(real)
  }

  @Implementation
  fun close() {
    RuntimeResources.close()
    active.remove(real)
    closed.add(real)
  }

  companion object {
    val created = mutableListOf<JSRuntime>()
    val contexts = mutableListOf<Context>()
    val evaluated = mutableListOf<String>()
    val active = mutableSetOf<JSRuntime>()
    val closed = mutableListOf<JSRuntime>()
    val collections = mutableListOf<JSRuntime>()
    var bundle: () -> Unit = {}

    // The real initializer loads the native library.
    @JvmStatic
    @Implementation
    fun __staticInitializer__() {}
  }
}

/** The example app's storage initializer loads MMKV's native library. */
@Implements(className = "com.tencent.mmkv.MMKV", isInAndroidSdk = false, callThroughByDefault = false)
class ShadowMMKV

class StartingService : Service() {
  override fun onCreate() {
    super.onCreate()
    NitroApplication.start(this)
  }

  override fun onBind(intent: Intent?): IBinder? = null
}

open class TestActivity : NitroActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    super.onCreate(savedInstanceState)
  }
}

class OtherBundleActivity : TestActivity() {
  override val bundleAsset = "other.js"
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowJSRuntime::class, ShadowMMKV::class, ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class NitroApplicationTest {
  private val windows = mutableListOf<HybridWindow>()
  private val closedWindows = mutableListOf<HybridWindow>()
  private var bundleRuns = 0
  private var activity: ActivityController<out TestActivity>? = null

  @Before fun writeBundle() {
    // The tests run the bundled start that Release builds use.
    NitroApplication.loadsFromDevServer = false
    // What registerApp does when the bundle runs.
    ShadowJSRuntime.bundle = {
      bundleRuns++
      HybridApplication.registerRoot(
        Callback.native { scene: HybridWindowSceneSpec ->
          val window = HybridWindow.constructor(scene, HybridViewController())
          windows.add(window)
          window.addOnClosedListener(
            Callback.native {
              closedWindows.add(window)
              Unit
            }
          )
          window as HybridWindowSpec
        }
      )
    }
  }

  @After fun endSession() {
    val shown = activity
    if (shown != null) {
      val destroyed = shown.get().isDestroyed
      if (destroyed == false) shown.pause().stop().destroy()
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
    val looper = shadowOf(Looper.getMainLooper())
    looper.idle()
  }

  private fun startService() {
    val service = Robolectric.buildService(StartingService::class.java)
    service.create()
  }

  private fun <T : TestActivity> show(type: Class<T>): T {
    val controller = Robolectric.buildActivity(type)
    activity = controller
    controller.setup()
    idle()
    return controller.get()
  }

  private fun showActivity() = show(TestActivity::class.java)

  private fun finishActivity() {
    val shown = checkNotNull(activity)
    shown.pause().stop().destroy()
    idle()
  }

  private fun viewContext(): Context {
    val wrapper = AndroidHost.context as ContextWrapper
    return wrapper.baseContext
  }

  @Test fun aServiceRunsTheBundleWithTheApplicationContext() {
    assertFalse(NitroApplication.isRunning)
    startService()
    assertTrue(NitroApplication.isRunning)
    assertEquals(listOf("main.js"), ShadowJSRuntime.evaluated)
    val application = ShadowJSRuntime.contexts.single().applicationContext
    assertSame(application, ShadowJSRuntime.contexts.single())
    assertSame(application, viewContext())
    assertTrue(windows.isEmpty())
  }

  @Test fun aStartInADebugBuildDoesNothing() {
    NitroApplication.loadsFromDevServer = true
    startService()
    assertFalse(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.created.isEmpty())
  }

  @Test fun aStartFromAnotherThreadRunsTheBundleOnTheMainLooper() {
    val context = org.robolectric.RuntimeEnvironment.getApplication()
    val starting = thread { NitroApplication.start(context) }
    starting.join()
    assertTrue(ShadowJSRuntime.created.isEmpty())
    idle()
    assertEquals(listOf("main.js"), ShadowJSRuntime.evaluated)
  }

  @Test fun theActivityShowsItsWindowInTheRuntimeTheServiceStarted() {
    startService()
    val shown = showActivity()
    assertEquals(1, ShadowJSRuntime.created.size)
    assertEquals(listOf("main.js"), ShadowJSRuntime.evaluated)
    assertSame(ShadowJSRuntime.created.single(), shown.session.runtime)
    assertSame(windows.single(), shown.session.window)
    assertSame(shown, viewContext())
    assertEquals(1, shown.supportFragmentManager.fragments.size)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
  }

  @Test fun aServiceThatStartsBeforeTheFirstLayoutLendsItsRuntimeToTheActivity() {
    val controller = Robolectric.buildActivity(TestActivity::class.java)
    activity = controller
    controller.create()
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    controller.start().postCreate(null).resume().visible()
    idle()
    val shown = controller.get()
    assertEquals(1, ShadowJSRuntime.created.size)
    assertSame(ShadowJSRuntime.created.single(), shown.session.runtime)
    assertSame(windows.single(), shown.session.window)
  }

  @Test fun anotherStartDoesNothingWhileJavaScriptRuns() {
    startService()
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    showActivity()
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    assertEquals(1, bundleRuns)
  }

  @Test fun aStartFromTheRunningBundleDoesNothing() {
    val registerRoot = ShadowJSRuntime.bundle
    ShadowJSRuntime.bundle = {
      NitroApplication.start(ShadowJSRuntime.contexts.last())
      registerRoot()
    }
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    assertEquals(listOf("main.js"), ShadowJSRuntime.evaluated)
  }

  @Test fun theRuntimeSurvivesRecreatingTheActivityThatBorrowedIt() {
    startService()
    val first = showActivity()
    val controller = checkNotNull(activity)
    controller.recreate()
    idle()
    val second = controller.get()
    assertNotSame(first, second)
    assertEquals(1, ShadowJSRuntime.created.size)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    assertSame(ShadowJSRuntime.created.single(), second.session.runtime)
    assertSame(windows.single(), second.session.window)
    assertTrue(closedWindows.isEmpty())
  }

  @Test fun theRuntimeAndItsBundleStateOutliveTheActivity() {
    startService()
    showActivity()
    finishActivity()
    assertTrue(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    assertEquals(ShadowJSRuntime.created.toSet(), ShadowJSRuntime.active)
    assertEquals(1, bundleRuns)
    assertEquals(windows, closedWindows)
    val application = ShadowJSRuntime.contexts.single()
    assertSame(application, viewContext())
    // One collection after the window closed releases its native views.
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.collections)
  }

  @Test fun theNextActivityGetsANewWindowInTheSameRuntime() {
    startService()
    showActivity()
    finishActivity()
    val second = showActivity()
    assertEquals(1, ShadowJSRuntime.created.size)
    assertEquals(1, bundleRuns)
    assertEquals(2, windows.size)
    assertSame(windows.last(), second.session.window)
    assertSame(ShadowJSRuntime.created.single(), second.session.runtime)
    assertEquals(listOf(windows.first()), closedWindows)
    assertEquals(1, second.supportFragmentManager.fragments.size)
    assertSame(second, viewContext())
  }

  @Test fun stopClosesTheRuntime() {
    startService()
    NitroApplication.stop()
    assertFalse(NitroApplication.isRunning)
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
    startService()
    assertEquals(2, ShadowJSRuntime.created.size)
    assertEquals(2, bundleRuns)
  }

  @Test fun stopLeavesTheRuntimeToTheActivityThatShowsIt() {
    startService()
    showActivity()
    NitroApplication.stop()
    assertTrue(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    finishActivity()
    assertFalse(NitroApplication.isRunning)
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
  }

  @Test fun aReloadReplacesTheRuntimeTheActivityBorrowed() {
    startService()
    val shown = showActivity()
    val reload = checkNotNull(AndroidHost.reload)
    reload()
    idle()
    assertEquals(2, ShadowJSRuntime.created.size)
    assertEquals(listOf(ShadowJSRuntime.created.first()), ShadowJSRuntime.closed)
    assertSame(ShadowJSRuntime.created.last(), shown.session.runtime)
    assertSame(windows.last(), shown.session.window)
    finishActivity()
    assertTrue(NitroApplication.isRunning)
    assertEquals(1, ShadowJSRuntime.closed.size)
  }

  @Test fun anActivityThatRunsAnotherBundleStartsItsOwnRuntime() {
    startService()
    val shown = show(OtherBundleActivity::class.java)
    assertEquals(listOf("main.js", "other.js"), ShadowJSRuntime.evaluated)
    assertEquals(listOf(ShadowJSRuntime.created.first()), ShadowJSRuntime.closed)
    assertSame(ShadowJSRuntime.created.last(), shown.session.runtime)
    finishActivity()
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
    assertFalse(NitroApplication.isRunning)
  }

  @Test fun aStartWhileAnActivityRunsTheBundleMakesTheRuntimeOutliveIt() {
    showActivity()
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    finishActivity()
    assertTrue(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    assertEquals(ShadowJSRuntime.created.toSet(), ShadowJSRuntime.active)
    assertEquals(windows, closedWindows)
    assertSame(ShadowJSRuntime.contexts.single().applicationContext, viewContext())
    val second = showActivity()
    assertEquals(1, bundleRuns)
    assertEquals(2, windows.size)
    assertSame(ShadowJSRuntime.created.single(), second.session.runtime)
    assertSame(windows.last(), second.session.window)
  }

  @Test fun stopThenStartWhileTheActivityShowsKeepsTheRuntimeAfterIt() {
    startService()
    showActivity()
    NitroApplication.stop()
    startService()
    assertEquals(1, ShadowJSRuntime.created.size)
    finishActivity()
    assertTrue(NitroApplication.isRunning)
    assertTrue(ShadowJSRuntime.closed.isEmpty())
    assertEquals(1, bundleRuns)
  }

  @Test fun aStartForAnotherBundleLeavesTheRuntimeToItsActivity() {
    show(OtherBundleActivity::class.java)
    startService()
    assertEquals(listOf("other.js"), ShadowJSRuntime.evaluated)
    finishActivity()
    assertFalse(NitroApplication.isRunning)
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
  }

  @Test fun aStartAfterAnActivityEndedItsOwnRuntimeRunsTheBundleAgain() {
    showActivity()
    finishActivity()
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
    startService()
    assertEquals(2, ShadowJSRuntime.created.size)
    assertSame(ShadowJSRuntime.contexts.last().applicationContext, viewContext())
  }

  @Test fun aBundleThatThrowsClosesItsRuntime() {
    ShadowJSRuntime.bundle = { error("The bundle threw.") }
    assertThrows(IllegalStateException::class.java) { startService() }
    assertEquals(ShadowJSRuntime.created, ShadowJSRuntime.closed)
    assertFalse(NitroApplication.isRunning)
  }
}
