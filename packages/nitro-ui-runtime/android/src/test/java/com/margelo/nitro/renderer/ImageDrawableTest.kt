package com.margelo.nitro.renderer

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PorterDuff
import android.graphics.drawable.BitmapDrawable
import android.widget.ImageView
import androidx.fragment.app.FragmentActivity
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

// Image views showing the same image get drawables of their own, which share the image's pixels.
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ImageDrawableTest {
  private val activity = Robolectric.buildActivity(FragmentActivity::class.java).setup().get()

  private fun image(): ImageContent {
    val bitmap = Bitmap.createBitmap(8, 4, Bitmap.Config.ARGB_8888)
    bitmap.density = 320
    return ImageContent.Pixels(bitmap)
  }

  private fun ImageContent.bitmapDrawable(): BitmapDrawable {
    val drawable = drawable()
    check(drawable is BitmapDrawable) { "Expected a bitmap drawable, got $drawable" }
    return drawable
  }

  @Test fun givesEachCallerItsOwnDrawableOfTheSameBitmap() {
    val image = image()
    val first = image.bitmapDrawable()
    val second = image.bitmapDrawable()
    assertNotSame(first, second)
    assertSame(first.bitmap, second.bitmap)
  }

  @Test fun sizesEveryDrawableForTheBitmapDensity() {
    val image = image()
    // At another target density the drawable would scale the 8x4 bitmap.
    for (drawable in listOf(image.bitmapDrawable(), image.bitmapDrawable())) {
      assertEquals(8, drawable.intrinsicWidth)
      assertEquals(4, drawable.intrinsicHeight)
    }
  }

  @Test fun tintsAndFadesOnlyTheViewThatAsks() {
    val image = image()
    val untouchedAlpha = image.bitmapDrawable().alpha
    val tinted = ImageView(activity)
    val plain = ImageView(activity)
    tinted.setImageDrawable(image.drawable())
    plain.setImageDrawable(image.drawable())
    tinted.setColorFilter(Color.RED, PorterDuff.Mode.SRC_IN)
    tinted.imageAlpha = 64
    val plainDrawable = plain.drawable
    check(plainDrawable is BitmapDrawable)
    val tintedDrawable = tinted.drawable
    check(tintedDrawable is BitmapDrawable)
    assertEquals(64, tintedDrawable.alpha)
    assertNull(plainDrawable.colorFilter)
    assertEquals(untouchedAlpha, plainDrawable.alpha)
    assertNull(image.bitmapDrawable().colorFilter)
    assertEquals(untouchedAlpha, image.bitmapDrawable().alpha)
  }
}
