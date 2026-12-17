package com.margelo.nitro.renderer

import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeProviderCompat

/**
 * Adds the accessibility props to a view's node info. It wraps the delegate the view already had,
 * such as `RecyclerView`'s, and forwards everything else to it.
 */
internal class AccessibilityNodeDelegate(original: AccessibilityDelegateCompat?) : AccessibilityDelegateCompat() {
  private val base = original ?: AccessibilityDelegateCompat()

  var hint: String? = null
  var role: AccessibilityRole? = null

  override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
    base.onInitializeAccessibilityNodeInfo(host, info)
    hint?.let { info.hintText = it }
    role?.let { applyRole(it, info) }
  }

  // TalkBack names a node's kind from the widget class it reports. Roles without a matching
  // widget keep the view's own class.
  private fun applyRole(role: AccessibilityRole, info: AccessibilityNodeInfoCompat) {
    when (role) {
      AccessibilityRole.HEADING -> {
        info.isHeading = true
        return
      }
      // Android has no widget class for these, so TalkBack reads the role description instead.
      AccessibilityRole.LINK -> {
        info.roleDescription = "link"
        return
      }
      AccessibilityRole.TAB -> {
        info.roleDescription = "tab"
        return
      }
      else -> {}
    }
    val className = when (role) {
      AccessibilityRole.BUTTON -> "android.widget.Button"
      AccessibilityRole.IMG -> "android.widget.ImageView"
      AccessibilityRole.CHECKBOX -> "android.widget.CheckBox"
      AccessibilityRole.RADIO -> "android.widget.RadioButton"
      AccessibilityRole.SWITCH -> "android.widget.Switch"
      AccessibilityRole.SEARCHBOX -> "android.widget.EditText"
      AccessibilityRole.SLIDER, AccessibilityRole.SPINBUTTON -> "android.widget.SeekBar"
      AccessibilityRole.PROGRESSBAR -> "android.widget.ProgressBar"
      AccessibilityRole.COMBOBOX -> "android.widget.Spinner"
      AccessibilityRole.TABLIST -> "android.widget.TabWidget"
      else -> null
    } ?: return
    info.className = className
  }

  override fun sendAccessibilityEvent(host: View, eventType: Int) {
    base.sendAccessibilityEvent(host, eventType)
  }

  override fun sendAccessibilityEventUnchecked(host: View, event: AccessibilityEvent) {
    base.sendAccessibilityEventUnchecked(host, event)
  }

  override fun dispatchPopulateAccessibilityEvent(host: View, event: AccessibilityEvent): Boolean {
    return base.dispatchPopulateAccessibilityEvent(host, event)
  }

  override fun onPopulateAccessibilityEvent(host: View, event: AccessibilityEvent) {
    base.onPopulateAccessibilityEvent(host, event)
  }

  override fun onInitializeAccessibilityEvent(host: View, event: AccessibilityEvent) {
    base.onInitializeAccessibilityEvent(host, event)
  }

  override fun onRequestSendAccessibilityEvent(host: ViewGroup, child: View, event: AccessibilityEvent): Boolean {
    return base.onRequestSendAccessibilityEvent(host, child, event)
  }

  override fun getAccessibilityNodeProvider(host: View): AccessibilityNodeProviderCompat? {
    return base.getAccessibilityNodeProvider(host)
  }

  override fun performAccessibilityAction(host: View, action: Int, args: Bundle?): Boolean {
    return base.performAccessibilityAction(host, action, args)
  }
}
