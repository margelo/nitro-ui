package com.margelo.nitro.widgets

import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.text.format.DateFormat
import android.text.format.DateUtils
import android.util.TypedValue
import android.widget.RemoteViews
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.ColorFilter
import androidx.glance.GlanceModifier
import androidx.glance.GlanceTheme
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalContext
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.AndroidRemoteViews
import androidx.glance.appwidget.CheckBox
import androidx.glance.appwidget.LinearProgressIndicator
import androidx.glance.appwidget.Switch
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.ContentScale
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextDecoration
import androidx.glance.text.TextStyle
import androidx.glance.color.ColorProvider as DayNightColorProvider
import androidx.glance.unit.ColorProvider
import org.json.JSONArray
import org.json.JSONObject
import java.util.Date

// Translates the SwiftUI node table that widgets describe into Glance composables. Glance draws
// through RemoteViews, so some SwiftUI modifiers, such as shadows, borders and opacity, have no
// equivalent and are skipped. Progress rings, gauges and charts are drawn into bitmaps.

private enum class Axis { Vertical, Horizontal, Layered }

private class Tree(val kind: String, val nodes: JSONArray)

/** Draws an entry inside the widget's background, or the background alone while there is none. */
@Composable
internal fun NitroWidgetContent(
  kind: String,
  entry: NitroTimelineEntry?,
  background: String?,
  backgroundGradient: JSONObject? = null,
  contentMarginsDisabled: Boolean = false,
  isDark: Boolean = (LocalContext.current.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES,
) {
  val context = LocalContext.current
  var modifier = GlanceModifier.fillMaxSize()
  if (backgroundGradient == null) {
    modifier = modifier.background(background?.let { color(it) } ?: GlanceTheme.colors.widgetBackground)
  }
  entry?.url?.let { modifier = modifier.clickable(actionStartActivity(viewIntent(context, it))) }
  val contentPadding = if (contentMarginsDisabled) 0.dp else 16.dp
  if (backgroundGradient != null) {
    val gradientColors = resolveGradientColors(context.withNightMode(isDark), backgroundGradient)
    Box(modifier = modifier, contentAlignment = Alignment.Center) {
      Image(
        provider = ImageProvider(NitroDrawing.gradient(context, backgroundGradient, gradientColors)),
        contentDescription = null,
        modifier = GlanceModifier.fillMaxSize(),
        contentScale = ContentScale.FillBounds,
      )
      Box(modifier = GlanceModifier.fillMaxSize().padding(contentPadding), contentAlignment = Alignment.Center) {
        if (entry != null) Node(Tree(kind, entry.nodesFor(isDark)), entry.rootFor(isDark), null, Axis.Layered, null)
      }
    }
    return
  }
  Box(modifier = modifier.padding(contentPadding), contentAlignment = Alignment.Center) {
    if (entry != null) Node(Tree(kind, entry.nodesFor(isDark)), entry.rootFor(isDark), null, Axis.Layered, null)
  }
}

@Composable
private fun Node(tree: Tree, index: Int, foreground: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val node = tree.nodes.optJSONObject(index) ?: return
  val modifiers = node.optJSONObject("modifiers") ?: JSONObject()
  val color = modifiers.optStringOrNull("foregroundStyle")?.let { color(it) }
    ?: modifiers.optJSONObject("foregroundGradient")?.let { firstColor(it) }
    ?: foreground
  when {
    node.has("axis") -> StackNode(tree, node, modifiers, color, parent, weigh)
    node.has("text") -> TextNode(node.getString("text"), node, modifiers, color, parent, weigh)
    node.has("date") -> DateNode(node, modifiers, color, parent, weigh)
    node.has("systemName") -> SymbolNode(node, modifiers, color, parent, weigh)
    node.has("minLength") -> SpacerNode(node, parent, weigh)
    node.has("control") -> ControlNode(tree, node, modifiers, color, parent, weigh)
    node.has("shape") -> ShapeNode(node, modifiers, parent, weigh)
    node.has("progress") -> ProgressNode(node, modifiers, color, parent, weigh)
    node.has("bitmap") -> BitmapNode(node, modifiers, color, parent, weigh)
    node.has("chart") -> ChartNode(node, modifiers, color, parent, weigh)
  }
}

@Composable
private fun Children(tree: Tree, children: JSONArray, foreground: ColorProvider?, axis: Axis, spacing: Double, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  for (position in 0 until children.length()) {
    if (position > 0 && spacing > 0) {
      when (axis) {
        Axis.Vertical -> Spacer(GlanceModifier.height(spacing.dp))
        Axis.Horizontal -> Spacer(GlanceModifier.width(spacing.dp))
        Axis.Layered -> Unit
      }
    }
    Node(tree, children.getInt(position), foreground, axis, weigh)
  }
}

@Composable
private fun StackNode(tree: Tree, node: JSONObject, modifiers: JSONObject, foreground: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val children = node.optJSONArray("children") ?: JSONArray()
  // SwiftUI's default spacing between stacked views.
  val spacing = node.optDoubleOrNull("spacing") ?: 8.0
  val alignment = node.optString("alignment", "center")
  val frameAlignment = modifiers.optJSONObject("frame")?.optStringOrNull("alignment") ?: "center"
  val gradient = modifiers.optJSONObject("backgroundGradient")
  val modifier = layout(modifiers, parent, weigh)
  // A gradient is drawn as a stretched bitmap behind the content.
  if (gradient != null) {
    val context = LocalContext.current
    val gradientColors = resolveGradientColors(context, gradient)
    Box(modifier = modifier) {
      Image(ImageProvider(NitroDrawing.gradient(context, gradient, gradientColors)), null, GlanceModifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
      Box(modifier = GlanceModifier.fillMaxSize().padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp), contentAlignment = boxAlignment(frameAlignment)) {
        StackContent(tree, node, children, foreground, spacing, alignment, frameAlignment, GlanceModifier)
      }
    }
    return
  }
  StackContent(tree, node, children, foreground, spacing, alignment, frameAlignment, modifier.padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp))
}

