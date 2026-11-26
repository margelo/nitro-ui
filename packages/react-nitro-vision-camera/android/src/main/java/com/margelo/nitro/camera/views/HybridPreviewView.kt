package com.margelo.nitro.camera.views

import android.content.Context
import android.graphics.Matrix
import android.graphics.Rect
import android.util.Log
import android.view.MotionEvent
import android.view.View
import androidx.annotation.UiThread
import androidx.camera.core.MeteringPointFactory
import androidx.camera.view.PreviewView
import androidx.lifecycle.Observer
import com.margelo.nitro.camera.HybridCameraPreviewOutputSpec
import com.margelo.nitro.camera.HybridGestureControllerSpec
import com.margelo.nitro.camera.HybridMeteringPointSpec
import com.margelo.nitro.camera.HybridPreviewViewSpec
import com.margelo.nitro.camera.HybridScannedObjectSpec
import com.margelo.nitro.camera.HybridZoomGestureControllerSpec
import com.margelo.nitro.camera.Point
import com.margelo.nitro.camera.PreviewImplementationMode
import com.margelo.nitro.camera.PreviewResizeMode
import com.margelo.nitro.camera.extensions.convertPoint
import com.margelo.nitro.camera.extensions.converters.toImplementationMode
import com.margelo.nitro.camera.extensions.converters.toScaleType
import com.margelo.nitro.camera.hybrids.metering.HybridMeteringPoint
import com.margelo.nitro.camera.public.NativeGestureController
import com.margelo.nitro.camera.public.NativePreviewOutput
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.Promise
import com.margelo.nitro.core.invoke
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.HybridImage
import com.margelo.nitro.renderer.HybridImageSpec
import com.margelo.nitro.renderer.HybridViewSpec
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.NitroViewGroup
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

