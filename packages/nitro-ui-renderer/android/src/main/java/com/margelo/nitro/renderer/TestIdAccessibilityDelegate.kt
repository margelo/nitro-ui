package com.margelo.nitro.renderer

import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeProviderCompat

/**
 * Reports a view's `testID` as its accessibility node's resource ID. It wraps the delegate the view
 * already had, such as `RecyclerView`'s, and forwards everything else to it.
 */
internal class TestIdAccessibilityDelegate(original: AccessibilityDelegateCompat?) : AccessibilityDelegateCompat() {
  private val base = original ?: AccessibilityDelegateCompat()

  var testID: String? = null

  override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
    base.onInitializeAccessibilityNodeInfo(host, info)
    testID?.let { info.viewIdResourceName = it }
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
