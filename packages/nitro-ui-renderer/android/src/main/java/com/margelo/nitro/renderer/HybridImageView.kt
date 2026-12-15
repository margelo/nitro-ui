package com.margelo.nitro.renderer

import android.graphics.PorterDuff
import android.widget.ImageView

interface NativeImageView : NativeView {
  fun setLoadedImage(image: HybridImageSpec?)
}

class HybridImageView
private constructor(private val imageView: VisibleImageView, override val nativeState: ViewState) :
  HybridImageViewSpec(), ViewOperations by nativeState {
  private var loader: HybridImageLoaderSpec? = null
  private var loadedImage: HybridImageSpec? = null
  private var visible = false
  private var needsUpdate = false
  private var clearBeforeLoad = false

  init {
    nativeState.bind(this)
    imageView.scaleType = ImageView.ScaleType.CENTER_CROP
    imageView.onSizeChange = ::requestSizedImage
    imageView.onVisibility = { next ->
      visible = next
      val current = loader
      if (current != null) {
        if (next) current.requestImage(this) else current.dropImage(this)
      }
    }
  }

  private fun requestSizedImage() {
    val current = loader
    if (visible && decodeSize != ImageDecodeSize.ORIGINAL && resizeMode != ResizeMode.CENTER) current?.requestImage(this)
  }

  override var image: Variant_HybridImageSpec_HybridImageLoaderSpec? = null
    set(value) {
      if (field == value) return
      field = value
      needsUpdate = true
    }

  override var resizeMode: ResizeMode? = null
    set(value) {
      if (field == value) return
      field = value
      imageView.scaleType =
        when (value) {
          ResizeMode.CONTAIN -> ImageView.ScaleType.FIT_CENTER
          ResizeMode.CENTER -> ImageView.ScaleType.CENTER
          ResizeMode.STRETCH -> ImageView.ScaleType.FIT_XY
          ResizeMode.COVER,
          null -> ImageView.ScaleType.CENTER_CROP
        }
      if (loader != null && decodeSize != ImageDecodeSize.ORIGINAL) needsUpdate = true
    }

  override var decodeSize: ImageDecodeSize? = null
    set(value) {
      if (field == value) return
      field = value
      if (loader != null) needsUpdate = true
    }

  override var androidEnableHardwareBitmap: Boolean? = null
    set(value) {
      if (field == value) return
      field = value
      // The loader decodes again, into the other kind of memory.
      if (loader != null && decodeSize != ImageDecodeSize.ORIGINAL) needsUpdate = true
    }

  override var recyclingKey: String? = null
    set(value) {
      if (field == value) return
      field = value
      clearBeforeLoad = true
      needsUpdate = true
    }

  override fun setDropShadows(shadows: Array<DropShadowOptions>) {
    imageView.setDropShadows(shadows)
  }

  override fun setTintColor(color: Double?) {
    if (color == null) imageView.clearColorFilter()
    else imageView.setColorFilter(ViewState.colorToArgb(color), PorterDuff.Mode.SRC_IN)
  }

  override fun setLoadedImage(image: HybridImageSpec?) {
    if (image === loadedImage) return
    val drawable = image?.makeDrawable()
    imageView.setImageDrawable(drawable)
    loadedImage = image
  }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsUpdate == false) return
    needsUpdate = false
    updateNaturalSize()
    val previous = loader
    loader = null
    if (previous is HybridImageLoader) previous.cancelRequest(this)
    else previous?.dropImage(this)
    val clearOnMiss = previous != null || clearBeforeLoad
    clearBeforeLoad = false
    when (val source = image) {
      is Variant_HybridImageSpec_HybridImageLoaderSpec.First -> setLoadedImage(source.value)
      is Variant_HybridImageSpec_HybridImageLoaderSpec.Second -> {
        val next = source.value
        loader = next
        if (visible && next is HybridImageLoader) {
          next.requestImage(this, clearOnMiss)
        } else {
          if (clearOnMiss) setLoadedImage(null)
          if (visible) next.requestImage(this)
        }
      }
      null -> setLoadedImage(null)
    }
  }

  private fun updateNaturalSize() {
    val width: Double?
    val height: Double?
    when (val source = image) {
      is Variant_HybridImageSpec_HybridImageLoaderSpec.First -> {
        width = source.value.width
        height = source.value.height
      }
      is Variant_HybridImageSpec_HybridImageLoaderSpec.Second -> {
        width = source.value.width
        height = source.value.height
      }
      null -> {
        width = null
        height = null
      }
    }
    val isKnown = width != null && height != null
    val nextWidth = if (isKnown) width.toFloat() else 0f
    val nextHeight = if (isKnown) height.toFloat() else 0f
    if (imageView.naturalWidth == nextWidth && imageView.naturalHeight == nextHeight) return
    imageView.naturalWidth = nextWidth
    imageView.naturalHeight = nextHeight
    // A view with a fixed frame was never measured, so a new image leaves the layout as it is.
    if (imageView.sizesLayout == false) return
    imageView.sizesLayout = false
    nativeState.layoutNode.markDirty()
  }

  override fun dispose() {
    loader?.dropImage(this)
    loader = null
    image = null
    imageView.onSizeChange = null
    imageView.onVisibility = null
    setLoadedImage(null)
    super.dispose()
  }

  companion object : HybridImageViewSpec.Companion {
    override fun constructor(): HybridImageView {
      val view = VisibleImageView(AndroidHost.context)
      val state = ViewState(view, imageMeasure(view))
      return HybridImageView(view, state)
    }
  }
}