class HybridPreviewView private constructor(
  private val previewView: PreviewView,
  override val nativeState: ViewState,
) : HybridPreviewViewSpec(),
  NativeView,
  ViewOperations by nativeState,
  View.OnTouchListener,
  Observer<PreviewView.StreamState> {
  private val uiScope = CoroutineScope(Dispatchers.Main.immediate)
  override var previewOutput: HybridCameraPreviewOutputSpec? = null
    set(newValue) {
      // 1. Disconnect the old Preview Output
      field?.let { oldPreview ->
        uiScope.launch {
          disconnectPreviewOutput(oldPreview)
        }
      }
      // 2. Update the field
      field = newValue
      // 3. Connect the new Value
      newValue?.let { newPreview ->
        uiScope.launch {
          connectPreviewOutput(newPreview)
        }
      }
    }
  override var onPreviewStarted: Callback<() -> Unit>? = null
  override var onPreviewStopped: Callback<() -> Unit>? = null
  override var implementationMode: PreviewImplementationMode? = PreviewImplementationMode.PERFORMANCE
    set(newValue) {
      val newImplementationMode = newValue ?: PreviewImplementationMode.PERFORMANCE
      if (newImplementationMode != field) {
        field = newImplementationMode
        uiScope.launch {
          // Update ImplementationMode and reconnect output
          previewView.implementationMode = newImplementationMode.toImplementationMode()
          previewOutput?.let { previewOutput -> connectPreviewOutput(previewOutput) }
        }
      }
    }
  override var gestureControllers: Array<HybridGestureControllerSpec>? = null
  override var resizeMode: PreviewResizeMode? = PreviewResizeMode.COVER
    set(newValue) {
      val newResizeMode = newValue ?: PreviewResizeMode.COVER
      if (newResizeMode != field) {
        field = newResizeMode
        uiScope.launch {
          // Update scaleType
          previewView.scaleType = newResizeMode.toScaleType()
        }
      }
    }
  private var isPreviewing: Boolean = false
  private val meteringPointFactory: MeteringPointFactory
  private var cameraSpaceToViewPixelsMatrix: Matrix? = null
  private val pixelRatio: Float
    get() = nativeState.density

  init {
    nativeState.bind(this)
    previewView.previewStreamState.observeForever(this)
    previewView.addOnLayoutChangeListener { _, _, _, _, _, _, _, _, _ ->
      updateCameraSpaceToViewPixelsMatrix()
    }
    previewView.setOnTouchListener(this)
    meteringPointFactory = previewView.meteringPointFactory
  }

  override fun dispose() {
    super.dispose()
    previewView.previewStreamState.removeObserver(this)
  }

  override fun appendChild(child: HybridViewSpec): Unit = error("PreviewView does not support children!")

  override fun insertBefore(
    child: HybridViewSpec,
    beforeChild: HybridViewSpec,
  ): Unit = error("PreviewView does not support children!")

  override fun removeChild(child: HybridViewSpec): Unit = error("PreviewView does not support children!")

  override fun createMeteringPoint(
    viewX: Double,
    viewY: Double,
    size: Double?,
  ): HybridMeteringPointSpec {
    val absoluteViewX = viewX * pixelRatio
    val absoluteViewY = viewY * pixelRatio
    val meteringPoint =
      if (size != null) {
        meteringPointFactory.createPoint(absoluteViewX.toFloat(), absoluteViewY.toFloat(), size.toFloat())
      } else {
        meteringPointFactory.createPoint(absoluteViewX.toFloat(), absoluteViewY.toFloat())
      }
    return HybridMeteringPoint(
      viewX,
      viewY,
      size,
      meteringPoint,
    )
  }

  override fun takeSnapshot(): Promise<HybridImageSpec> {
    return Promise.async(uiScope) {
      val bitmap =
        previewView.bitmap
          ?: throw Error("Cannot take snapshot - PreviewView isn't ready yet!")
      return@async HybridImage(bitmap)
    }
  }

  override fun convertCameraPointToViewPoint(cameraPoint: Point): Point {
    val matrix =
      cameraSpaceToViewPixelsMatrix
        ?: throw Error("Cannot convert camera point to view point - PreviewView isn't ready yet!")
    val viewPixels = matrix.convertPoint(cameraPoint)
    return Point(
      viewPixels.x / pixelRatio,
      viewPixels.y / pixelRatio,
    )
  }

  override fun convertViewPointToCameraPoint(viewPoint: Point): Point {
    val matrix =
      cameraSpaceToViewPixelsMatrix
        ?: throw Error("Cannot convert view point to camera point - PreviewView isn't ready yet!")
    val inverted = Matrix()
    matrix.invert(inverted)
    val viewPixels =
      Point(
        viewPoint.x * pixelRatio,
        viewPoint.y * pixelRatio,
      )
    return inverted.convertPoint(viewPixels)
  }

  override fun convertScannedObjectCoordinatesToViewCoordinates(scannedObject: HybridScannedObjectSpec): HybridScannedObjectSpec {
    throw Error("Transforming Scanned Objects into View Coordinates is not supported on Android!")
  }

  @UiThread
  private fun connectPreviewOutput(previewOutput: HybridCameraPreviewOutputSpec) {
    // 1. Downcast
    val previewOutput = previewOutput as? NativePreviewOutput ?: throw Error("PreviewOutput is not of type `NativePreviewOutput`!")
    // 2. Set surfaceProvider on UI Thread
    previewOutput.setSurfaceProvider(previewView.surfaceProvider)
  }

  @UiThread
  private fun disconnectPreviewOutput(previewOutput: HybridCameraPreviewOutputSpec) {
    // 1. Downcast
    val previewOutput = previewOutput as? NativePreviewOutput ?: throw Error("PreviewOutput is not of type `NativePreviewOutput`!")
    // 2. Remove surfaceProvider on UI Thread
    previewOutput.removeSurfaceProvider(previewView.surfaceProvider)
  }

  override fun onChanged(value: PreviewView.StreamState) {
    val isPreviewing = value == PreviewView.StreamState.STREAMING
    updateCameraSpaceToViewPixelsMatrix()
    if (this.isPreviewing != isPreviewing) {
      if (isPreviewing) {
        Log.i(TAG, "PreviewView started!")
        onPreviewStarted?.invoke()
      } else {
        Log.i(TAG, "PreviewView stopped!")
        onPreviewStopped?.invoke()
      }
    }
    this.isPreviewing = isPreviewing
  }

  // This matrix maps CameraX sensor coordinates to Android view pixels.
  // It has to be updated when the PreviewView's layout changes,
  // we cannot access it directly from `convertCameraPointToViewPoint` each time
  // since it's accessible from the UI-Thread only.
  private fun updateCameraSpaceToViewPixelsMatrix() {
    val matrix =
      previewView.sensorToViewTransform
        ?: return
    this.cameraSpaceToViewPixelsMatrix = matrix
  }

  override fun onTouch(
    view: View,
    event: MotionEvent,
  ): Boolean {
    // Handle gestures
    for (controller in gestureControllers ?: emptyArray()) {
      if (controller is NativeGestureController) {
        val shouldReceiveTouches = controller.onTouchEvent(view, event)
        if (shouldReceiveTouches) return true
      }
    }

    // no handled gesture
    return false
  }

  private class PreviewViewContainer(
    context: Context,
    private val previewView: PreviewView,
  ) : NitroViewGroup(context) {
    private val clipRect = Rect()

    init {
      addView(previewView)
    }

    override fun onMeasure(
      widthMeasureSpec: Int,
      heightMeasureSpec: Int,
    ) {
      val state = tag as ViewState
      val density = resources.displayMetrics.density
      val width =
        if (MeasureSpec.getMode(widthMeasureSpec) == MeasureSpec.UNSPECIFIED) {
          (state.layoutFrame.width * density).roundToInt()
        } else {
          MeasureSpec.getSize(widthMeasureSpec)
        }
      val height =
        if (MeasureSpec.getMode(heightMeasureSpec) == MeasureSpec.UNSPECIFIED) {
          (state.layoutFrame.height * density).roundToInt()
        } else {
          MeasureSpec.getSize(heightMeasureSpec)
        }
      setMeasuredDimension(width, height)
      previewView.measure(
        MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
        MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
      )
    }

    override fun onLayout(
      changed: Boolean,
      l: Int,
      t: Int,
      r: Int,
      b: Int,
    ) {
      previewView.layout(0, 0, r - l, b - t)
      // PreviewView scales its surface beyond its own bounds for `cover` and relies on being clipped.
      clipRect.set(0, 0, r - l, b - t)
      previewView.clipBounds = clipRect
    }
  }

  companion object : HybridPreviewViewSpec.Companion {
    override fun constructor(): HybridPreviewView {
      val context = AndroidHost.context
      val previewView = PreviewView(context)
      val container = PreviewViewContainer(context, previewView)
      return HybridPreviewView(previewView, ViewState(container))
    }
  }
}