@Composable
private fun StackContent(tree: Tree, node: JSONObject, children: JSONArray, foreground: ColorProvider?, spacing: Double, alignment: String, frameAlignment: String, modifier: GlanceModifier) {
  when (node.getString("axis")) {
    "vertical" -> if (node.optBoolean("scrollable")) {
      LazyColumn(modifier = modifier, horizontalAlignment = horizontalAlignment(alignment)) {
        for (position in 0 until children.length()) {
          val childIndex = children.getInt(position)
          item {
            Column(modifier = GlanceModifier.fillMaxWidth()) {
              if (position > 0 && spacing > 0) Spacer(GlanceModifier.height(spacing.dp))
              Node(tree, childIndex, foreground, Axis.Vertical, null)
            }
          }
        }
      }
    } else {
      Column(modifier = modifier, verticalAlignment = verticalAlignment(frameAlignment), horizontalAlignment = horizontalAlignment(alignment)) {
        val weigh: (GlanceModifier) -> GlanceModifier = { it.defaultWeight() }
        Children(tree, children, foreground, Axis.Vertical, spacing, weigh)
      }
    }
    "horizontal" -> Row(modifier = modifier, horizontalAlignment = horizontalAlignment(frameAlignment), verticalAlignment = verticalAlignment(alignment)) {
      val weigh: (GlanceModifier) -> GlanceModifier = { it.defaultWeight() }
      Children(tree, children, foreground, Axis.Horizontal, spacing, weigh)
    }
    else -> Box(modifier = modifier, contentAlignment = boxAlignment(alignment)) {
      Children(tree, children, foreground, Axis.Layered, 0.0, null)
    }
  }
}

@Composable
private fun DateNode(node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  if (node.optString("dateStyle") == "timer") {
    val layoutId = context.resources.getIdentifier("nitro_widget_chronometer", "layout", context.packageName)
    val viewId = context.resources.getIdentifier("nitro_chronometer", "id", context.packageName)
    if (layoutId != 0 && viewId != 0) {
      val target = node.getDouble("date").toLong()
      val now = System.currentTimeMillis()
      val base = SystemClock.elapsedRealtime() + (target - now)
      val font = node.optJSONObject("font") ?: JSONObject()
      val textColor = (color ?: GlanceTheme.colors.onSurface).getColor(context).toArgb()
      val views = RemoteViews(context.packageName, layoutId).apply {
        setChronometer(viewId, base, null, true)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
          setChronometerCountDown(viewId, target > now)
        }
        setTextViewTextSize(viewId, TypedValue.COMPLEX_UNIT_SP, fontSize(font).toFloat())
        setTextColor(viewId, textColor)
      }
      AndroidRemoteViews(
        remoteViews = views,
        modifier = layout(modifiers, parent, weigh).padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp),
      )
      return
    }
  }
  TextNode(formatDate(context, node), node, modifiers, color, parent, weigh)
}

