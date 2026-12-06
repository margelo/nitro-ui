package com.margelo.nitro.navigation

import android.animation.ValueAnimator
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.view.View
import android.view.ViewGroup
import android.view.animation.PathInterpolator
import androidx.activity.BackEventCompat
import androidx.core.animation.doOnEnd
import androidx.core.view.OneShotPreDrawListener
import androidx.core.view.doOnPreDraw
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callSync

internal class PredictiveBackPreview(
  private val container: ViewGroup,
  outgoing: NavigationStackScreenView,
  private val incoming: NavigationStackScreenView,
  startEvent: BackEventCompat,
  private val swipeEdge: AndroidBackSwipeEdge,
  private val transition: Transition,
) {
  sealed interface Transition {
    class Gesture(val interpolate: Callback<(AndroidBackTransitionInput) -> AndroidBackTransitionFrame>) : Transition
    class Stack(val frames: StackTransitionFrames) : Transition
  }

  private val outgoingSurface = NavigationTransitionSurface(outgoing)
  private val incomingSurface = NavigationTransitionSurface(incoming)
  private val density = outgoing.resources.displayMetrics.density.toDouble()
  private val width = outgoing.content.width / density
  private val height = outgoing.content.height / density
  private val initialTouchY = startEvent.touchY
  private val background = container.background
  private val outgoingTranslationZ = outgoing.translationZ
  private val incomingVisibility = incoming.visibility
  private val incomingAccessibility = incoming.importantForAccessibility
  private val incomingFocusability = incoming.descendantFocusability
  private val incomingEnabled = incoming.isEnabled
  private var callbackFailed = false
  private var restored = false
  private var progress = 0.0
  private var touchOffsetY = 0.0
  private var completion = 0.0
  private var animator: ValueAnimator? = null
  private var pendingLayout: OneShotPreDrawListener? = null

  init {
    // Reveal the previous view without changing which fragment is active.
    incoming.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
    incoming.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
    incoming.isEnabled = false
    if (transition is Transition.Gesture) container.background = ColorDrawable(Color.BLACK)
    outgoing.z = maxOf(outgoing.z, incoming.z + 1f)
    incoming.visibility = View.VISIBLE
    // Let the revealed screen lay out with its own header and insets before transforming it.
    pendingLayout = incoming.doOnPreDraw {
      pendingLayout = null
      applyFrame()
    }
  }

  fun track(event: BackEventCompat) {
    progress = event.progress.toDouble().coerceIn(0.0, 1.0)
    touchOffsetY = (event.touchY - initialTouchY) / density
    applyFrame()
  }

  fun commit(onComplete: () -> Unit) = settle(true, onComplete)

  fun cancel(onComplete: () -> Unit) {
    if (progress == 0.0 && (touchOffsetY == 0.0 || outgoingSurface.isAtRest && incomingSurface.isAtRest)) onComplete()
    else settle(false, onComplete)
  }

  private fun settle(committing: Boolean, onComplete: () -> Unit) {
    val startProgress = progress
    val startTouchOffsetY = touchOffsetY
    animator = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = 180L
      interpolator = PathInterpolator(0.1f, 0.1f, 0f, 1f)
      addUpdateListener {
        val fraction = it.animatedFraction.toDouble()
        if (committing) {
          completion = fraction
        } else {
          progress = startProgress * (1 - fraction)
          touchOffsetY = startTouchOffsetY * (1 - fraction)
        }
        applyFrame()
      }
      doOnEnd {
        animator = null
        onComplete()
      }
    }
    animator?.start()
  }

  private fun applyFrame() {
    if (restored || pendingLayout != null || !RuntimeResources.isActive) return
    when (val current = transition) {
      is Transition.Gesture -> applyGestureFrame(current.interpolate)
      is Transition.Stack -> {
        val frame = current.frames.frameAt(progress + (1 - progress) * completion)
        if (restored) return
        outgoingSurface.applyStackFrame(frame?.outgoing, density)
        incomingSurface.applyStackFrame(frame?.incoming, density)
      }
    }
  }

  private fun applyGestureFrame(interpolate: Callback<(AndroidBackTransitionInput) -> AndroidBackTransitionFrame>) {
    val frame =
      if (callbackFailed) null else try {
        interpolate.callSync(
          AndroidBackTransitionInput(
            progress = progress,
            completion = completion,
            swipeEdge = swipeEdge,
            touchOffsetY = touchOffsetY,
            width = width,
            height = height,
          )
        )
      } catch (error: Throwable) {
        callbackFailed = true
        GlobalErrorHandler.reportError(ErrorSource.NATIVE_CALLBACK, error)
        null
      }
    if (restored) return
    if (frame == null) {
      outgoingSurface.apply(null, density, 1f - completion.toFloat())
      incomingSurface.apply(null, density)
    } else {
      outgoingSurface.apply(frame.outgoing, density)
      incomingSurface.apply(frame.incoming, density)
    }
  }

  fun restore() {
    restored = true
    pendingLayout?.removeListener()
    pendingLayout = null
    animator?.let {
      it.removeAllListeners()
      it.removeAllUpdateListeners()
      it.cancel()
    }
    animator = null
    when (transition) {
      is Transition.Gesture -> {
        container.background = background
        outgoingSurface.view.translationZ = outgoingTranslationZ
        outgoingSurface.apply(null, density)
        incomingSurface.apply(null, density)
      }
      is Transition.Stack -> {
        outgoingSurface.applyStackFrame(null, density)
        incomingSurface.applyStackFrame(null, density)
      }
    }
    incoming.visibility = incomingVisibility
    incoming.importantForAccessibility = incomingAccessibility
    incoming.descendantFocusability = incomingFocusability
    incoming.isEnabled = incomingEnabled
  }
}
