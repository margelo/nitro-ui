package com.margelo.nitro.renderer

import android.widget.ImageView

interface NativeImageView : NativeView {
  fun setLoadedImage(image: HybridImageSpec?)
}

class HybridImageView
private constructor(private val imageView: VisibleImageView, override val nativeState: ViewState) :
  HybridImageViewSpec(), NativeImageView, ViewOperations by nativeState {
  private var loader: HybridImageLoaderSpec? = null
  private var visible = false
  private var needsUpdate = false
  private var clearBeforeLoad = false

  init {
    nativeState.bind(this)
    imageView.scaleType = ImageView.ScaleType.CENTER_CROP
    imageView.onVisibility = { next ->
      visible = next
      val current = loader
      if (current != null) {
        if (next) current.requestImage(this) else current.dropImage(this)
      }
    }
  }

  override var image: Variant_HybridImageSpec_HybridImageLoaderSpec? = null
    set(value) {
      if (field == value) return
      field = value
      needsUpdate = true
    }

  override var resizeMode: ResizeMode? = null
    set(value) {
      field = value
      imageView.scaleType =
        when (value) {
          ResizeMode.CONTAIN -> ImageView.ScaleType.FIT_CENTER
          ResizeMode.CENTER -> ImageView.ScaleType.CENTER
          ResizeMode.STRETCH -> ImageView.ScaleType.FIT_XY
          ResizeMode.COVER,
          null -> ImageView.ScaleType.CENTER_CROP
        }
    }

  override var recyclingKey: String? = null
    set(value) {
      if (field == value) return
      field = value
      clearBeforeLoad = true
      needsUpdate = true
    }

  override fun setLoadedImage(image: HybridImageSpec?) {
    if (image == null) imageView.setImageDrawable(null)
    else {
      require(image is NativeImage) { "Expected an Android native image." }
      val drawable = image.makeDrawable()
      imageView.setImageDrawable(drawable)
    }
  }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsUpdate == false) return
    needsUpdate = false
    val previous = loader
    loader = null
    previous?.dropImage(this)
    if (clearBeforeLoad) {
      imageView.setImageDrawable(null)
      clearBeforeLoad = false
    }
    when (val source = image) {
      is Variant_HybridImageSpec_HybridImageLoaderSpec.First -> setLoadedImage(source.value)
      is Variant_HybridImageSpec_HybridImageLoaderSpec.Second -> {
        loader = source.value
        if (visible) source.value.requestImage(this)
      }
      null -> imageView.setImageDrawable(null)
    }
  }

  override fun dispose() {
    loader?.dropImage(this)
    loader = null
    image = null
    imageView.onVisibility = null
    imageView.setImageDrawable(null)
    super.dispose()
  }

  companion object : HybridImageViewSpec.Companion {
    override fun constructor(): HybridImageView {
      val view = VisibleImageView(AndroidHost.context)
      val state = ViewState(view)
      return HybridImageView(view, state)
    }
  }
}