@Composable
private fun TextNode(text: String, node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val font = node.optJSONObject("font") ?: JSONObject()
  val style = TextStyle(
    color = color ?: GlanceTheme.colors.onSurface,
    fontSize = fontSize(font).sp,
    fontWeight = fontWeight(font),
    textDecoration = if (node.optBoolean("strikethrough")) TextDecoration.LineThrough else null,
  )
  val maxLines = node.optDoubleOrNull("lineLimit")?.toInt() ?: Int.MAX_VALUE
  Text(text = text, modifier = layout(modifiers, parent, weigh).padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp), style = style, maxLines = maxLines)
}

@Composable
private fun SymbolNode(node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  val name = node.getString("systemName").removePrefix("android-drawable:")
  val resource = context.resources.getIdentifier(name, "drawable", context.packageName)
  if (resource == 0) return
  val size = node.optJSONObject("font")?.optDoubleOrNull("size") ?: 16.0
  val frame = modifiers.optJSONObject("frame")
  var modifier = layout(modifiers, parent, weigh)
  if (frame?.optDoubleOrNull("width") == null && !(frame != null && frame.has("maxWidth") && frame.isNull("maxWidth"))) {
    modifier = modifier.width(size.dp)
  }
  if (frame?.optDoubleOrNull("height") == null && !(frame != null && frame.has("maxHeight") && frame.isNull("maxHeight"))) {
    modifier = modifier.height(size.dp)
  }
  Image(
    provider = ImageProvider(resource),
    contentDescription = null,
    modifier = modifier.padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp),
    colorFilter = ColorFilter.tint(color ?: GlanceTheme.colors.onSurface),
  )
}

@Composable
private fun SpacerNode(node: JSONObject, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val length = node.optDouble("minLength", 0.0)
  if (weigh != null) {
    Spacer(weigh(GlanceModifier))
    return
  }
  when (parent) {
    Axis.Vertical -> Spacer(GlanceModifier.height(length.dp))
    Axis.Horizontal -> Spacer(GlanceModifier.width(length.dp))
    Axis.Layered -> Unit
  }
}

@Composable
private fun ControlNode(tree: Tree, node: JSONObject, modifiers: JSONObject, foreground: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  val children = node.optJSONArray("children") ?: JSONArray()
  val modifier = layout(modifiers, parent, weigh).padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp)
  val action = node.optStringOrNull("action")
  when (node.getString("control")) {
    "link" -> {
      val url = node.optStringOrNull("url")
      val clickable = if (url == null) modifier else modifier.clickable(actionStartActivity(viewIntent(context, url)))
      Column(modifier = clickable) { Children(tree, children, foreground, Axis.Vertical, 8.0, null) }
    }
    "button" -> {
      val clickable = if (action == null) modifier else modifier.clickable(actionRunCallback<NitroActionCallback>(actionParameters(tree.kind, action, null)))
      Column(modifier = clickable) { Children(tree, children, foreground, Axis.Vertical, 8.0, null) }
    }
    else -> {
      val isOn = node.optBoolean("isOn")
      val toggleAction = action?.let { actionRunCallback<NitroActionCallback>(actionParameters(tree.kind, it, !isOn)) }
      val style = node.optStringOrNull("toggleStyle")
      Row(modifier = modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        if (style == "checkbox") {
          CheckBox(
            checked = isOn,
            onCheckedChange = toggleAction,
            text = "",
          )
          Column(modifier = GlanceModifier.defaultWeight()) { Children(tree, children, foreground, Axis.Vertical, 8.0, null) }
        } else {
          Column(modifier = GlanceModifier.defaultWeight()) { Children(tree, children, foreground, Axis.Vertical, 8.0, null) }
          Switch(
            checked = isOn,
            onCheckedChange = toggleAction,
            text = "",
          )
        }
      }
    }
  }
}

