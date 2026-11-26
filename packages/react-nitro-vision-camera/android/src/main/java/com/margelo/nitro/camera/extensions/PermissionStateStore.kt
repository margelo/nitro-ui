package com.margelo.nitro.camera.extensions

import android.content.Context

internal object PermissionStateStore {
  private const val PREFERENCES_NAME = "visioncamera.permissions"

  fun hasRequestedPermission(
    context: Context,
    permission: String,
  ): Boolean {
    return context
      .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      .getBoolean("$permission.requested", false)
  }

  fun setHasRequestedPermission(
    context: Context,
    permission: String,
    hasRequestedPermission: Boolean,
  ) {
    context
      .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      .edit()
      .putBoolean("$permission.requested", hasRequestedPermission)
      .apply()
  }

  fun isPermissionPermanentlyDenied(
    context: Context,
    permission: String,
  ): Boolean {
    return context
      .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      .getBoolean("$permission.permanentlyDenied", false)
  }

  fun setPermissionPermanentlyDenied(
    context: Context,
    permission: String,
    isPermanentlyDenied: Boolean,
  ) {
    context
      .getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)
      .edit()
      .putBoolean("$permission.permanentlyDenied", isPermanentlyDenied)
      .apply()
  }
}
