package com.margelo.nitro.renderer

import android.content.Context
import android.content.MutableContextWrapper
import android.content.res.Resources
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.margelo.nitro.navigation.HybridNavigationScreen
import com.margelo.nitro.navigation.HybridNavigationTabs
import com.margelo.nitro.navigation.ShadowLayoutNode
import com.margelo.nitro.storage.StorageModule
import com.margelo.nitroui.runtime.NitroActivity
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implements
import org.robolectric.annotation.LooperMode

private class Done : StartupViews.Kind<String>("done") {
  private val signal = CountDownLatch(1)
  override fun make(context: Context, need: Int, ready: (String) -> Unit) {
    signal.countDown()
  }
  fun waitForWorker() {
    val finished = signal.await(15, TimeUnit.SECONDS)
    assertTrue("worker didn't finish", finished)
  }
}

class DelayedActivity : FragmentActivity() {
  val entered = CountDownLatch(1)
  val release = CountDownLatch(1)
  lateinit var worker: Thread
  override fun getResources(): Resources {
    val result = super.getResources()
    val current = Thread.currentThread()
    if (current.name == "NitroUIStartupViews") {
      worker = current
      entered.countDown()
      release.await(15, TimeUnit.SECONDS)
    }
    return result
  }
}

// MMKV needs a native library. It is unrelated to the host lifecycle under test.
@Implements(StorageModule::class, isInAndroidSdk = false, callThroughByDefault = false)
class ShadowStorage

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class StartupReviewTest {
  private val app: Context = RuntimeEnvironment.getApplication()
  private val prefs = app.getSharedPreferences("com.margelo.nitroui.startup", Context.MODE_PRIVATE)
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()

  @Before fun init() {
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    val editor = prefs.edit()
    editor.clear()
    editor.putInt("done", 1)
    editor.commit()
  }

  @After fun cleanup() {
    StartupViews.cancel()
    AndroidHost.detach(activity, false)
  }

  @Test
  @Config(shadows = [ShadowStorage::class])
  fun destroyedBeforeLayout() {
    val host = Robolectric.buildActivity(NitroActivity::class.java)
    val nitro = host.get()
    nitro.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    host.create()
    val content = nitro.findViewById<ViewGroup>(android.R.id.content)
    assertFalse(content.isLaidOut)
    host.destroy()
    assertTrue(nitro.isDestroyed)
    val global = runCatching { AndroidHost.context }
    val wrapper = global.getOrNull() as? MutableContextWrapper
    assertNotSame("Global wrapper retains a destroyed Activity", nitro, wrapper?.baseContext)
  }

  @Test fun cancelledWorkerCannotSupplyNextStartup() {
    controller.setup()
    val previous = Robolectric.buildActivity(DelayedActivity::class.java)
    val old = previous.get()
    old.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    previous.setup()
    val oldRoot = FrameLayout(old)
    old.setContentView(oldRoot)
    val oldContext = AndroidHost.viewContext(old)
    AndroidHost.attach(old) {}
    val entered = old.entered
    val release = old.release
    val editor = prefs.edit()
    editor.putInt("labels", 1)
    editor.commit()
    val second = Done()
    val label = HybridLabel.startupViews
    val newRoot = FrameLayout(activity)
    activity.setContentView(newRoot)
    val firstKinds = listOf(label)
    StartupViews.start(oldContext, firstKinds)
    try {
      val started = entered.await(15, TimeUnit.SECONDS)
      assertTrue("label constructor never started", started)
      StartupViews.cancel()
      previous.pause()
      previous.stop()
      previous.destroy()
      AndroidHost.detach(old, false)
      val nextContext = AndroidHost.viewContext(activity)
      AndroidHost.attach(activity) {}
      val secondKinds = listOf(label, second)
      StartupViews.start(nextContext, secondKinds)
      second.waitForWorker()
      val current = HybridLabel.constructor(null)
      assertSame(nextContext, current.nativeState.view.context)
    } finally {
      release.countDown()
    }
    old.worker.join(15_000)
    assertFalse("first worker is still running", old.worker.isAlive)
    val secondLabel = HybridLabel.constructor(null)
    val actual = secondLabel.nativeState.view.context
    val expected = AndroidHost.context
    if (actual === oldContext) println("The second label came from the destroyed Activity's startup worker.")
    assertSame("label from cancelled startup", expected, actual)
  }

  @Test fun tabBarItemsSurviveSequentialAppend() {
    val result = mountTabs(4)
    assertEquals("prepared views retained after mounting 4 tabs", 4, result.retained)
  }

  @Test fun tabBarWithoutPrewarming() {
    val result = mountTabs(0)
    assertEquals("distinct item views added without prewarming", 10, result.distinctViews)
  }

  private data class TabCounts(val retained: Int, val distinctViews: Int)

  private fun mountTabs(initial: Int): TabCounts {
    controller.setup()
    val root = FrameLayout(activity)
    activity.setContentView(root)
    AndroidHost.attach(activity) {}
    val end = Done()
    val editor = prefs.edit()
    editor.putInt("tabBarItems", initial)
    editor.commit()
    val kinds = listOf(HybridNavigationTabs.startupViews, end)
    StartupViews.start(AndroidHost.context, kinds)
    end.waitForWorker()
    val tabs = HybridNavigationTabs.constructor()
    val layout = tabs.nativeState.view as ViewGroup
    val bar = layout.getChildAt(1) as BottomNavigationView
    val menu = bar.menu
    val size = menu.size()
    assertEquals("prewarmed count", initial, size)
    val children = bar.getChildAt(0) as ViewGroup
    val mainThreadViews = mutableSetOf<View>()
    val before = (0 until initial).map { children.getChildAt(it) }
    var removed = 0
    var added = 0
    children.setOnHierarchyChangeListener(object : ViewGroup.OnHierarchyChangeListener {
      override fun onChildViewRemoved(parent: View, child: View) { removed++ }
      override fun onChildViewAdded(parent: View, child: View) {
        added++
        mainThreadViews.add(child)
      }
    })
    for (index in 0..3) {
      val screen = HybridNavigationScreen.constructor()
      screen.title = "Screen $index"
      tabs.appendChild(screen)
      val current = menu.size()
      println("Appended $index, menu size $current, cumulatively removed $removed, added $added")
    }
    val retained = (0..3).count { children.getChildAt(it) in before }
    println("retained item views=$retained")
    println("initial=$initial, added=$added, removed=$removed, unique=${mainThreadViews.size}")
    return TabCounts(retained, mainThreadViews.size)
  }
}
