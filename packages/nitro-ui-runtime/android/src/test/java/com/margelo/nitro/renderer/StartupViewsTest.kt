package com.margelo.nitro.renderer

import android.content.Context
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/** Makes as many strings as asked, standing in for views. */
private class Probe(key: String) : StartupViews.Kind<String>(key) {
  val made = CountDownLatch(1)
  @Volatile var asked = 0

  override fun make(context: Context, need: Int, ready: (String) -> Unit) {
    asked = need
    repeat(need) { ready("$key $it") }
    made.countDown()
  }
}

// A cold start makes what the previous one needed, and stores what it needs itself for the next one.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class StartupViewsTest {
  private val context: Context = RuntimeEnvironment.getApplication()
  private val preferences = context.getSharedPreferences("com.margelo.nitroui.startup", Context.MODE_PRIVATE)

  @Before fun clearPreferences() {
    preferences.edit().clear().commit()
  }

  @After fun endStartup() {
    StartupViews.cancel()
  }

  @Test fun makesWhatThePreviousStartupNeeded() {
    preferences.edit().putInt("labels", 3).commit()
    val labels = Probe("labels")
    StartupViews.start(context, listOf(labels))
    assertTrue(labels.made.await(5, TimeUnit.SECONDS))

    assertEquals(3, labels.asked)
    for (index in 0 until 3) assertNotNull(labels.take())
    assertNull(labels.take())
  }

  @Test fun makesNothingWithoutAPreviousStartup() {
    val labels = Probe("labels")
    StartupViews.start(context, listOf(labels))
    StartupViews.finish(context)

    assertFalse(labels.made.await(100, TimeUnit.MILLISECONDS))
    assertNull(labels.take())
  }

  @Test fun storesWhatThisStartupNeeded() {
    preferences.edit().putInt("labels", 9).putInt("tabBarItems", 1).commit()
    val labels = Probe("labels")
    val items = Probe("tabBarItems")
    StartupViews.start(context, listOf(labels, items))
    StartupViews.needs(labels)
    StartupViews.needs(labels, 2)
    StartupViews.needsAtLeast(items, 5)
    StartupViews.needsAtLeast(items, 2)
    StartupViews.finish(context)

    assertEquals(3, preferences.getInt("labels", 0))
    assertEquals(5, preferences.getInt("tabBarItems", 0))
  }

  @Test fun dropsUnusedViewsOnceTheFirstFrameIsDrawn() {
    preferences.edit().putInt("labels", 2).commit()
    val labels = Probe("labels")
    StartupViews.start(context, listOf(labels))
    assertTrue(labels.made.await(5, TimeUnit.SECONDS))
    assertNotNull(labels.take())
    StartupViews.finish(context)

    assertNull(labels.take())
  }

  @Test fun countsNothingOutsideAStartup() {
    val labels = Probe("labels")
    StartupViews.needs(labels)
    StartupViews.start(context, listOf(labels))
    StartupViews.finish(context)

    assertEquals(0, preferences.getInt("labels", -1))
  }

  @Test fun storesNothingWhenTheActivityGoesAwayFirst() {
    preferences.edit().putInt("labels", 4).commit()
    val labels = Probe("labels")
    StartupViews.start(context, listOf(labels))
    assertTrue(labels.made.await(5, TimeUnit.SECONDS))
    StartupViews.needs(labels)
    StartupViews.cancel()

    assertEquals(4, preferences.getInt("labels", 0))
    assertNull(labels.take())
  }
}
