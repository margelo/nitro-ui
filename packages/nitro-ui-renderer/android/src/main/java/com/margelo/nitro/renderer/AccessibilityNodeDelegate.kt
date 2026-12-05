package com.margelo.nitro.renderer

import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityEvent
import androidx.core.view.AccessibilityDelegateCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat.AccessibilityActionCompat
import androidx.core.view.accessibility.AccessibilityNodeInfoCompat.RangeInfoCompat
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import java.text.NumberFormat
import androidx.core.view.accessibility.AccessibilityNodeProviderCompat

/**
 * Adds the accessibility props to a view's node info. It wraps the delegate the view already had,
 * such as `RecyclerView`'s, and forwards everything else to it.
 */
internal class AccessibilityNodeDelegate(original: AccessibilityDelegateCompat?) : AccessibilityDelegateCompat() {
  private val base = original ?: AccessibilityDelegateCompat()

  var hint: String? = null
  var role: AccessibilityRole? = null
  var disabled = false
  var selected = false
  var checked: AccessibilityCheckedState? = null
  var expanded: Boolean? = null
  var busy = false
  var valueMin: Double? = null
  var valueMax: Double? = null
  var valueNow: Double? = null
  var valueText: String? = null
  var actions: Array<AccessibilityAction>? = null
  var onAction: Callback<(actionName: String) -> Unit>? = null

  override fun onInitializeAccessibilityNodeInfo(host: View, info: AccessibilityNodeInfoCompat) {
    base.onInitializeAccessibilityNodeInfo(host, info)
    hint?.let { info.hintText = it }
    role?.let { applyRole(it, info) }
    applyState(info)
    applyActions(info)
  }

  private fun applyActions(info: AccessibilityNodeInfoCompat) {
    if (onAction == null) return
    actions?.forEachIndexed { index, action ->
      val id = actionId(action.name, index)
      // A standard action keeps its system label unless the action names one.
      val label = action.label ?: action.name.takeIf { id >= CUSTOM_ACTION_ID }
      if (info.actionList.none { it.id == id }) {
        info.addAction(AccessibilityActionCompat(id, label))
      }
    }
  }

  private fun applyState(info: AccessibilityNodeInfoCompat) {
    if (disabled) info.isEnabled = false
    if (selected) info.isSelected = true
    checked?.let {
      info.isCheckable = true
      info.isChecked = it == AccessibilityCheckedState.CHECKED
    }
    expanded?.let {
      val action = if (it) AccessibilityActionCompat.ACTION_COLLAPSE else AccessibilityActionCompat.ACTION_EXPAND
      info.addAction(action)
    }
    // A full range reads like a native SeekBar. Without one, the current value is read as text.
    val now = valueNow
    val min = valueMin
    val max = valueMax
    val hasRange = now != null && min != null && max != null
    if (now != null && min != null && max != null) {
      info.rangeInfo = RangeInfoCompat.obtain(RangeInfoCompat.RANGE_TYPE_FLOAT, min.toFloat(), max.toFloat(), now.toFloat())
    }
    // Android has no node fields for these, so TalkBack reads them from the state description.
    // A state description replaces TalkBack's own checked announcement, so it repeats it.
    val parts = mutableListOf<String>()
    val valueDescription = valueText ?: now?.takeIf { !hasRange }?.let { NumberFormat.getNumberInstance().format(it) }
    valueDescription?.let { parts.add(it) }
    if (checked == AccessibilityCheckedState.MIXED) parts.add("mixed")
    expanded?.let { parts.add(if (it) "expanded" else "collapsed") }
    if (busy) parts.add("busy")
    if (parts.isEmpty()) return
    when (checked) {
      AccessibilityCheckedState.CHECKED -> parts.add(0, "checked")
      AccessibilityCheckedState.UNCHECKED -> parts.add(0, "not checked")
      else -> {}
    }
    info.stateDescription = parts.joinToString(", ")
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
    val callback = onAction
    actions?.forEachIndexed { index, declared ->
      if (callback != null && actionId(declared.name, index) == action) {
        callback.callOnUI(declared.name)
        return true
      }
    }
    return base.performAccessibilityAction(host, action, args)
  }

  private fun actionId(name: String, index: Int): Int {
    return when (name) {
      "activate" -> AccessibilityNodeInfoCompat.ACTION_CLICK
      "longpress" -> AccessibilityNodeInfoCompat.ACTION_LONG_CLICK
      "increment" -> AccessibilityNodeInfoCompat.ACTION_SCROLL_FORWARD
      "decrement" -> AccessibilityNodeInfoCompat.ACTION_SCROLL_BACKWARD
      "expand" -> AccessibilityNodeInfoCompat.ACTION_EXPAND
      "collapse" -> AccessibilityNodeInfoCompat.ACTION_COLLAPSE
      "escape" -> AccessibilityNodeInfoCompat.ACTION_DISMISS
      else -> CUSTOM_ACTION_ID + index
    }
  }

  private companion object {
    // Custom action ids sit outside the framework's (0x01) and the app's (0x7f) resource ids.
    const val CUSTOM_ACTION_ID = 0x3f000000
  }
}
