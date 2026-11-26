package com.margelo.nitro.renderer

import android.net.Uri
import android.graphics.Color
import android.graphics.Typeface
import android.text.method.ArrowKeyMovementMethod
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextPaint
import android.text.TextUtils
import android.text.method.LinkMovementMethod
import android.text.style.ForegroundColorSpan
import android.text.style.UnderlineSpan
import android.text.style.URLSpan
import android.view.View
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.callOnUI
import android.util.TypedValue
import android.widget.TextView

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
    if (label.textSize == pixels) return
    label.setTextSize(TypedValue.COMPLEX_UNIT_PX, pixels)
    applyLineHeight()
    nativeState.yogaNode.markDirty()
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
      nativeState.yogaNode.markDirty()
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
      applyLineHeight()
      nativeState.yogaNode.markDirty()
    }

  override var numberOfLines: Double = 0.0
    set(value) {
      require(value.isFinite() && value >= 0 && value <= Int.MAX_VALUE && value % 1 == 0.0) {
        "numberOfLines must be a nonnegative integer."
      }
      field = value
      label.maxLines = if (value == 0.0) Int.MAX_VALUE else value.toInt()
      nativeState.yogaNode.markDirty()
    }

  override var ellipsizeMode: EllipsizeMode = EllipsizeMode.TAIL
    set(value) {
      field = value
      label.ellipsize = if (value == EllipsizeMode.TAIL) TextUtils.TruncateAt.END else null
      nativeState.yogaNode.markDirty()
    }

  override fun afterUpdate() {
    nativeState.afterUpdate()
    if (needsFontUpdate) {
      applyFont()
      needsFontUpdate = false
      nativeState.yogaNode.markDirty()
    }
    applyLineHeight()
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

  private fun applyLineHeight() {
    val height = lineHeight
    if (height == null) {
      label.setLineSpacing(0f, 1f)
    } else {
      val metrics = label.resources.displayMetrics
      val size = height.toFloat()
      val pixels = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size, metrics)
      val intrinsicHeight = label.paint.fontMetricsInt
      val spacing = pixels - (intrinsicHeight.descent - intrinsicHeight.ascent)
      label.setLineSpacing(spacing, 1f)
    }
  }

  private var onLinkPress: Callback<(Double) -> Unit>? = null

  override fun setOnLinkPress(handler: Callback<(Double) -> Unit>?) {
    onLinkPress = handler
  }

  override var selectable: Boolean
    get() = label.isTextSelectable
    set(value) {
      if (value == selectable) return
      label.setTextIsSelectable(value)
      val parts = spans
      if (parts != null) updateSpans(parts)
    }

  override var text: String? = null
    set(value) {
      if (field == value) return
      field = value
      if (spans == null) label.text = value
      nativeState.yogaNode.markDirty()
    }

  override var spans: Array<LabelSpan>? = null
    set(value) {
      field = value
      if (value == null) {
        label.movementMethod = if (selectable) ArrowKeyMovementMethod.getInstance() else null
        label.text = text
      } else {
        updateSpans(value)
      }
      nativeState.yogaNode.markDirty()
    }

  private fun updateSpans(parts: Array<LabelSpan>) {
    val result = SpannableStringBuilder()
    var interactive = false
    for ((index, part) in parts.withIndex()) {
      if (part.text.isEmpty()) continue
      val start = result.length
      result.append(part.text)
      val end = result.length
      val flags = Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
      val href = part.href
      val color = part.color?.let(ViewState::colorToArgb)
      if (href != null) {
        val uri = Uri.parse(href)
        require(uri.isAbsolute) { "Text span href must be an absolute URL." }
        interactive = true
        val link = object : URLSpan(href) {
          override fun onClick(widget: View) {
            val handler = onLinkPress
            if (handler == null) {
              super.onClick(widget)
            } else {
              val spanIndex = index.toDouble()
              handler.callOnUI(spanIndex)
            }
          }

          override fun updateDrawState(paint: TextPaint) {
            if (color != null) paint.color = color
            paint.isUnderlineText = part.underline == true
          }
        }
        result.setSpan(link, start, end, flags)
      } else {
        if (color != null) {
          val foreground = ForegroundColorSpan(color)
          result.setSpan(foreground, start, end, flags)
        }
        if (part.underline == true) {
          val decoration = UnderlineSpan()
          result.setSpan(decoration, start, end, flags)
        }
      }
    }
    label.movementMethod = when {
      interactive -> LinkMovementMethod.getInstance()
      selectable -> ArrowKeyMovementMethod.getInstance()
      else -> null
    }
    label.text = result
  }

  companion object : HybridLabelSpec.Companion {
    override fun constructor(): HybridLabel {
      val label = TextView(AndroidHost.context)
      label.setTextColor(Color.BLACK)
      label.textSize = 17f
      label.includeFontPadding = false
      label.ellipsize = TextUtils.TruncateAt.END
      val node = measuredTextNode(label)
      val state = ViewState(label, node)
      return HybridLabel(label, state)
    }
  }
}