@Composable
private fun ShapeNode(node: JSONObject, modifiers: JSONObject, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val shape = node.getString("shape")
  val fill = node.optStringOrNull("fill")?.let { color(it) }
    ?: node.optJSONObject("fillGradient")?.let { firstColor(it) }
    ?: node.optStringOrNull("stroke")?.let { color(it) }
    ?: GlanceTheme.colors.onSurface
  if (shape == "divider") {
    val divider = if (parent == Axis.Horizontal) GlanceModifier.width(1.dp).fillMaxHeight() else GlanceModifier.height(1.dp).fillMaxWidth()
    Box(modifier = divider.background(modifiers.optStringOrNull("foregroundStyle")?.let { color(it) } ?: GlanceTheme.colors.outline)) {}
    return
  }
  // Without a frame, SwiftUI shapes fill the space they get.
  var modifier = layout(modifiers, parent, weigh)
  if (!modifiers.has("frame")) {
    modifier = weigh?.invoke(modifier) ?: modifier.fillMaxSize()
  }
  modifier = when (shape) {
    "roundedRectangle" -> modifier.cornerRadius((node.optDoubleOrNull("cornerRadius") ?: 0.0).dp)
    "capsule", "circle", "ellipse" -> modifier.cornerRadius(999.dp)
    else -> modifier
  }
  Box(modifier = modifier.padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp).background(fill)) {}
}

@Composable
private fun ProgressNode(node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  val fraction = progressFraction(node)
  val tint = node.optStringOrNull("tint")?.let { color(it) } ?: color ?: GlanceTheme.colors.primary
  val label = node.optStringOrNull("label")
  val modifier = layout(modifiers, parent, weigh).padding((modifiers.optDoubleOrNull("padding") ?: 0.0).dp)
  if (node.getString("progress") == "linear") {
    Column(modifier = modifier.fillMaxWidth()) {
      LinearProgressIndicator(progress = fraction, modifier = GlanceModifier.fillMaxWidth(), color = tint, backgroundColor = GlanceTheme.colors.surfaceVariant)
      if (label != null) Text(text = label, style = TextStyle(color = GlanceTheme.colors.onSurfaceVariant, fontSize = 12.sp))
    }
    return
  }
  val size = modifiers.optJSONObject("frame")?.optDoubleOrNull("width") ?: 44.0
  val ring = NitroDrawing.ring(context, fraction, tint.getColor(context), GlanceTheme.colors.surfaceVariant.getColor(context), size)
  Box(modifier = modifier.size(size.dp), contentAlignment = Alignment.Center) {
    Image(ImageProvider(ring), null, GlanceModifier.fillMaxSize())
    if (label != null) Text(text = label, style = TextStyle(color = GlanceTheme.colors.onSurface, fontSize = (size / 3.5).sp, fontWeight = FontWeight.Medium), maxLines = 1)
  }
}

@Composable
private fun BitmapNode(node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  val path = node.getString("path")
  val isFile = node.getString("bitmap") == "file"
  val bitmap = runCatching { decodeSampledBitmap(context, path, isFile, maxDimension = 512) }.getOrNull() ?: return
  Image(
    provider = ImageProvider(bitmap),
    contentDescription = null,
    modifier = layout(modifiers, parent, weigh),
    contentScale = if (node.optStringOrNull("contentMode") == "fill") ContentScale.Crop else ContentScale.Fit,
    colorFilter = if (node.optBoolean("template")) ColorFilter.tint(color ?: GlanceTheme.colors.onSurface) else null,
  )
}

private fun decodeSampledBitmap(context: Context, path: String, isFile: Boolean, maxDimension: Int): android.graphics.Bitmap? {
  val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
  if (isFile) {
    BitmapFactory.decodeFile(path, bounds)
  } else {
    context.assets.open(path).use { BitmapFactory.decodeStream(it, null, bounds) }
  }
  var sampleSize = 1
  if (bounds.outWidth > maxDimension || bounds.outHeight > maxDimension) {
    while ((bounds.outWidth / sampleSize) > maxDimension || (bounds.outHeight / sampleSize) > maxDimension) {
      sampleSize *= 2
    }
  }
  val options = BitmapFactory.Options().apply { inSampleSize = sampleSize }
  return if (isFile) {
    BitmapFactory.decodeFile(path, options)
  } else {
    context.assets.open(path).use { BitmapFactory.decodeStream(it, null, options) }
  }
}

