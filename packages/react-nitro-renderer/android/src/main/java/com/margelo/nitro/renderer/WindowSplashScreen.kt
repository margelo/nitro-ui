package com.margelo.nitro.renderer

import android.view.View
import android.view.ViewGroup
import androidx.core.view.OneShotPreDrawListener
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.RuntimeResources

internal class WindowSplashScreen : ActivityAttachment, AutoCloseable {
  private var resourceName: String? = null
  private var view: View? = null
  private var pendingHide: OneShotPreDrawListener? = null

  init {
    AndroidHost.register(this)
    RuntimeResources.register(this)
  }

  fun show(name: String) {
    if (resourceName == name) return
    attach(AndroidHost.activity, name)
    resourceName = name
  }

  private fun attach(activity: FragmentActivity, name: String) {
    val identifier = activity.resources.getIdentifier(name, "layout", activity.packageName)
    require(identifier != 0) { "Splash screen layout '$name' was not found in the app resources." }
    val decor = activity.window.decorView as ViewGroup
    val next = activity.layoutInflater.inflate(identifier, decor, false)
    next.isClickable = true
    removeView()
    decor.addView(next)
    view = next
  }

  fun hide() {
    resourceName = null
    val current = view ?: return
    if (pendingHide != null) return
    val root = current.rootView
    pendingHide = OneShotPreDrawListener.add(root) { removeView() }
    root.invalidate()
  }

  private fun removeView() {
    pendingHide?.removeListener()
    pendingHide = null
    val current = view ?: return
    view = null
    val parent = current.parent as? ViewGroup
    parent?.removeView(current)
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    val name = resourceName ?: return
    attach(activity, name)
  }

  override fun onActivityDetached() {
    removeView()
  }

  override fun close() {
    resourceName = null
    removeView()
    AndroidHost.unregister(this)
    RuntimeResources.unregister(this)
  }
}
