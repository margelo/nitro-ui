package com.margelo.nitro.renderer

import android.graphics.Color
import android.graphics.Typeface
import android.text.SpannableString
import android.text.Spanned
import android.text.TextUtils
import android.util.TypedValue
import android.view.View as AndroidView
import android.widget.TextView
import kotlin.math.ceil

class HybridLabel
private constructor(private val label: TextView, override val nativeState: ViewState) :
  HybridLabelSpec(), NativeView, ViewOperations by nativeState, ActivityAttachment {
  init {
    nativeState.bind(this)
    AndroidHost.register(this)
  }

  override fun onActivityAttached(activity: androidx.fragment.app.FragmentActivity) {
    val metrics = label.resources.displayMetrics
    val size = fontSize.toFloat()
    val pixels = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size, metrics)
    updateLineHeight()
    if (label.textSize == pixels) return
    label.setTextSize(TypedValue.COMPLEX_UNIT_PX, pixels)
    nativeState.layoutNode.markDirty()
  }

  override fun onActivityDetached() {}

  override var color: Double = 0x000000ff.toDouble()
    set(value) {
      val nativeColor = ViewState.colorToArgb(value)
      field = value
      label.setTextColor(nativeColor)
    }

  override var fontSize: Double = 17.0
    set(value) {
      require(value.isFinite() && value > 0) { "fontSize must be positive and finite." }
      field = value
      label.textSize = value.toFloat()
      nativeState.layoutNode.markDirty()
    }

  private var needsFontUpdate = false

  override var fontWeight: FontWeight = FontWeight.REGULAR
    set(value) {
      field = value
      needsFontUpdate = true
    }

  override var font: String? = null
    set(value) {
      field = value
      needsFontUpdate = true
    }

  override var lineHeight: Double? = null
    set(value) {
      if (value != null) {
        require(value.isFinite() && value > 0) { "lineHeight must be positive and finite." }
      }
      field = value
      updateLineHeight()
    }

  private val defaultTextAlignment = label.textAlignment

  override var textAlign: TextAlignment? = null
    set(value) {
      field = value
      label.textAlignment = when (value) {
        TextAlignment.START -> AndroidView.TEXT_ALIGNMENT_VIEW_START
        TextAlignment.CENTER -> AndroidView.TEXT_ALIGNMENT_CENTER
        TextAlignment.END -> AndroidView.TEXT_ALIGNMENT_VIEW_END
        null -> defaultTextAlignment
      }
    }

  override var numberOfLines: Double = 0.0
    set(value) {
      require(value.isFinite() && value >= 0 && value <= Int.MAX_VALUE && value % 1 == 0.0) {
        "numberOfLines must be a nonnegative integer."
      }
      field = value
      label.maxLines = if (value == 0.0) Int.MAX_VALUE else value.toInt()
      nativeState.layoutNode.markDirty()
    }

  override var ellipsizeMode: EllipsizeMode = EllipsizeMode.TAIL
    set(value) {
      field = value
      label.ellipsize = if (value == EllipsizeMode.TAIL) TextUtils.TruncateAt.END else null
      nativeState.layoutNode.markDirty()
    }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsFontUpdate) {
      applyFont()
      needsFontUpdate = false
      nativeState.layoutNode.markDirty()
    }
  }

  private fun applyFont() {
    val asset = font
    if (asset != null) {
      label.typeface = AssetFonts.load(asset)
      return
    }
    if (fontWeight == FontWeight.REGULAR) {
      label.typeface = Typeface.DEFAULT
      return
    }
    check(android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
      "Non-regular system font weights require Android 9 or later."
    }
    val weight = when (fontWeight) {
      FontWeight.REGULAR -> 400
      FontWeight.MEDIUM -> 500
      FontWeight.SEMIBOLD -> 600
      FontWeight.BOLD -> 700
    }
    label.typeface = Typeface.create(Typeface.DEFAULT, weight, false)
  }

  private var heightSpan: TextLineHeightSpan? = null

  private fun updateLineHeight() {
    val height = lineHeight
    val pixels = if (height == null) null else {
      val metrics = label.resources.displayMetrics
      val scaled = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, height.toFloat(), metrics)
      ceil(scaled).toInt()
    }
    if (heightSpan?.pixels == pixels) return
    heightSpan = pixels?.let(::TextLineHeightSpan)
    setContent(text)
    nativeState.layoutNode.markDirty()
  }

  private fun setContent(value: String?) {
    val span = heightSpan
    if (value == null || span == null) {
      label.text = value
      return
    }
    val content = SpannableString(value)
    content.setSpan(span, 0, content.length, Spanned.SPAN_INCLUSIVE_INCLUSIVE)
    label.text = content
  }

  override var text: String?
    get() = label.text?.toString()
    set(value) {
      if (label.text?.toString() == value) return
      setContent(value)
      nativeState.layoutNode.markDirty()
    }

  companion object : HybridLabelSpec.Companion {
    override fun constructor(): HybridLabel {
      val label = TextView(AndroidHost.context)
      label.setTextColor(Color.BLACK)
      label.textSize = 17f
      label.includeFontPadding = false
      label.ellipsize = TextUtils.TruncateAt.END
      val measure = textMeasure(label)
      val state = ViewState(label, measure)
      return HybridLabel(label, state)
    }
  }
}