@Composable
private fun ChartNode(node: JSONObject, modifiers: JSONObject, color: ColorProvider?, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?) {
  val context = LocalContext.current
  val frame = modifiers.optJSONObject("frame")
  val width = frame?.optDoubleOrNull("width") ?: 160.0
  val height = frame?.optDoubleOrNull("height") ?: 80.0
  val tint = node.optStringOrNull("color")?.let { color(it) } ?: color ?: GlanceTheme.colors.primary
  val chart = NitroDrawing.chart(context, node.getString("chart"), node.getJSONArray("points"), tint.getColor(context), width, height)
  Image(ImageProvider(chart), null, layout(modifiers, parent, weigh), contentScale = ContentScale.FillBounds)
}

/** Size and background from SwiftUI's frame and background modifiers. Padding goes inside, after this. */
@Composable
private fun layout(modifiers: JSONObject, parent: Axis, weigh: ((GlanceModifier) -> GlanceModifier)?): GlanceModifier {
  var modifier: GlanceModifier = GlanceModifier
  val frame = modifiers.optJSONObject("frame")
  if (frame != null) {
    frame.optDoubleOrNull("width")?.let { modifier = modifier.width(it.dp) }
    frame.optDoubleOrNull("height")?.let { modifier = modifier.height(it.dp) }
    // JSON has no Infinity, so a maximum of Infinity arrives as null: fill the available space.
    val fillsWidth = frame.has("maxWidth") && frame.isNull("maxWidth")
    val fillsHeight = frame.has("maxHeight") && frame.isNull("maxHeight")
    if (fillsWidth) modifier = if (parent == Axis.Horizontal && weigh != null) weigh(modifier) else modifier.fillMaxWidth()
    if (fillsHeight) modifier = if (parent == Axis.Vertical && weigh != null && !(fillsWidth && parent == Axis.Horizontal)) weigh(modifier) else modifier.fillMaxHeight()
  }
  modifiers.optDoubleOrNull("cornerRadius")?.let { modifier = modifier.cornerRadius(it.dp) }
  modifiers.optStringOrNull("background")?.let { modifier = modifier.background(color(it)) }
  return modifier
}

private fun progressFraction(node: JSONObject): Float {
  val start = node.optDoubleOrNull("startDate")
  val end = node.optDoubleOrNull("endDate")
  if (start != null && end != null && end > start) {
    return ((System.currentTimeMillis() - start) / (end - start)).coerceIn(0.0, 1.0).toFloat()
  }
  val total = node.optDoubleOrNull("total") ?: 1.0
  val value = node.optDoubleOrNull("value") ?: 0.0
  return if (total <= 0) 0f else (value / total).coerceIn(0.0, 1.0).toFloat()
}

