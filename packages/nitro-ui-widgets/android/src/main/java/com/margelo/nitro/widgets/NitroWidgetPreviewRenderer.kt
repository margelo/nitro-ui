package com.margelo.nitro.widgets

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.SystemClock
import android.text.TextUtils
import android.text.format.DateFormat
import android.text.format.DateUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Chronometer
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import androidx.compose.ui.graphics.Color as ComposeColor
import com.google.android.material.checkbox.MaterialCheckBox
import com.google.android.material.materialswitch.MaterialSwitch
import org.json.JSONArray
import org.json.JSONObject
import java.util.Date

/**
 * Renders the flattened SwiftUI/Glance node JSON tree as interactive native Android Views inside the
 * dev menu's fullscreen Widget Preview sheet.
 */
internal object NitroWidgetPreviewRenderer {
  private enum class Axis { Vertical, Horizontal, Layered }

  data class Callbacks(
    val interactive: Boolean,
    val onButton: (encodedAction: String) -> Unit,
    val onToggle: (encodedAction: String, nextValue: Boolean) -> Unit,
    val onLink: (url: String) -> Unit,
  )

  fun render(
    context: Context,
    treeJson: String,
    background: String?,
    backgroundGradient: JSONObject?,
    contentMarginsDisabled: Boolean,
    redacted: Boolean,
    darkTheme: Boolean,
    isLockScreenFamily: Boolean,
    callbacks: Callbacks,
  ): View {
    val rootContainer = FrameLayout(context)
    val density = context.resources.displayMetrics.density
    fun dp(value: Double): Int = (value * density + 0.5).toInt()

    // Background layer
    if (isLockScreenFamily) {
      rootContainer.setBackgroundColor(Color.argb(32, 255, 255, 255))
    } else if (backgroundGradient != null) {
      val resolved = resolveGradientColors(backgroundGradient, darkTheme)
      val bitmap = NitroDrawing.gradient(context, backgroundGradient, resolved)
      rootContainer.background = BitmapDrawable(context.resources, bitmap)
    } else {
      val bg = background?.let { resolveColor(it, darkTheme) }
        ?: if (darkTheme) Color.parseColor("#1C1C1E") else Color.WHITE
      rootContainer.setBackgroundColor(bg)
    }

    val paddingDp = if (contentMarginsDisabled) 0.0 else if (isLockScreenFamily) 4.0 else 16.0
    val pad = dp(paddingDp)
    rootContainer.setPadding(pad, pad, pad, pad)

    val parsed = runCatching { JSONObject(treeJson) }.getOrNull() ?: return rootContainer
    val nodes = parsed.optJSONArray("nodes") ?: return rootContainer
    val rootIndex = parsed.optInt("root", -1)
    if (rootIndex < 0 || rootIndex >= nodes.length()) return rootContainer

    val defaultForeground = if (isLockScreenFamily || darkTheme) Color.WHITE else Color.parseColor("#111827")
    val content = buildNode(
      context = context,
      nodes = nodes,
      index = rootIndex,
      foreground = defaultForeground,
      parent = Axis.Layered,
      darkTheme = darkTheme,
      redacted = redacted,
      callbacks = callbacks,
    )
    if (content != null) {
      rootContainer.addView(
        content,
        FrameLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT,
          Gravity.CENTER,
        ),
      )
    }
    return rootContainer
  }

  private fun buildNode(
    context: Context,
    nodes: JSONArray,
    index: Int,
    foreground: Int,
    parent: Axis,
    darkTheme: Boolean,
    redacted: Boolean,
    callbacks: Callbacks,
  ): View? {
    val node = nodes.optJSONObject(index) ?: return null
    val modifiers = node.optJSONObject("modifiers") ?: JSONObject()
    val color = modifiers.optStringOrNull("foregroundStyle")?.let { resolveColor(it, darkTheme) }
      ?: modifiers.optJSONObject("foregroundGradient")?.optJSONArray("colors")?.optString(0)?.takeIf { it.isNotEmpty() }?.let { resolveColor(it, darkTheme) }
      ?: foreground

    val view: View = when {
      node.has("axis") -> buildStack(context, nodes, node, modifiers, color, darkTheme, redacted, callbacks)
      node.has("text") -> buildText(context, node.getString("text"), node, color, redacted)
      node.has("date") -> buildDate(context, node, color, redacted)
      node.has("systemName") -> buildSymbol(context, node, color, darkTheme, redacted)
      node.has("minLength") -> buildSpacer(context, node, parent)
      node.has("control") -> buildControl(context, nodes, node, color, darkTheme, redacted, callbacks)
      node.has("shape") -> buildShape(context, node, modifiers, color, parent, darkTheme)
      node.has("progress") -> buildProgress(context, node, modifiers, color, darkTheme)
      node.has("bitmap") -> buildBitmap(context, node, color, redacted)
      node.has("chart") -> buildChart(context, node, modifiers, color, darkTheme)
      else -> return null
    }

    applyModifiers(context, view, node, modifiers, parent, darkTheme)
    return view
  }

  private fun buildStack(
    context: Context,
    nodes: JSONArray,
    node: JSONObject,
    modifiers: JSONObject,
    foreground: Int,
    darkTheme: Boolean,
    redacted: Boolean,
    callbacks: Callbacks,
  ): View {
    val children = node.optJSONArray("children") ?: JSONArray()
    val spacing = node.optDoubleOrNull("spacing") ?: 8.0
    val alignment = node.optString("alignment", "center")
    val frameAlignment = modifiers.optJSONObject("frame")?.optStringOrNull("alignment") ?: "center"
    val density = context.resources.displayMetrics.density
    val spacingPx = (spacing * density + 0.5).toInt()

    return when (node.getString("axis")) {
      "vertical" -> {
        val column = LinearLayout(context).apply {
          orientation = LinearLayout.VERTICAL
          gravity = horizontalGravity(alignment) or verticalGravity(frameAlignment)
        }
        addChildren(context, column, nodes, children, foreground, Axis.Vertical, spacingPx, darkTheme, redacted, callbacks)
        if (node.optBoolean("scrollable")) {
          ScrollView(context).apply {
            isVerticalScrollBarEnabled = false
            addView(column, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
          }
        } else {
          column
        }
      }
      "horizontal" -> {
        val row = LinearLayout(context).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = verticalGravity(alignment) or horizontalGravity(frameAlignment)
        }
        addChildren(context, row, nodes, children, foreground, Axis.Horizontal, spacingPx, darkTheme, redacted, callbacks)
        row
      }
      else -> {
        val box = FrameLayout(context)
        val childGravity = horizontalGravity(alignment) or verticalGravity(alignment)
        for (i in 0 until children.length()) {
          val child = buildNode(context, nodes, children.getInt(i), foreground, Axis.Layered, darkTheme, redacted, callbacks) ?: continue
          val lp = (child.layoutParams as? FrameLayout.LayoutParams)
            ?: FrameLayout.LayoutParams(
              child.layoutParams?.width ?: ViewGroup.LayoutParams.WRAP_CONTENT,
              child.layoutParams?.height ?: ViewGroup.LayoutParams.WRAP_CONTENT,
            )
          lp.gravity = childGravity
          box.addView(child, lp)
        }
        box
      }
    }
  }

  private fun addChildren(
    context: Context,
    container: LinearLayout,
    nodes: JSONArray,
    children: JSONArray,
    foreground: Int,
    axis: Axis,
    spacingPx: Int,
    darkTheme: Boolean,
    redacted: Boolean,
    callbacks: Callbacks,
  ) {
    var added = 0
    for (i in 0 until children.length()) {
      val child = buildNode(context, nodes, children.getInt(i), foreground, axis, darkTheme, redacted, callbacks) ?: continue
      if (added > 0 && spacingPx > 0) {
        val gap = View(context)
        val gapParams = if (axis == Axis.Vertical) {
          LinearLayout.LayoutParams(0, spacingPx)
        } else {
          LinearLayout.LayoutParams(spacingPx, 0)
        }
        container.addView(gap, gapParams)
      }
      container.addView(child)
      added += 1
    }
  }

  private fun buildText(context: Context, text: String, node: JSONObject, color: Int, redacted: Boolean): View {
    val font = node.optJSONObject("font") ?: JSONObject()
    val tv = TextView(context)
    tv.text = text
    tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSize(font).toFloat())
    val weight = font.optStringOrNull("weight") ?: if (font.optString("style") == "headline") "semibold" else "regular"
    val isBold = weight in listOf("semibold", "bold", "heavy", "black")
    val isMono = font.optStringOrNull("design") == "monospaced"
    tv.typeface = when {
      isMono && isBold -> Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
      isMono -> Typeface.MONOSPACE
      isBold -> Typeface.DEFAULT_BOLD
      else -> Typeface.DEFAULT
    }
    if (node.optBoolean("strikethrough")) {
      tv.paintFlags = tv.paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
    }
    node.optDoubleOrNull("lineLimit")?.toInt()?.takeIf { it > 0 }?.let {
      tv.maxLines = it
      tv.ellipsize = TextUtils.TruncateAt.END
    }
    if (redacted) {
      tv.setTextColor(Color.TRANSPARENT)
      val placeholder = GradientDrawable().apply {
        setColor(Color.argb(64, Color.red(color), Color.green(color), Color.blue(color)))
        cornerRadius = 6f * context.resources.displayMetrics.density
      }
      tv.background = placeholder
    } else {
      tv.setTextColor(color)
    }
    return tv
  }

  private fun buildDate(context: Context, node: JSONObject, color: Int, redacted: Boolean): View {
    val target = node.getDouble("date").toLong()
    val now = System.currentTimeMillis()
    if (node.optString("dateStyle") == "timer" && !redacted) {
      val font = node.optJSONObject("font") ?: JSONObject()
      return Chronometer(context).apply {
        base = SystemClock.elapsedRealtime() + (target - now)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
          isCountDown = target > now
        }
        setTextSize(TypedValue.COMPLEX_UNIT_SP, fontSize(font).toFloat())
        setTextColor(color)
        start()
      }
    }
    val formatted = when (node.optString("dateStyle")) {
      "time" -> DateFormat.getTimeFormat(context).format(Date(target))
      "date" -> DateFormat.getMediumDateFormat(context).format(Date(target))
      "timer" -> DateUtils.formatElapsedTime(Math.abs(target - now) / 1000)
      else -> DateUtils.getRelativeTimeSpanString(target, now, DateUtils.MINUTE_IN_MILLIS).toString()
    }
    return buildText(context, formatted, node, color, redacted)
  }

  private fun buildSymbol(context: Context, node: JSONObject, color: Int, darkTheme: Boolean, redacted: Boolean): View {
    val name = node.getString("systemName").removePrefix("android-drawable:")
    val resource = context.resources.getIdentifier(name, "drawable", context.packageName)
    val sizeDp = node.optJSONObject("font")?.optDoubleOrNull("size") ?: 16.0
    val px = (sizeDp * context.resources.displayMetrics.density + 0.5).toInt()
    val iv = ImageView(context).apply {
      scaleType = ImageView.ScaleType.FIT_CENTER
      layoutParams = LinearLayout.LayoutParams(px, px)
    }
    if (resource != 0 && !redacted) {
      iv.setImageResource(resource)
      iv.setColorFilter(color, PorterDuff.Mode.SRC_IN)
    } else {
      iv.background = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(Color.argb(64, Color.red(color), Color.green(color), Color.blue(color)))
      }
    }
    return iv
  }

  private fun buildSpacer(context: Context, node: JSONObject, parent: Axis): View {
    val minLength = node.optDouble("minLength", 0.0)
    val minPx = (minLength * context.resources.displayMetrics.density + 0.5).toInt()
    val spacer = View(context)
    spacer.layoutParams = when (parent) {
      Axis.Vertical -> LinearLayout.LayoutParams(0, minPx, 1f)
      Axis.Horizontal -> LinearLayout.LayoutParams(minPx, 0, 1f)
      Axis.Layered -> FrameLayout.LayoutParams(minPx, minPx)
    }
    return spacer
  }

  private fun buildControl(
    context: Context,
    nodes: JSONArray,
    node: JSONObject,
    foreground: Int,
    darkTheme: Boolean,
    redacted: Boolean,
    callbacks: Callbacks,
  ): View {
    val children = node.optJSONArray("children") ?: JSONArray()
    val kind = node.getString("control")
    val action = node.optStringOrNull("action")
    val spacingPx = (4.0 * context.resources.displayMetrics.density + 0.5).toInt()

    return when (kind) {
      "link" -> {
        val box = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
        addChildren(context, box, nodes, children, foreground, Axis.Vertical, spacingPx, darkTheme, redacted, callbacks)
        val url = node.optStringOrNull("url")
        if (callbacks.interactive && url != null) {
          box.isClickable = true
          box.setOnClickListener { callbacks.onLink(url) }
        }
        box
      }
      "button" -> {
        val box = LinearLayout(context).apply {
          orientation = LinearLayout.VERTICAL
          gravity = Gravity.CENTER
        }
        addChildren(context, box, nodes, children, foreground, Axis.Vertical, spacingPx, darkTheme, redacted, callbacks)
        if (callbacks.interactive && action != null) {
          box.isClickable = true
          box.setOnClickListener { callbacks.onButton(action) }
        }
        box
      }
      else -> {
        val isOn = node.optBoolean("isOn")
        val style = node.optStringOrNull("toggleStyle")
        val row = LinearLayout(context).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
        }
        val labelContainer = LinearLayout(context).apply {
          orientation = LinearLayout.VERTICAL
        }
        addChildren(context, labelContainer, nodes, children, foreground, Axis.Vertical, spacingPx, darkTheme, redacted, callbacks)
        if (style == "checkbox") {
          val checkbox = MaterialCheckBox(context).apply {
            isChecked = isOn
            isEnabled = callbacks.interactive
            minWidth = 0
            minHeight = 0
            setOnCheckedChangeListener { _, checked ->
              if (callbacks.interactive && action != null && checked != isOn) {
                callbacks.onToggle(action, checked)
              }
            }
          }
          row.addView(checkbox, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
          row.addView(labelContainer, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        } else {
          row.addView(labelContainer, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
          val toggle = MaterialSwitch(context).apply {
            isChecked = isOn
            isEnabled = callbacks.interactive
            setOnCheckedChangeListener { _, checked ->
              if (callbacks.interactive && action != null && checked != isOn) {
                callbacks.onToggle(action, checked)
              }
            }
          }
          row.addView(toggle, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        }
        row
      }
    }
  }

  private fun buildShape(
    context: Context,
    node: JSONObject,
    modifiers: JSONObject,
    foreground: Int,
    parent: Axis,
    darkTheme: Boolean,
  ): View {
    val shape = node.getString("shape")
    val density = context.resources.displayMetrics.density
    if (shape == "divider") {
      val line = View(context)
      line.setBackgroundColor(
        modifiers.optStringOrNull("foregroundStyle")?.let { resolveColor(it, darkTheme) }
          ?: if (darkTheme) Color.argb(64, 255, 255, 255) else Color.argb(40, 0, 0, 0),
      )
      val thickness = (1.0 * density).toInt().coerceAtLeast(1)
      line.layoutParams = if (parent == Axis.Horizontal) {
        LinearLayout.LayoutParams(thickness, ViewGroup.LayoutParams.MATCH_PARENT)
      } else {
        LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, thickness)
      }
      return line
    }
    val fill = node.optStringOrNull("fill")?.let { resolveColor(it, darkTheme) }
      ?: node.optJSONObject("fillGradient")?.optJSONArray("colors")?.optString(0)?.takeIf { it.isNotEmpty() }?.let { resolveColor(it, darkTheme) }
      ?: foreground
    val stroke = node.optStringOrNull("stroke")?.let { resolveColor(it, darkTheme) }
    val drawable = GradientDrawable().apply {
      when (shape) {
        "circle", "ellipse" -> this.shape = GradientDrawable.OVAL
        "capsule" -> cornerRadius = 999f * density
        "roundedRectangle" -> cornerRadius = (node.optDoubleOrNull("cornerRadius") ?: 0.0).toFloat() * density
      }
      if (stroke != null) {
        setColor(Color.TRANSPARENT)
        setStroke(((node.optDoubleOrNull("lineWidth") ?: 1.0) * density).toInt().coerceAtLeast(1), stroke)
      } else {
        setColor(fill)
      }
    }
    return View(context).apply { background = drawable }
  }

  private fun buildProgress(
    context: Context,
    node: JSONObject,
    modifiers: JSONObject,
    foreground: Int,
    darkTheme: Boolean,
  ): View {
    val start = node.optDoubleOrNull("startDate")
    val end = node.optDoubleOrNull("endDate")
    val fraction = if (start != null && end != null && end > start) {
      ((System.currentTimeMillis() - start) / (end - start)).coerceIn(0.0, 1.0).toFloat()
    } else {
      val total = node.optDoubleOrNull("total") ?: 1.0
      val value = node.optDoubleOrNull("value") ?: 0.0
      if (total <= 0) 0f else (value / total).coerceIn(0.0, 1.0).toFloat()
    }
    val tint = node.optStringOrNull("tint")?.let { resolveColor(it, darkTheme) } ?: foreground
    val track = if (darkTheme) Color.argb(64, 255, 255, 255) else Color.argb(38, 0, 0, 0)
    val label = node.optStringOrNull("label")

    if (node.getString("progress") == "linear") {
      val column = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
      val bar = ProgressBar(context, null, android.R.attr.progressBarStyleHorizontal).apply {
        max = 1000
        progress = (fraction * 1000).toInt()
        progressTintList = ColorStateList.valueOf(tint)
        progressBackgroundTintList = ColorStateList.valueOf(track)
      }
      column.addView(bar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      if (label != null) {
        column.addView(TextView(context).apply {
          text = label
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
          setTextColor(if (darkTheme) Color.parseColor("#9CA3AF") else Color.parseColor("#4B5563"))
        })
      }
      return column
    }

    val sizeDp = modifiers.optJSONObject("frame")?.optDoubleOrNull("width") ?: 44.0
    val px = (sizeDp * context.resources.displayMetrics.density + 0.5).toInt()
    val ring = NitroDrawing.ring(context, fraction, ComposeColor(tint), ComposeColor(track), sizeDp)
    val container = FrameLayout(context)
    container.layoutParams = LinearLayout.LayoutParams(px, px)
    container.addView(
      ImageView(context).apply {
        setImageBitmap(ring)
        scaleType = ImageView.ScaleType.FIT_CENTER
      },
      FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
    )
    if (label != null) {
      container.addView(
        TextView(context).apply {
          text = label
          setTextSize(TypedValue.COMPLEX_UNIT_SP, (sizeDp / 3.6).toFloat())
          setTextColor(foreground)
          gravity = Gravity.CENTER
          maxLines = 1
        },
        FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER),
      )
    }
    return container
  }

  private fun buildBitmap(context: Context, node: JSONObject, foreground: Int, redacted: Boolean): View {
    val path = node.getString("path")
    val isFile = node.getString("bitmap") == "file"
    val iv = ImageView(context).apply {
      scaleType = if (node.optStringOrNull("contentMode") == "fill") ImageView.ScaleType.CENTER_CROP else ImageView.ScaleType.FIT_CENTER
    }
    if (redacted) {
      iv.setBackgroundColor(Color.argb(48, Color.red(foreground), Color.green(foreground), Color.blue(foreground)))
      return iv
    }
    val bitmap = runCatching {
      if (isFile) BitmapFactory.decodeFile(path)
      else context.assets.open(path).use { BitmapFactory.decodeStream(it) }
    }.getOrNull()
    if (bitmap != null) {
      iv.setImageBitmap(bitmap)
      if (node.optBoolean("template")) {
        iv.setColorFilter(foreground, PorterDuff.Mode.SRC_IN)
      }
    }
    return iv
  }

  private fun buildChart(
    context: Context,
    node: JSONObject,
    modifiers: JSONObject,
    foreground: Int,
    darkTheme: Boolean,
  ): View {
    val frame = modifiers.optJSONObject("frame")
    val width = frame?.optDoubleOrNull("width") ?: 160.0
    val height = frame?.optDoubleOrNull("height") ?: 80.0
    val tint = node.optStringOrNull("color")?.let { resolveColor(it, darkTheme) } ?: foreground
    val bitmap = NitroDrawing.chart(context, node.getString("chart"), node.getJSONArray("points"), ComposeColor(tint), width, height)
    val density = context.resources.displayMetrics.density
    return ImageView(context).apply {
      setImageBitmap(bitmap)
      scaleType = ImageView.ScaleType.FIT_XY
      layoutParams = LinearLayout.LayoutParams((width * density + 0.5).toInt(), (height * density + 0.5).toInt())
    }
  }

  private fun applyModifiers(
    context: Context,
    view: View,
    node: JSONObject,
    modifiers: JSONObject,
    parent: Axis,
    darkTheme: Boolean,
  ) {
    val density = context.resources.displayMetrics.density
    fun dp(value: Double): Int = (value * density + 0.5).toInt()

    modifiers.optDoubleOrNull("padding")?.let { p ->
      val px = dp(p)
      view.setPadding(px, px, px, px)
    }

    val existing = view.layoutParams
    var width = existing?.width ?: ViewGroup.LayoutParams.WRAP_CONTENT
    var height = existing?.height ?: ViewGroup.LayoutParams.WRAP_CONTENT
    var weight = (existing as? LinearLayout.LayoutParams)?.weight ?: 0f

    val frame = modifiers.optJSONObject("frame")
    if (frame != null) {
      frame.optDoubleOrNull("width")?.let { width = dp(it) }
      frame.optDoubleOrNull("height")?.let { height = dp(it) }
      val fillsWidth = frame.has("maxWidth") && frame.isNull("maxWidth")
      val fillsHeight = frame.has("maxHeight") && frame.isNull("maxHeight")
      if (fillsWidth) {
        if (parent == Axis.Horizontal) {
          width = 0
          weight = 1f
        } else {
          width = ViewGroup.LayoutParams.MATCH_PARENT
        }
      }
      if (fillsHeight) {
        if (parent == Axis.Vertical) {
          height = 0
          weight = 1f
        } else {
          height = ViewGroup.LayoutParams.MATCH_PARENT
        }
      }
    }

    view.layoutParams = when (parent) {
      Axis.Vertical, Axis.Horizontal -> LinearLayout.LayoutParams(width, height, weight)
      Axis.Layered -> FrameLayout.LayoutParams(width, height)
    }

    val radius = (modifiers.optDoubleOrNull("cornerRadius") ?: 0.0).toFloat() * density
    val bgColor = modifiers.optStringOrNull("background")?.let { resolveColor(it, darkTheme) }
    val bgGradient = modifiers.optJSONObject("backgroundGradient")
    val border = modifiers.optJSONObject("border")

    if (bgGradient != null) {
      val resolved = resolveGradientColors(bgGradient, darkTheme)
      view.background = BitmapDrawable(context.resources, NitroDrawing.gradient(context, bgGradient, resolved))
      if (radius > 0f) {
        view.clipToOutline = true
        view.outlineProvider = object : android.view.ViewOutlineProvider() {
          override fun getOutline(v: View, outline: android.graphics.Outline) {
            outline.setRoundRect(0, 0, v.width, v.height, radius)
          }
        }
      }
    } else if (bgColor != null || border != null) {
      val drawable = GradientDrawable().apply {
        setColor(bgColor ?: Color.TRANSPARENT)
        if (radius > 0f) cornerRadius = radius
        if (border != null) {
          val strokeColor = resolveColor(border.optString("color"), darkTheme)
          val strokeWidth = dp(border.optDouble("width", 1.0)).coerceAtLeast(1)
          setStroke(strokeWidth, strokeColor)
        }
      }
      view.background = drawable
    } else if (radius > 0f && !node.has("shape")) {
      view.clipToOutline = true
      view.outlineProvider = object : android.view.ViewOutlineProvider() {
        override fun getOutline(v: View, outline: android.graphics.Outline) {
          outline.setRoundRect(0, 0, v.width, v.height, radius)
        }
      }
    }

    modifiers.optDoubleOrNull("opacity")?.let { view.alpha = it.toFloat().coerceIn(0f, 1f) }
    modifiers.optDoubleOrNull("rotation")?.let { view.rotation = it.toFloat() }
    modifiers.optJSONObject("offset")?.let { offset ->
      view.translationX = (offset.optDouble("x", 0.0) * density).toFloat()
      view.translationY = (offset.optDouble("y", 0.0) * density).toFloat()
    }
  }

  private fun fontSize(font: JSONObject): Double {
    font.optDoubleOrNull("size")?.let { return it }
    return when (font.optString("style", "body")) {
      "largeTitle" -> 34.0
      "title" -> 28.0
      "title2" -> 22.0
      "title3" -> 20.0
      "headline", "body" -> 17.0
      "callout" -> 16.0
      "subheadline" -> 15.0
      "footnote" -> 13.0
      "caption" -> 12.0
      "caption2" -> 11.0
      else -> 17.0
    }
  }

  private fun horizontalGravity(alignment: String): Int = when {
    alignment.contains("eading", ignoreCase = true) -> Gravity.START
    alignment.contains("railing", ignoreCase = true) -> Gravity.END
    else -> Gravity.CENTER_HORIZONTAL
  }

  private fun verticalGravity(alignment: String): Int = when {
    alignment.startsWith("top") -> Gravity.TOP
    alignment.startsWith("bottom") -> Gravity.BOTTOM
    else -> Gravity.CENTER_VERTICAL
  }

  private fun resolveGradientColors(gradient: JSONObject, darkTheme: Boolean): IntArray {
    val names = gradient.optJSONArray("colors") ?: JSONArray()
    return IntArray(names.length()) { index -> resolveColor(names.getString(index), darkTheme) }
  }

  private fun resolveColor(name: String, darkTheme: Boolean): Int {
    NitroColors.splitDynamic(name)?.let { (light, dark) ->
      return resolveStaticColor(if (darkTheme) dark else light, darkTheme)
    }
    return resolveStaticColor(name, darkTheme)
  }

  private fun resolveStaticColor(name: String, darkTheme: Boolean): Int {
    NitroColors.parse(name)?.let { return it }
    return when (name) {
      "primary", "onBackground", "onSurface", "onSecondaryContainer", "onTertiaryContainer" ->
        if (darkTheme) Color.WHITE else Color.parseColor("#111827")
      "secondary", "onSurfaceVariant" ->
        if (darkTheme) Color.parseColor("#A1A1AA") else Color.parseColor("#6B7280")
      "tertiary" ->
        if (darkTheme) Color.parseColor("#71717A") else Color.parseColor("#9CA3AF")
      "background" ->
        if (darkTheme) Color.parseColor("#1C1C1E") else Color.WHITE
      "surface" ->
        if (darkTheme) Color.parseColor("#2C2C2E") else Color.parseColor("#F3F4F6")
      "surfaceVariant" ->
        if (darkTheme) Color.parseColor("#3A3A3C") else Color.parseColor("#E5E7EB")
      "accent", "onPrimaryContainer" ->
        if (darkTheme) Color.parseColor("#818CF8") else Color.parseColor("#4F46E5")
      "primaryContainer" ->
        if (darkTheme) Color.parseColor("#312E81") else Color.parseColor("#E0E7FF")
      "secondaryContainer" ->
        if (darkTheme) Color.parseColor("#27272A") else Color.parseColor("#F4F4F5")
      "tertiaryContainer" ->
        if (darkTheme) Color.parseColor("#3F3F46") else Color.parseColor("#E4E4E7")
      "outline" ->
        if (darkTheme) Color.parseColor("#52525B") else Color.parseColor("#D4D4D8")
      "inverseSurface" ->
        if (darkTheme) Color.WHITE else Color.parseColor("#18181B")
      "inverseOnSurface" ->
        if (darkTheme) Color.parseColor("#18181B") else Color.WHITE
      "onPrimary", "onSecondary", "onError" -> Color.WHITE
      "error" -> Color.parseColor("#EF4444")
      else -> NitroColors.named(name)
    }
  }
}
