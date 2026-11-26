package com.margelo.nitro.camera.extensions

import android.content.Context
import android.content.pm.PackageManager
import android.util.Log
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.margelo.nitro.camera.PermissionStatus
import com.margelo.nitro.renderer.ActivityAttachment
import com.margelo.nitro.renderer.AndroidHost
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

fun Context.getPermissionStatus(permission: String): PermissionStatus {
  val status = ContextCompat.checkSelfPermission(this, permission)
  return when (status) {
    PackageManager.PERMISSION_DENIED -> {
      val hasRequestedPermissionBefore = PermissionStateStore.hasRequestedPermission(this, permission)
      if (!hasRequestedPermissionBefore) {
        return PermissionStatus.NOT_DETERMINED
      }
      if (PermissionStateStore.isPermissionPermanentlyDenied(this, permission)) {
        return PermissionStatus.DENIED
      }
      val activity = AndroidHost.activity
      val canRequestAgain = ActivityCompat.shouldShowRequestPermissionRationale(activity, permission)
      if (!canRequestAgain) {
        return PermissionStatus.DENIED
      }
      return PermissionStatus.NOT_DETERMINED
    }
    PackageManager.PERMISSION_GRANTED -> {
      PermissionStateStore.setHasRequestedPermission(this, permission, false)
      PermissionStateStore.setPermissionPermanentlyDenied(this, permission, false)
      PermissionStatus.AUTHORIZED
    }
    else -> {
      Log.e("Permissions", "Unknown Permission Status! $status")
      return PermissionStatus.NOT_DETERMINED
    }
  }
}

private var permissionRequestCode: Int = 3682

suspend fun Context.requestPermission(permission: String): Boolean {
  val context = this
  return withContext(Dispatchers.Main) {
    PermissionStateStore.setHasRequestedPermission(context, permission, true)
    val currentRequestCode = permissionRequestCode++
    val result = CompletableDeferred<Boolean>()
    val launcher =
      AndroidHost.activity.activityResultRegistry.register(
        "com.margelo.nitro.camera.permission.$currentRequestCode",
        ActivityResultContracts.RequestPermission(),
      ) { hasPermission ->
        result.complete(hasPermission)
      }
    // An Activity recreated while the dialog is open has no launcher for it, so the answer is read once that Activity resumes.
    // It is attached on its first layout, which follows the resume and pause that relaunching a paused Activity runs.
    val recreation =
      object : ActivityAttachment {
        private var activity: FragmentActivity? = null
        private val onResume =
          LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
              val status = ContextCompat.checkSelfPermission(context, permission)
              result.complete(status == PackageManager.PERMISSION_GRANTED)
            }
          }

        override fun onActivityAttached(activity: FragmentActivity) {
          if (result.isCompleted) return
          stop()
          this.activity = activity
          activity.lifecycle.addObserver(onResume)
        }

        override fun onActivityDetached() = Unit

        fun stop() {
          activity?.lifecycle?.removeObserver(onResume)
          activity = null
        }
      }
    AndroidHost.register(recreation)
    val hasPermission =
      try {
        launcher.launch(permission)
        result.await()
      } finally {
        launcher.unregister()
        recreation.stop()
      }
    if (hasPermission) {
      PermissionStateStore.setHasRequestedPermission(context, permission, false)
      PermissionStateStore.setPermissionPermanentlyDenied(context, permission, false)
    } else {
      val canRequestAgain = ActivityCompat.shouldShowRequestPermissionRationale(AndroidHost.activity, permission)
      PermissionStateStore.setPermissionPermanentlyDenied(context, permission, !canRequestAgain)
    }
    hasPermission
  }
}