// Text keeps its last rendered value until the next timeline entry, since RemoteViews can't count.
private fun formatDate(context: Context, node: JSONObject): String {
  val date = node.getDouble("date").toLong()
  val now = System.currentTimeMillis()
  return when (node.optString("dateStyle")) {
    "time" -> DateFormat.getTimeFormat(context).format(Date(date))
    "date" -> DateFormat.getMediumDateFormat(context).format(Date(date))
    "timer" -> DateUtils.formatElapsedTime(Math.abs(date - now) / 1000)
    else -> DateUtils.getRelativeTimeSpanString(date, now, DateUtils.MINUTE_IN_MILLIS).toString()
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

private fun fontWeight(font: JSONObject): FontWeight {
  val weight = font.optStringOrNull("weight") ?: if (font.optString("style") == "headline") "semibold" else "regular"
  return when (weight) {
    "semibold", "bold", "heavy", "black" -> FontWeight.Bold
    "medium" -> FontWeight.Medium
    else -> FontWeight.Normal
  }
}

private fun horizontalAlignment(alignment: String): Alignment.Horizontal = when {
  alignment.contains("eading", ignoreCase = true) -> Alignment.Start
  alignment.contains("railing", ignoreCase = true) -> Alignment.End
  else -> Alignment.CenterHorizontally
}

private fun verticalAlignment(alignment: String): Alignment.Vertical = when {
  alignment.startsWith("top") -> Alignment.Top
  alignment.startsWith("bottom") -> Alignment.Bottom
  else -> Alignment.CenterVertically
}

private fun boxAlignment(alignment: String): Alignment = Alignment(horizontalAlignment(alignment), verticalAlignment(alignment))

private fun actionParameters(kind: String, action: String, value: Boolean?) =
  if (value == null) actionParametersOf(NitroGlanceKeys.kind to kind, NitroGlanceKeys.action to action)
  else actionParametersOf(NitroGlanceKeys.kind to kind, NitroGlanceKeys.action to action, NitroGlanceKeys.value to value)

private fun viewIntent(context: Context, url: String): Intent {
  val uri = Uri.parse(url)
  val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
  val appScheme = NitroWidgetStore.urlScheme(context)
  if (appScheme != null && uri.scheme?.equals(appScheme, ignoreCase = true) == true) {
    intent.setPackage(context.packageName)
  }
  return intent
}

@Composable
private fun firstColor(gradient: JSONObject): ColorProvider? =
  gradient.optJSONArray("colors")?.optString(0)?.takeIf { it.isNotEmpty() }?.let { color(it) }

@Composable
private fun resolveGradientColors(context: Context, gradient: JSONObject): IntArray {
  val names = gradient.optJSONArray("colors") ?: JSONArray()
  return IntArray(names.length()) { index ->
    color(names.getString(index)).getColor(context).toArgb()
  }
}

/** A widget color: `#RRGGBB`, `#RRGGBBAA`, `dynamic:<light>|<dark>`, or a semantic / Material You dynamic color token. */
@Composable
private fun color(name: String): ColorProvider {
  val pair = NitroColors.splitDynamic(name)
  if (pair != null) {
    val (lightName, darkName) = pair
    val lightHex = NitroColors.parse(lightName)
    val darkHex = NitroColors.parse(darkName)
    if (lightHex != null && darkHex != null) {
      return DayNightColorProvider(day = Color(lightHex), night = Color(darkHex))
    }
    val context = LocalContext.current
    val dayContext = context.withNightMode(false)
    val nightContext = context.withNightMode(true)
    return DayNightColorProvider(
      day = staticColor(lightName).getColor(dayContext),
      night = staticColor(darkName).getColor(nightContext),
    )
  }
  return staticColor(name)
}

@Composable
private fun staticColor(name: String): ColorProvider {
  NitroColors.parse(name)?.let { return ColorProvider(Color(it)) }
  val colors = GlanceTheme.colors
  return when (name) {
    "primary" -> colors.onSurface
    "onPrimary" -> colors.onPrimary
    "secondary" -> colors.onSurfaceVariant
    "onSecondary" -> colors.onSecondary
    "tertiary" -> colors.tertiary
    "accent" -> colors.primary
    "background" -> colors.widgetBackground
    "onBackground" -> colors.onBackground
    "surface" -> colors.surface
    "onSurface" -> colors.onSurface
    "surfaceVariant" -> colors.surfaceVariant
    "onSurfaceVariant" -> colors.onSurfaceVariant
    "primaryContainer" -> colors.primaryContainer
    "onPrimaryContainer" -> colors.onPrimaryContainer
    "secondaryContainer" -> colors.secondaryContainer
    "onSecondaryContainer" -> colors.onSecondaryContainer
    "tertiaryContainer" -> colors.tertiaryContainer
    "onTertiaryContainer" -> colors.onTertiaryContainer
    "outline" -> colors.outline
    "inverseSurface" -> colors.inverseSurface
    "inverseOnSurface" -> colors.inverseOnSurface
    "error" -> colors.error
    "onError" -> colors.onError
    else -> ColorProvider(Color(NitroColors.named(name)))
  }
}

private fun Context.withNightMode(night: Boolean): Context {
  val config = Configuration(resources.configuration)
  config.uiMode = (config.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv()) or
    if (night) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO
  return createConfigurationContext(config)
}
