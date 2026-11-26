package com.margelo.nitro.camera.hybrids.orientation

import android.content.Context
import android.os.Build
import android.util.Log
import android.view.OrientationEventListener
import com.margelo.nitro.camera.CameraOrientation
import com.margelo.nitro.camera.HybridOrientationManagerSpec
import com.margelo.nitro.camera.OrientationSource
import com.margelo.nitro.camera.extensions.fromDegrees
import com.margelo.nitro.camera.extensions.fromSurfaceRotation
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.core.invoke
import com.margelo.nitro.renderer.AndroidHost

class HybridDeviceOrientationManager :
  HybridOrientationManagerSpec(),
  AutoCloseable {
  override val source: OrientationSource = OrientationSource.DEVICE
  override var currentOrientation: CameraOrientation? = null
    private set
  private val context: Context
    get() = AndroidHost.context.applicationContext
  private var orientationListener: OrientationEventListener? = null

  init {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      // Use interface orientation as a default device orientation, it may change later.
      val activity = AndroidHost.activity
      val surfaceRotation = activity.display.rotation
      currentOrientation = CameraOrientation.fromSurfaceRotation(surfaceRotation)
    }
  }

  override fun startOrientationUpdates(onChanged: Callback<(orientation: CameraOrientation) -> Unit>) {
    RuntimeResources.register(this)
    orientationListener?.disable()
    currentOrientation?.let { onChanged(it) }
    orientationListener =
      object : OrientationEventListener(context) {
        override fun onOrientationChanged(rotationDegrees: Int) {
          if (orientationListener !== this) return
          if (rotationDegrees == ORIENTATION_UNKNOWN) {
            // phone is laying flat - orientation is unknown! Avoid sending out event.
            return
          }
          val orientation = CameraOrientation.fromDegrees(rotationDegrees)
          if (currentOrientation != orientation) {
            Log.i(TAG, "Device orientation changed! $orientation")
            currentOrientation = orientation
            onChanged(orientation)
          }
        }
      }
    orientationListener?.enable()
  }

  override fun stopOrientationUpdates() {
    RuntimeResources.unregister(this)
    val listener = orientationListener
    orientationListener = null
    listener?.disable()
  }

  override fun close() = stopOrientationUpdates()
}
