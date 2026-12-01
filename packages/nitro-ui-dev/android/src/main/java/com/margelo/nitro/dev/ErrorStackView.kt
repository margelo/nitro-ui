package com.margelo.nitro.dev

import android.animation.ValueAnimator
import android.content.Context
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.animation.AccelerateDecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

internal class ErrorStackView(context: Context, private val style: DevStyle) : LinearLayout(context) {
  init {
    orientation = VERTICAL
  }

  fun update(frames: List<ErrorStackFrame>) {
    removeAllViews()
    val title = TextView(context)
    title.text = "Call Stack"
    style.text(title, DevStyle.HEADLINE, style.label, medium = true)
    add(title)
    for (frame in frames) if (frame.internal == false) add(row(frame))
    val framework = frames.filter { it.internal }
    if (framework.isNotEmpty()) {
      val rows = LinearLayout(context)
      rows.orientation = VERTICAL
      rows.alpha = 0f
      for ((index, frame) in framework.withIndex()) {
        val params = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
        if (index > 0) params.topMargin = style.px(8f)
        rows.addView(row(frame), params)
      }
      val container = FrameLayout(context)
      container.clipChildren = true
      container.addView(rows, FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT))

      val toggle = LinearLayout(context)
      toggle.orientation = HORIZONTAL
      toggle.gravity = Gravity.CENTER_VERTICAL
      toggle.setPadding(0, style.px(6f), 0, style.px(6f))
      val chevron = ImageView(context)
      chevron.setImageDrawable(DevIcon.CHEVRON_RIGHT.drawable(style.px(14f), style.secondaryLabel))
      toggle.addView(chevron, LayoutParams(style.px(12f), style.px(14f)))
      val label = TextView(context)
      label.text = "Framework frames (${framework.size})"
      style.text(label, DevStyle.FOOTNOTE, style.secondaryLabel)
      val labelParams = LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
      labelParams.marginStart = style.px(6f)
      toggle.addView(label, labelParams)
      toggle.setOnClickListener { toggleFrameworkRows(rows, container, chevron) }
      add(toggle)
      addView(container, spaced(0))
    }
    if (frames.isEmpty()) {
      val empty = TextView(context)
      empty.text = "No call stack available."
      style.text(empty, DevStyle.SUBHEADLINE, style.secondaryLabel)
      add(empty)
    }
  }

  private fun toggleFrameworkRows(rows: View, container: View, chevron: View) {
    val expanded = container.height == 0
    rows.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED))
    val rowsHeight = rows.measuredHeight
    val animator = ValueAnimator.ofFloat(if (expanded) 0f else 1f, if (expanded) 1f else 0f)
    animator.duration = 220
    animator.interpolator = AccelerateDecelerateInterpolator()
    animator.addUpdateListener { update ->
      val progress = update.animatedValue as Float
      container.layoutParams.height = (rowsHeight * progress).toInt()
      container.requestLayout()
      rows.alpha = progress
      chevron.rotation = 90f * progress
    }
    animator.start()
  }

  private fun row(frame: ErrorStackFrame): View {
    val row = LinearLayout(context)
    row.orientation = VERTICAL
    row.background = style.rounded(style.fill, 12f)
    row.setPadding(style.px(12f), style.px(10f), style.px(12f), style.px(10f))
    val name = TextView(context)
    name.text = frame.name
    style.text(name, DevStyle.SUBHEADLINE, style.label)
    val location = TextView(context)
    location.text = "${frame.file}:${frame.line}:${frame.column}"
    style.text(location, DevStyle.CAPTION, style.secondaryLabel)
    for (text in listOf(name, location)) {
      text.isSingleLine = true
      text.ellipsize = TextUtils.TruncateAt.MIDDLE
    }
    row.addView(name)
    val locationParams = LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
    locationParams.topMargin = style.px(4f)
    row.addView(location, locationParams)
    val editorLocation = frame.editorLocation
    if (editorLocation != null) row.setOnClickListener { ErrorEditor.open(editorLocation) }
    return row
  }

  private fun add(view: View) {
    addView(view, spaced(LayoutParams.WRAP_CONTENT))
  }

  private fun spaced(height: Int): LayoutParams {
    val params = LayoutParams(LayoutParams.MATCH_PARENT, height)
    if (childCount > 0) params.topMargin = style.px(8f)
    return params
  }
}
