package com.margelo.nitro.renderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.drawable.BitmapDrawable
import android.util.DisplayMetrics
import android.view.View
import androidx.fragment.app.FragmentActivity
import androidx.fragment.app.FragmentContainerView
import java.io.File
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class OTAAssetProviderTest {
  private val controller = Robolectric.buildActivity(FragmentActivity::class.java)
  private val activity = controller.get()
  private lateinit var tempDirectory: File

  @Before
  fun setUp() {
    controller.setup()
    val host = FragmentContainerView(activity)
    host.id = View.generateViewId()
    activity.setContentView(host)
    AndroidHost.attach(activity) {}
    tempDirectory = File(activity.noBackupFilesDir, "ota-asset-test").apply {
      deleteRecursively()
      mkdirs()
    }
  }

  @After
  fun tearDown() {
    OTAAssetRegistry.provider = null
    AssetFonts.clearCache()
    tempDirectory.deleteRecursively()
    controller.pause()
    controller.stop()
    controller.destroy()
    AndroidHost.detach(activity, preserve = false)
  }

  private fun writePng(name: String, width: Int, height: Int): File {
    val file = File(tempDirectory, name)
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    file.outputStream().use { stream ->
      bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)
    }
    bitmap.recycle()
    return file
  }

  @Test
  fun hasResourceAndResourceLoadFromOTAProviderWithDensityPreserved() {
    val png = writePng("icon_2x.png", 48, 48)
    val requestedScales = mutableListOf<Int>()
    activity.resources.displayMetrics.density = 2.0f
    activity.resources.displayMetrics.densityDpi = DisplayMetrics.DENSITY_XHIGH

    OTAAssetRegistry.provider =
      object : OTAAssetProvider {
        override fun resolveImage(name: String, displayScale: Int): OTABitmapAsset? {
          requestedScales.add(displayScale)
          if (name == "nitro_image_ota_test") return OTABitmapAsset(png, scale = 2)
          return null
        }

        override fun resolveFont(name: String): File? = null
      }

    assertTrue(ImageDecoding.hasResource(activity, "nitro_image_ota_test"))
    assertFalse(ImageDecoding.hasResource(activity, "nitro_image_missing"))

    val drawable = ImageDecoding.resource(activity, "nitro_image_ota_test")
    assertTrue(drawable is BitmapDrawable)
    val bitmapDrawable = drawable as BitmapDrawable
    assertEquals(DisplayMetrics.DENSITY_XHIGH, bitmapDrawable.bitmap.density)
    assertEquals(48, bitmapDrawable.bitmap.width)
    assertEquals(48, bitmapDrawable.bitmap.height)
    assertTrue(requestedScales.contains(2))
  }

  @Test
  fun resourceImageLoadsBitmapFromOTAProvider() {
    val png = writePng("hero_3x.png", 90, 60)
    activity.resources.displayMetrics.density = 3.0f
    activity.resources.displayMetrics.densityDpi = DisplayMetrics.DENSITY_XXHIGH

    OTAAssetRegistry.provider =
      object : OTAAssetProvider {
        override fun resolveImage(name: String, displayScale: Int): OTABitmapAsset? {
          if (name == "nitro_image_hero" && displayScale == 3) {
            return OTABitmapAsset(png, scale = 3)
          }
          return null
        }

        override fun resolveFont(name: String): File? = null
      }

    val image = ImageDecoding.resourceImage(activity, "nitro_image_hero", target = null)
    assertEquals(90.0, image.width, 0.0)
    assertEquals(60.0, image.height, 0.0)
  }

  @Test
  fun displayScaleMapsAndroidDensitiesToExpectedBuckets() {
    val context: Context = activity
    context.resources.displayMetrics.density = 1.0f
    assertEquals(1, ImageDecoding.displayScale(context))

    context.resources.displayMetrics.density = 2.0f
    assertEquals(2, ImageDecoding.displayScale(context))

    context.resources.displayMetrics.density = 3.0f
    assertEquals(3, ImageDecoding.displayScale(context))
  }

  @Test
  fun missingFontThrowsWhenAbsentFromResourcesAndOTA() {
    var caught: Throwable? = null
    try {
      AssetFonts.load("nitro_font_missing")
    } catch (error: Throwable) {
      caught = error
    }
    assertTrue(caught is IllegalArgumentException)
  }
}
