package com.margelo.nitro.renderer

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.animation.Animation
import android.view.animation.AnimationUtils
import androidx.fragment.app.Fragment

class NitroFragment : Fragment() {
  var content: View? = null
  var onTransitionFinished: (() -> Unit)? = null

  override fun onCreateView(
    inflater: LayoutInflater,
    container: ViewGroup?,
    savedInstanceState: Bundle?,
  ): View {
    val root = checkNotNull(content) { "Create React Nitro fragments through a ViewController." }
    val parent = root.parent as? ViewGroup
    parent?.removeView(root)
    return root
  }

  override fun onCreateAnimation(transit: Int, enter: Boolean, nextAnim: Int): Animation? {
    if (nextAnim == 0) return null
    val context = requireContext()
    val animation = AnimationUtils.loadAnimation(context, nextAnim)
    animation.setAnimationListener(
      object : Animation.AnimationListener {
        override fun onAnimationStart(animation: Animation) {}

        override fun onAnimationRepeat(animation: Animation) {}

        override fun onAnimationEnd(animation: Animation) = finishTransition()
      }
    )
    return animation
  }

  override fun onDestroyView() {
    super.onDestroyView()
    finishTransition()
  }

  private fun finishTransition() {
    val callback = onTransitionFinished
    onTransitionFinished = null
    callback?.invoke()
  }
}
