package com.margelo.nitro.navigation

import android.view.animation.AlphaAnimation
import android.view.animation.Animation
import android.view.animation.PathInterpolator
import android.view.animation.TranslateAnimation

private const val DURATION_MS = 300L

// The curve of @android:interpolator/fast_out_slow_in. It holds no state, so every animation shares it.
private val easing = PathInterpolator(0.4f, 0f, 0.2f, 1f)

/** Creates the view animations of one stack transaction: [enter] for the screen that becomes visible and [exit] for the one that leaves. */
internal class StackAnimations(val enter: () -> Animation, val exit: () -> Animation)

private fun Animation.timed(): Animation {
  duration = DURATION_MS
  interpolator = easing
  return this
}

private fun slide(fromX: Float, toX: Float): Animation =
  TranslateAnimation(
    Animation.RELATIVE_TO_SELF, fromX, Animation.RELATIVE_TO_SELF, toX,
    Animation.RELATIVE_TO_SELF, 0f, Animation.RELATIVE_TO_SELF, 0f,
  ).timed()

private fun fadeIn(): Animation = AlphaAnimation(0f, 1f).timed()

// Keeps the other screen visible until the animating one has arrived. It changes nothing, so the screen needs no layer.
private class Hold : Animation()

private fun hold(): Animation = Hold().timed()

// The stack commits every change as a forward transaction, so FragmentContainerView draws a closing screen below the screen it reveals.
// Each animation below looks right in that order: the screen that becomes visible either fades in over the other one, or never overlaps it.
private val fade = StackAnimations(enter = ::fadeIn, exit = ::hold)
private val slideFromRight = StackAnimations(enter = { slide(1f, 0f) }, exit = { slide(0f, -1f) })
private val slideFromLeft = StackAnimations(enter = { slide(-1f, 0f) }, exit = { slide(0f, 1f) })

/** The animations when a screen with this animation opens over the screen below it, or replaces the top screen. Null keeps the stack's cross-fade. */
internal val ScreenAnimation.opening: StackAnimations?
  get() = when (this) {
    ScreenAnimation.DEFAULT -> null
    ScreenAnimation.FADE -> fade
    ScreenAnimation.SLIDE_FROM_RIGHT -> slideFromRight
    ScreenAnimation.SLIDE_FROM_LEFT -> slideFromLeft
  }

/** The animations when a screen with this animation closes and reveals the screen below it. Null keeps the stack's cross-fade. */
internal val ScreenAnimation.closing: StackAnimations?
  get() = when (this) {
    ScreenAnimation.DEFAULT -> null
    ScreenAnimation.FADE -> fade
    ScreenAnimation.SLIDE_FROM_RIGHT -> slideFromLeft
    ScreenAnimation.SLIDE_FROM_LEFT -> slideFromRight
  }
