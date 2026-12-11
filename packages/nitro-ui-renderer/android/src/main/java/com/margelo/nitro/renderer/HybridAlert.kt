package com.margelo.nitro.renderer

import android.content.DialogInterface
import android.graphics.Color
import androidx.appcompat.app.AlertDialog
import androidx.fragment.app.FragmentActivity
import com.google.android.material.color.MaterialColors
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.RuntimeResources

class HybridAlert : HybridAlertSpec() {
  companion object : HybridAlertSpec.Companion {
    override fun show(
      title: String,
      message: String?,
      buttons: Array<AlertButton>,
      options: AlertOptions?,
    ): Promise<Double?> {
      require(buttons.size <= 3) { "Android alerts support up to three buttons." }
      require(buttons.count { it.style == AlertButtonStyle.CANCEL } <= 1) {
        "An alert can have only one cancel button."
      }
      val promise = Promise<Double?>()
      AlertPresenter.show(ShownAlert(title, message, buttons, options?.cancelable ?: false, promise))
      return promise
    }
  }
}

private class ShownAlert(
  val title: String,
  val message: String?,
  val buttons: Array<AlertButton>,
  val cancelable: Boolean,
  val promise: Promise<Double?>,
) {
  var dialog: AlertDialog? = null
}

/** Keeps alerts across Activity recreation, so an alert open during rotation shows again. */
private object AlertPresenter : ActivityAttachment, AutoCloseable {
  private val alerts = ArrayList<ShownAlert>()

  fun show(alert: ShownAlert) {
    if (alerts.isEmpty()) RuntimeResources.register(this)
    AndroidHost.register(this)
    alerts.add(alert)
    // Without an Activity, the alert shows once one attaches.
    val activity = AndroidHost.attachedActivity ?: return
    present(alert, activity)
  }

  override fun onActivityAttached(activity: FragmentActivity) {
    for (alert in alerts) if (alert.dialog == null) present(alert, activity)
  }

  override fun onActivityDetached() = dismissDialogs()

  // The runtime closed or reloaded, so nothing waits for these alerts.
  override fun close() {
    dismissDialogs()
    alerts.clear()
  }

  private fun dismissDialogs() {
    for (alert in alerts) {
      // Dismissing doesn't call the cancel listener, so the alert stays pending.
      alert.dialog?.dismiss()
      alert.dialog = null
    }
  }

  private fun finish(alert: ShownAlert, buttonIndex: Double?) {
    if (!alerts.remove(alert)) return
    alert.dialog = null
    if (alerts.isEmpty()) RuntimeResources.unregister(this)
    alert.promise.resolve(buttonIndex)
  }

  private fun present(alert: ShownAlert, activity: FragmentActivity) {
    val builder = MaterialAlertDialogBuilder(activity).setTitle(alert.title).setCancelable(alert.cancelable)
    if (alert.message != null) builder.setMessage(alert.message)
    val buttons = alert.buttons
    for (index in buttons.indices) {
      val result = index.toDouble()
      val onClick = DialogInterface.OnClickListener { _, _ -> finish(alert, result) }
      when (buttonSlot(buttons.size, index)) {
        DialogInterface.BUTTON_POSITIVE -> builder.setPositiveButton(buttons[index].text, onClick)
        DialogInterface.BUTTON_NEGATIVE -> builder.setNegativeButton(buttons[index].text, onClick)
        else -> builder.setNeutralButton(buttons[index].text, onClick)
      }
    }
    if (alert.cancelable) builder.setOnCancelListener { finish(alert, null) }
    val dialog = builder.show()
    alert.dialog = dialog
    for (index in buttons.indices) {
      if (buttons[index].style != AlertButtonStyle.DESTRUCTIVE) continue
      val color = MaterialColors.getColor(dialog.context, androidx.appcompat.R.attr.colorError, Color.RED)
      dialog.getButton(buttonSlot(buttons.size, index))?.setTextColor(color)
    }
  }
}

/** Places buttons in reading order: the last button is the positive action at the end. */
private fun buttonSlot(count: Int, index: Int) =
  when (count - index) {
    1 -> DialogInterface.BUTTON_POSITIVE
    2 -> DialogInterface.BUTTON_NEGATIVE
    else -> DialogInterface.BUTTON_NEUTRAL
  }
