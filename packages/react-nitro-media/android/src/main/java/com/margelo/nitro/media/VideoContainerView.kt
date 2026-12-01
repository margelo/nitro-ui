package com.margelo.nitro.media

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.view.MotionEvent
import android.view.SurfaceView
import android.view.View
import android.view.ViewGroup
import androidx.media3.ui.SubtitleView
import com.margelo.nitro.renderer.GestureHost
import kotlin.math.roundToInt

/** Hosts the video surface and sizes it for the content fit. */
@SuppressLint("ViewConstructor")
internal class VideoContainerView(context: Context) : ViewGroup(context), GestureHost {
  val surfaceView = SurfaceView(context)
  val subtitleView = SubtitleView(context)

  var contentFit = VideoContentFit.CONTAIN
    set(value) {
      if (field == value) return
      field = value
      requestLayout()
    }

  var videoSize = VideoSize(0.0, 0.0)
    set(value) {
      if (field == value) return
      field = value
      requestLayout()
    }

  init {
    addView(surfaceView)
    addView(subtitleView)
  }

  // SurfaceView shows the video by clearing its whole clip in the window, and the renderer turns
  // clipChildren off. Clipping each child to its part of this view keeps that hole on the picture,
  // including the part of a `cover` surface that sticks out of this view.
  override fun drawChild(canvas: Canvas, child: View, drawingTime: Long): Boolean {
    val save = canvas.save()
    canvas.clipRect(maxOf(child.left, 0), maxOf(child.top, 0), minOf(child.right, width), minOf(child.bottom, height))
    val drawn = super.drawChild(canvas, child, drawingTime)
    canvas.restoreToCount(save)
    return drawn
  }

  override var observeTouch: ((MotionEvent) -> Unit)? = null

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (!isEnabled) return false
    observeTouch?.invoke(event)
    val handled = super.dispatchTouchEvent(event)
    return handled || observeTouch != null
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(event: MotionEvent): Boolean {
    if (observeTouch != null) return true
    return super.onTouchEvent(event)
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val width = MeasureSpec.getSize(widthMeasureSpec)
    val height = MeasureSpec.getSize(heightMeasureSpec)
    setMeasuredDimension(width, height)
    var surfaceWidth = width
    var surfaceHeight = height
    // The surface stretches each frame to its own size, so `contain` shrinks it to the video's aspect
    // ratio and `cover` grows it past the view, which clips it. Decoder scaling modes would avoid the
    // oversized surface, but many devices ignore VIDEO_SCALING_MODE_SCALE_TO_FIT_WITH_CROPPING.
    val videoWidth = videoSize.width
    val videoHeight = videoSize.height
    if (contentFit != VideoContentFit.FILL && videoWidth > 0 && videoHeight > 0 && width > 0 && height > 0) {
      val videoAspect = videoWidth / videoHeight
      val viewAspect = width.toDouble() / height
      if ((videoAspect > viewAspect) == (contentFit == VideoContentFit.CONTAIN)) {
        surfaceHeight = (width / videoAspect).roundToInt()
      } else {
        surfaceWidth = (height * videoAspect).roundToInt()
      }
    }
    surfaceView.measure(
      MeasureSpec.makeMeasureSpec(surfaceWidth, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(surfaceHeight, MeasureSpec.EXACTLY),
    )
    // Subtitles stay inside the visible part of the picture.
    subtitleView.measure(
      MeasureSpec.makeMeasureSpec(minOf(surfaceWidth, width), MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(minOf(surfaceHeight, height), MeasureSpec.EXACTLY),
    )
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    val left = (width - surfaceView.measuredWidth) / 2
    val top = (height - surfaceView.measuredHeight) / 2
    surfaceView.layout(left, top, left + surfaceView.measuredWidth, top + surfaceView.measuredHeight)
    val subtitleLeft = (width - subtitleView.measuredWidth) / 2
    val subtitleTop = (height - subtitleView.measuredHeight) / 2
    subtitleView.layout(subtitleLeft, subtitleTop, subtitleLeft + subtitleView.measuredWidth, subtitleTop + subtitleView.measuredHeight)
  }
}
