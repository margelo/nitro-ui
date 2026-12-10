package com.margelo.nitro.renderer

import android.animation.Animator
import android.content.Context
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.animation.Animation
import android.view.animation.AnimationUtils
import androidx.fragment.app.Fragment

class NitroFragment : Fragment() {
  var content: View? = null
  internal var wrapContent: ((Context, View) -> View)? = null
  internal var createTransitionAnimator: ((View, Boolean) -> Animator?)? = null
  var onTransitionFinished: (() -> Unit)? = null

  override fun onCreateView(
    inflater: LayoutInflater,
    container: ViewGroup?,
    savedInstanceState: Bundle?,
  ): View {
    val root = checkNotNull(content) { "Create NitroUI fragments through a ViewController." }
    val parent = root.parent as? ViewGroup
    parent?.removeView(root)
    return wrapContent?.invoke(inflater.context, root) ?: root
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

  override fun onCreateAnimator(transit: Int, enter: Boolean, nextAnim: Int): Animator? {
    val root = view ?: return null
    return createTransitionAnimator?.invoke(root, enter)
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
