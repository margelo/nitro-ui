package com.margelo.nitro.navigation

import android.animation.Animator
import android.animation.ValueAnimator
import android.view.View
import android.view.animation.LinearInterpolator
import androidx.core.animation.doOnEnd
import androidx.core.animation.doOnStart
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync

internal class StackTransitionFrames(
  private val interpolate: Callback<(StackTransitionInput) -> StackTransitionFrame?>,
  private val operation: StackTransitionOperation,
  container: View,
) {
  val density = container.resources.displayMetrics.density.toDouble()
  private val width = container.width / density
  private val height = container.height / density
  private val isRTL = container.layoutDirection == View.LAYOUT_DIRECTION_RTL
  private var lastProgress = -1.0
  private var lastFrame: StackTransitionFrame? = null
  private var failed = false

  fun shouldAnimate(): Boolean = frameAt(0.0) != null

  fun frameAt(progress: Double): StackTransitionFrame? {
    if (failed || !RuntimeResources.isActive) return null
    if (progress == lastProgress) return lastFrame
    lastProgress = progress
    lastFrame = try {
      interpolate.callSync(StackTransitionInput(operation, progress, width, height, isRTL, true))
    } catch (error: Throwable) {
      failed = true
      GlobalErrorHandler.reportError(ErrorSource.NATIVE_CALLBACK, error)
      null
    }
    return lastFrame
  }
}

internal class StackTransitionAnimator(
  private val frames: StackTransitionFrames,
  private val onOutgoingEnd: () -> Unit,
) {
  fun create(view: View, entering: Boolean): Animator? {
    val screen = view as? NavigationStackScreenView ?: return null
    val animator = ValueAnimator.ofFloat(0f, 1f)
    var surface: NavigationTransitionSurface? = null
    animator.duration = 300L
    animator.interpolator = LinearInterpolator()
    animator.doOnStart {
      surface = NavigationTransitionSurface(screen)
      screen.stackTransitionAnimator = animator
    }
    animator.addUpdateListener {
      if (screen.stackTransitionAnimator !== animator) return@addUpdateListener
      val frame = frames.frameAt(it.animatedFraction.toDouble())
      if (screen.stackTransitionAnimator === animator) {
        surface?.applyStackFrame(if (entering) frame?.incoming else frame?.outgoing, frames.density)
      }
    }
    animator.doOnEnd {
      if (screen.stackTransitionAnimator === animator) {
        screen.stackTransitionAnimator = null
        surface?.applyStackFrame(null, frames.density)
      }
      surface = null
      if (!entering) onOutgoingEnd()
    }
    return animator
  }
}
