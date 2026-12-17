package com.margelo.nitroui.runtime

import android.os.Looper
import com.margelo.nitro.core.UncaughtErrorReporter
import com.margelo.nitro.renderer.ShadowGlobalErrorHandler
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowGlobalErrorHandler::class])
@LooperMode(LooperMode.Mode.PAUSED)
class OTAFallbackEdgeTest {
  @After
  fun clear() {
    OTABootCoordinator.provider = null
    ShadowGlobalErrorHandler.errors.clear()
  }

  @Test
  fun providerReturningEqualFailedBundleGoesStraightToEmbedded() {
    val primary = OTABundleDescriptor("/ota/r2.hbc", "app:///main.hbc", isOTA = true)
    var failures = 0
    var cleanups = 0
    OTABootCoordinator.provider =
      object : OTABundleProvider {
        override fun resolveBundle(embeddedAssetName: String) = primary
        override fun handleLaunchFailure(bundle: OTABundleDescriptor, error: Throwable): OTABundleDescriptor? {
          failures += 1
          return primary.copy()
        }
      }
    val attempted = mutableListOf<OTABundleDescriptor>()
    val (bundle, result) =
      OTABootCoordinator.bootWithFallback("main.js", false, { cleanups += 1 }) { d ->
        attempted.add(d)
        if (d.isOTA) throw IllegalStateException("bad ${d.filePath}")
        "embedded"
      }
    assertEquals("embedded", result)
    assertFalse(bundle.isOTA)
    assertEquals(2, attempted.size)
    assertEquals(1, failures)
    assertEquals(1, cleanups)
  }

  @Test
  fun providerReturningNonOTADescriptorUsesCanonicalEmbedded() {
    val primary = OTABundleDescriptor("/ota/r2.hbc", "app:///main.hbc", isOTA = true)
    val bogus = OTABundleDescriptor("/tmp/not-embedded.js", "app:///other.js", isOTA = false)
    OTABootCoordinator.provider =
      object : OTABundleProvider {
        override fun resolveBundle(embeddedAssetName: String) = primary
        override fun handleLaunchFailure(bundle: OTABundleDescriptor, error: Throwable) = bogus
      }
    val attempted = mutableListOf<OTABundleDescriptor>()
    val (bundle, _) =
      OTABootCoordinator.bootWithFallback("main.js", false, {}) { d ->
        attempted.add(d)
        if (d.isOTA) throw IllegalStateException("bad")
        "ok"
      }
    assertEquals(OTABootCoordinator.embeddedDescriptor("main.js", false), bundle)
    assertEquals(2, attempted.size)
    assertNull(attempted[1].filePath)
  }

  @Test
  fun embeddedFailureAfterOTAFailurePropagatesEmbeddedError() {
    val primary = OTABundleDescriptor("/ota/r2.hbc", "app:///main.hbc", isOTA = true)
    var cleanups = 0
    OTABootCoordinator.provider =
      object : OTABundleProvider {
        override fun resolveBundle(embeddedAssetName: String) = primary
      }
    var caught: Throwable? = null
    try {
      OTABootCoordinator.bootWithFallback("main.js", false, { cleanups += 1 }) { d ->
        if (d.isOTA) throw IllegalStateException("ota broken")
        throw IllegalArgumentException("embedded broken")
      }
    } catch (e: Throwable) {
      caught = e
    }
    assertTrue(caught is IllegalArgumentException)
    assertEquals("embedded broken", caught?.message)
    assertEquals(1, cleanups)
  }

  @Test
  fun clearingProviderDetachesErrorObserver() {
    val reported = mutableListOf<String>()
    OTABootCoordinator.provider =
      object : OTABundleProvider {
        override fun resolveBundle(embeddedAssetName: String): OTABundleDescriptor? = null
        override fun reportUncaughtError(source: String, message: String) {
          reported.add(message)
        }
      }
    OTABootCoordinator.provider = null
    assertNull(UncaughtErrorReporter.observer)
    UncaughtErrorReporter.onNativeError("Runtime", "after clear")
    shadowOf(Looper.getMainLooper()).idle()
    assertTrue(reported.isEmpty())
  }
}
