package com.margelo.nitro.navigation

import android.text.SpannableString
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.view.Menu
import android.view.MenuItem
import android.widget.SearchView
import android.widget.Toolbar
import com.google.android.material.color.MaterialColors
import com.margelo.nitro.core.callOnUI

/** Shows a screen's header buttons, menus and search field as a toolbar's actions. */
internal class HeaderActions(private val toolbar: Toolbar) {
  private var applied: HybridNavigationScreen? = null
  private var appliedVersion = -1

  fun update(screen: HybridNavigationScreen) {
    // Rebuilding the menu closes an open search field, so it only happens when the actions change.
    if (applied === screen && appliedVersion == screen.headerActionsVersion) return
    applied = screen
    appliedVersion = screen.headerActionsVersion
    val menu = toolbar.menu
    menu.clear()
    val ids = HashMap<Int, String>()
    var nextId = 1
    screen.headerSearchBar?.let { options ->
      val search = SearchView(toolbar.context)
      search.queryHint = options.placeholder
      search.setOnQueryTextListener(object : SearchView.OnQueryTextListener {
        override fun onQueryTextChange(text: String): Boolean {
          screen.onSearchTextChange?.callOnUI(text)
          return true
        }

        override fun onQueryTextSubmit(text: String): Boolean {
          screen.onSearchSubmit?.callOnUI(text)
          search.clearFocus()
          return true
        }
      })
      val item = menu.add(Menu.NONE, nextId++, Menu.NONE, options.placeholder ?: "Search")
      item.setIcon(com.margelo.nitroui.runtime.R.drawable.nitro_search)
      item.setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS or MenuItem.SHOW_AS_ACTION_COLLAPSE_ACTION_VIEW)
      item.actionView = search
    }
    // Material top app bars show every action at the trailing edge.
    for (headerItem in screen.headerLeftItems + screen.headerRightItems) {
      val actions = headerItem.menu
      val item: MenuItem
      if (actions == null) {
        item = menu.add(Menu.NONE, nextId++, Menu.NONE, headerItem.label)
        ids[item.itemId] = headerItem.id
      } else {
        val submenu = menu.addSubMenu(Menu.NONE, nextId++, Menu.NONE, headerItem.label)
        for (action in actions) {
          val actionItem = submenu.add(Menu.NONE, nextId++, Menu.NONE, actionTitle(action))
          actionItem.icon = action.image?.makeDrawable()
          actionItem.isEnabled = !action.disabled
          if (action.checked) {
            actionItem.isCheckable = true
            actionItem.isChecked = true
          }
          ids[actionItem.itemId] = action.id
        }
        item = submenu.item
      }
      item.icon = headerItem.image?.makeDrawable()
      item.isEnabled = !headerItem.disabled
      item.contentDescription = headerItem.label
      item.setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS)
    }
    toolbar.setOnMenuItemClickListener { item ->
      val id = ids[item.itemId] ?: return@setOnMenuItemClickListener false
      screen.onHeaderItemPress?.callOnUI(id)
      true
    }
  }

  private fun actionTitle(action: NativeHeaderMenuAction): CharSequence {
    if (!action.destructive) return action.label
    val color = MaterialColors.getColor(toolbar, android.R.attr.colorError)
    val title = SpannableString(action.label)
    title.setSpan(ForegroundColorSpan(color), 0, title.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
    return title
  }
}
