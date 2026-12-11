package com.margelo.nitro.navigation

import android.view.Menu
import android.view.MenuItem
import android.widget.Toolbar
import com.margelo.nitro.core.ErrorSource
import com.margelo.nitro.core.GlobalErrorHandler
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.callOnUI

/** Shows a screen's header buttons as a toolbar's actions. */
internal class HeaderActions(private val toolbar: Toolbar) {
  private var applied: Array<NativeHeaderButton>? = null

  fun update(buttons: Array<NativeHeaderButton>) {
    // Each new list from React replaces the array, so an unchanged array needs no rebuild.
    if (applied === buttons) return
    applied = buttons
    val menu = toolbar.menu
    menu.clear()
    for (button in buttons) {
      val item = menu.add(Menu.NONE, Menu.NONE, Menu.NONE, button.label)
      item.isEnabled = !button.disabled
      item.contentDescription = button.label
      item.setShowAsAction(MenuItem.SHOW_AS_ACTION_IF_ROOM)
      item.setOnMenuItemClickListener {
        button.onPress.callOnUI()
        true
      }
      when (val image = button.image) {
        is TabBarImage.First -> item.icon = image.value.makeDrawable()
        is TabBarImage.Second -> {
          val result = image.value.loadImage()
          result.then { loaded ->
            toolbar.post {
              RuntimeResources.whenActive { if (applied === buttons) item.icon = loaded.makeDrawable() }
            }
          }
          result.catch { error ->
            toolbar.post { GlobalErrorHandler.reportError(ErrorSource.UI_CALLBACK, error) }
          }
        }
        null -> {}
      }
    }
  }
}
