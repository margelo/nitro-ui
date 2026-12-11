package com.margelo.nitro.renderer

import android.os.Build
import android.view.HapticFeedbackConstants

class HybridHaptics : HybridHapticsSpec() {
  companion object : HybridHapticsSpec.Companion {
    override fun impact(style: HapticImpactStyle) {
      perform(
        when (style) {
          HapticImpactStyle.SOFT,
          HapticImpactStyle.LIGHT -> HapticFeedbackConstants.CONTEXT_CLICK
          HapticImpactStyle.MEDIUM,
          HapticImpactStyle.RIGID -> HapticFeedbackConstants.VIRTUAL_KEY
          HapticImpactStyle.HEAVY -> HapticFeedbackConstants.LONG_PRESS
        }
      )
    }

    override fun notification(type: HapticNotificationType) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
        val isSuccess = type == HapticNotificationType.SUCCESS
        perform(if (isSuccess) HapticFeedbackConstants.CONTEXT_CLICK else HapticFeedbackConstants.LONG_PRESS)
        return
      }
      perform(
        when (type) {
          HapticNotificationType.SUCCESS -> HapticFeedbackConstants.CONFIRM
          HapticNotificationType.WARNING -> HapticFeedbackConstants.LONG_PRESS
          HapticNotificationType.ERROR -> HapticFeedbackConstants.REJECT
        }
      )
    }

    override fun selection() {
      perform(
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
          HapticFeedbackConstants.SEGMENT_TICK
        } else {
          HapticFeedbackConstants.CLOCK_TICK
        }
      )
    }

    private fun perform(feedback: Int) {
      AndroidHost.decorView?.performHapticFeedback(feedback)
    }
  }
}
