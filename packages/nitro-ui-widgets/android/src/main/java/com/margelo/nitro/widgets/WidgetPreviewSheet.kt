package com.margelo.nitro.widgets

import android.content.Intent
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.transition.AutoTransition
import android.transition.TransitionManager
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.Menu
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.PagerSnapHelper
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.materialswitch.MaterialSwitch
import com.google.android.material.shape.CornerFamily
import com.google.android.material.shape.MaterialShapeDrawable
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.ActivityAttachment
import com.margelo.nitro.renderer.AndroidHost
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.roundToInt

private typealias AndroidPreviewRenderFn = (
  kind: String,
  family: String,
  mode: String,
  colorScheme: String,
  entryIndex: Int,
  configurationJson: String,
  environmentJson: String,
) -> Promise<AndroidWidgetPreviewRenderResult>

private typealias AndroidPreviewActionFn = (kind: String, encodedAction: String, value: Boolean?) -> Promise<String>

/**
 * Fullscreen interactive Android widget preview sheet opened from the dev menu or CLI (`w`).
 * Mirrors NitroUI's `DevStyle` / `ErrorSheet` aesthetic with a Gallery -> Quiet Stage -> Parameters flow.
 */
internal object AndroidWidgetPreviewSheet : ActivityAttachment {
  private enum class Screen { GALLERY, STAGE, LOG }
  private enum class StatusTone { NEUTRAL, SUCCESS, ERROR }

  private data class ParameterOption(val value: String, val title: String)
  private data class ParameterSpec(
    val name: String,
    val title: String,
    val type: String,
    val defaultValue: String?,
    val options: List<ParameterOption>,
  )
  private data class RecommendationSpec(val description: String, val configuration: Map<String, String>)
  private data class WidgetSpec(
    val kind: String,
    val displayName: String,
    val description: String,
    val families: List<String>,
    val background: String?,
    val backgroundGradient: JSONObject?,
    val contentMarginsDisabled: Boolean,
    val parameters: List<ParameterSpec>,
    val recommendations: List<RecommendationSpec>,
  )
  private data class EventEntry(
    val timestamp: String,
    val title: String,
    val detail: String?,
    val url: String?,
    val isError: Boolean,
  )
  private data class StatusFlash(val id: Int, val text: String, val tone: StatusTone, val url: String?)

  /** Monochrome dev-tooling tokens matching `packages/nitro-ui-dev`'s `DevStyle`. */
  private class Palette(activity: FragmentActivity) {
    private val metrics = activity.resources.displayMetrics
    val isDark =
      (activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

    val background = if (isDark) Color.BLACK else Color.WHITE
    val canvas = if (isDark) Color.BLACK else Color.rgb(242, 242, 247)
    val groupBg = if (isDark) Color.rgb(41, 41, 41) else Color.WHITE
    val lockMat = if (isDark) Color.rgb(44, 44, 46) else Color.rgb(229, 229, 234)
    val text = if (isDark) Color.rgb(230, 230, 230) else Color.rgb(46, 46, 46)
    val secondary = if (isDark) Color.argb(153, 235, 235, 245) else Color.argb(153, 60, 60, 67)
    val tertiary = if (isDark) Color.argb(76, 235, 235, 245) else Color.argb(76, 60, 60, 67)
    val separator = if (isDark) Color.argb(128, 84, 84, 88) else Color.argb(31, 60, 60, 67)
    val fill = if (isDark) Color.argb(61, 118, 118, 128) else Color.argb(31, 118, 118, 128)
    val glass = if (isDark) Color.argb(46, 255, 255, 255) else Color.argb(204, 255, 255, 255)
    val glassBorder = if (isDark) Color.argb(36, 255, 255, 255) else Color.argb(18, 0, 0, 0)
    val cardStroke = if (isDark) Color.argb(24, 255, 255, 255) else Color.argb(18, 0, 0, 0)
    val green = if (isDark) Color.rgb(48, 209, 88) else Color.rgb(52, 199, 89)
    val pink = if (isDark) Color.rgb(255, 55, 95) else Color.rgb(255, 45, 85)

    fun dp(value: Float): Float = value * metrics.density
    fun px(value: Float): Int = dp(value).roundToInt()
    val hairline: Int get() = maxOf(1, px(0.5f))

    fun rounded(color: Int, radiusDp: Float, border: Int? = null): GradientDrawable =
      GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(radiusDp)
        if (border != null) setStroke(hairline, border)
      }
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var dialog: BottomSheetDialog? = null
  private var currentActivity: FragmentActivity? = null
  private var renderFn: AndroidPreviewRenderFn? = null
  private var actionFn: AndroidPreviewActionFn? = null
  private var onCloseFn: (() -> Unit)? = null

  private var widgets: List<WidgetSpec> = emptyList()
  private var screen: Screen = Screen.GALLERY
  private var showParameters: Boolean = false
  private var selectedKind: String = ""
  private var selectedFamilyIndex: Int = 0
  private var mode: String = "timeline"
  private var appearance: String = "system"
  private var layoutDirection: String = "ltr"
  private var entryIndex: Int = 0
  private val configurations = mutableMapOf<String, MutableMap<String, String>>()
  private val expandedArrays = mutableSetOf<String>()
  private val rendered = mutableMapOf<String, AndroidWidgetPreviewRenderResult>()
  private val renderTokens = mutableMapOf<String, Int>()
  private val events = mutableListOf<EventEntry>()
  private var statusFlash: StatusFlash? = null
  private var statusFlashSeq = 0
  private var hotReloadBadge = false

  // Live view references inside the open sheet
  private var rootContainer: LinearLayout? = null
  private var screenContainer: FrameLayout? = null
  private var stagePageContainer: LinearLayout? = null
  private var stageOptionsButton: TextView? = null
  private var stageToolbarContainer: LinearLayout? = null
  private var paramsDrawerContainer: LinearLayout? = null
  private var carouselAdapter: FamilyCarouselAdapter? = null
  private var carouselRecycler: RecyclerView? = null
  private var statusRowContainer: LinearLayout? = null
  private var prevSizeButton: TextView? = null
  private var nextSizeButton: TextView? = null
  private var appearToolbarButton: TextView? = null
  private var placeholderToolbarButton: TextView? = null
  private var paramResetButton: TextView? = null
  private val galleryTileSlots = mutableMapOf<String, FrameLayout>()
  private var galleryTileSideDp: Float = 156f

  val isOpen: Boolean get() = dialog?.isShowing == true

  fun open(
    widgetsJson: String,
    render: AndroidPreviewRenderFn,
    performAction: AndroidPreviewActionFn,
    onClose: () -> Unit,
  ) {
    mainHandler.post {
      renderFn = render
      actionFn = performAction
      onCloseFn = onClose
      val parsed = parseWidgets(widgetsJson)
      if (isOpen) {
        applyWidgets(parsed, isHotReload = false)
        return@post
      }
      val activity = runCatching { AndroidHost.activity }.getOrNull() ?: return@post
      if (!activity.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED)) return@post
      AndroidHost.register(this)
      currentActivity = activity
      widgets = parsed
      screen = if (parsed.size > 1) Screen.GALLERY else Screen.STAGE
      if (widgets.none { it.kind == selectedKind }) {
        selectedKind = widgets.firstOrNull()?.kind ?: ""
        selectedFamilyIndex = 0
        entryIndex = 0
      }
      rendered.clear()
      showDialog(activity)
      refreshVisible()
    }
  }

  fun update(widgetsJson: String) {
    mainHandler.post {
      if (!isOpen) return@post
      applyWidgets(parseWidgets(widgetsJson), isHotReload = true)
    }
  }

  fun close() {
    mainHandler.post {
      val current = dialog ?: return@post
      dialog = null
      current.dismiss()
      cleanup()
    }
  }

  override fun onActivityAttached(activity: FragmentActivity) {}

  override fun onActivityDetached() {
    dialog?.dismiss()
    dialog = null
    cleanup()
  }

  private fun cleanup() {
    val cb = onCloseFn
    onCloseFn = null
    currentActivity = null
    rootContainer = null
    screenContainer = null
    stagePageContainer = null
    stageOptionsButton = null
    stageToolbarContainer = null
    paramsDrawerContainer = null
    carouselAdapter = null
    carouselRecycler = null
    statusRowContainer = null
    prevSizeButton = null
    nextSizeButton = null
    appearToolbarButton = null
    placeholderToolbarButton = null
    paramResetButton = null
    showParameters = false
    galleryTileSlots.clear()
    cb?.invoke()
  }

  private fun applyWidgets(next: List<WidgetSpec>, isHotReload: Boolean) {
    widgets = next
    if (widgets.none { it.kind == selectedKind }) {
      selectedKind = widgets.firstOrNull()?.kind ?: ""
      selectedFamilyIndex = 0
      entryIndex = 0
    } else {
      val current = selectedWidget()
      if (current != null && selectedFamilyIndex >= current.families.size) {
        selectedFamilyIndex = 0
      }
    }
    if (widgets.size <= 1 && screen == Screen.GALLERY) {
      screen = Screen.STAGE
    }
    rendered.clear()
    if (isHotReload) {
      hotReloadBadge = true
      flashStatus("Hot Reloaded", StatusTone.SUCCESS, null, 2000L)
      mainHandler.postDelayed({
        hotReloadBadge = false
        if (screen == Screen.GALLERY) rebuildScreen()
      }, 2000L)
    }
    rebuildScreen()
    refreshVisible()
  }

  private fun selectedWidget(): WidgetSpec? =
    widgets.firstOrNull { it.kind == selectedKind } ?: widgets.firstOrNull()

  private fun isSystemDark(activity: FragmentActivity): Boolean =
    (activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES

  private fun effectiveDark(activity: FragmentActivity): Boolean = when (appearance) {
    "dark" -> true
    "light" -> false
    else -> isSystemDark(activity)
  }

  private fun effectiveColorScheme(activity: FragmentActivity): String =
    if (effectiveDark(activity)) "dark" else "light"

  private fun toggleLightDark(activity: FragmentActivity) {
    appearance = if (effectiveDark(activity)) "light" else "dark"
    refreshVisible()
    if (screen == Screen.GALLERY) {
      rebuildScreen()
    } else if (screen == Screen.STAGE) {
      updateStageControls(activity)
    }
  }

  private fun togglePlaceholder(activity: FragmentActivity) {
    mode = if (mode == "timeline") "placeholder" else "timeline"
    refreshSelectedWidget()
    updateStageControls(activity)
  }

  private fun navigateBack(): Boolean = when (screen) {
    Screen.LOG -> {
      screen = Screen.STAGE
      rebuildScreen()
      true
    }
    Screen.STAGE -> {
      if (showParameters) {
        currentActivity?.let { setParametersOpen(it, false) }
        true
      } else if (widgets.size > 1) {
        screen = Screen.GALLERY
        rebuildScreen()
        refreshGallery()
        true
      } else {
        false
      }
    }
    Screen.GALLERY -> false
  }

  private fun showDialog(activity: FragmentActivity) {
    val p = Palette(activity)
    val root = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(if (screen == Screen.GALLERY) p.background else p.canvas)
    }
    rootContainer = root

    val grabber = View(activity).apply {
      background = p.rounded(p.tertiary, 2.5f)
    }
    root.addView(
      grabber,
      LinearLayout.LayoutParams(p.px(36f), p.px(5f)).apply {
        gravity = Gravity.CENTER_HORIZONTAL
        topMargin = p.px(6f)
      },
    )

    val container = FrameLayout(activity)
    screenContainer = container
    root.addView(container, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

    rebuildScreen()

    val sheetDialog = BottomSheetDialog(activity)
    sheetDialog.setContentView(root)
    sheetDialog.setOnCancelListener {
      dialog = null
      cleanup()
    }
    sheetDialog.setOnDismissListener {
      if (dialog === sheetDialog) {
        dialog = null
        cleanup()
      }
    }
    sheetDialog.setOnKeyListener { _, keyCode, event ->
      if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
        navigateBack()
      } else {
        false
      }
    }
    sheetDialog.window?.setDimAmount(0.2f)

    val bottomSheet = sheetDialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
    if (bottomSheet != null) {
      bottomSheet.layoutParams.height = ViewGroup.LayoutParams.MATCH_PARENT
      sheetDialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
      sheetDialog.behavior.skipCollapsed = true
      sheetDialog.behavior.isDraggable = true
      val cornerRadius = p.dp(24f)
      bottomSheet.post {
        (bottomSheet.background as? MaterialShapeDrawable)?.let { drawable ->
          drawable.fillColor = ColorStateList.valueOf(if (screen == Screen.GALLERY) p.background else p.canvas)
          drawable.shapeAppearanceModel = drawable.shapeAppearanceModel.toBuilder()
            .setTopLeftCorner(CornerFamily.ROUNDED, cornerRadius)
            .setTopRightCorner(CornerFamily.ROUNDED, cornerRadius)
            .build()
        }
      }
    }

    dialog = sheetDialog
    sheetDialog.show()
  }

  private fun syncSheetSurfaceColor(activity: FragmentActivity, color: Int) {
    rootContainer?.setBackgroundColor(color)
    val sheet = dialog?.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
    (sheet?.background as? MaterialShapeDrawable)?.fillColor = ColorStateList.valueOf(color)
  }

  private fun rebuildScreen() {
    val activity = currentActivity ?: return
    val container = screenContainer ?: return
    val p = Palette(activity)
    container.removeAllViews()
    stagePageContainer = null
    stageOptionsButton = null
    stageToolbarContainer = null
    paramsDrawerContainer = null
    carouselAdapter = null
    carouselRecycler = null
    statusRowContainer = null
    prevSizeButton = null
    nextSizeButton = null
    appearToolbarButton = null
    placeholderToolbarButton = null
    paramResetButton = null
    galleryTileSlots.clear()

    if (widgets.isEmpty()) {
      syncSheetSurfaceColor(activity, p.background)
      container.addView(buildEmptyView(activity, p))
      return
    }

    when (screen) {
      Screen.GALLERY -> {
        showParameters = false
        syncSheetSurfaceColor(activity, p.background)
        container.addView(buildGalleryScreen(activity, p))
      }
      Screen.STAGE -> {
        syncSheetSurfaceColor(activity, p.canvas)
        container.addView(buildQuietStageScreen(activity, p))
      }
      Screen.LOG -> {
        syncSheetSurfaceColor(activity, p.canvas)
        container.addView(buildLogScreen(activity, p))
      }
    }
  }

  // MARK: - Shared 44dp Circle Button Helpers

  private fun circleButton(
    activity: FragmentActivity,
    p: Palette,
    symbol: String,
    description: String,
    useGlass: Boolean,
    textColor: Int = p.secondary,
    textSizeSp: Float = 16f,
    onClick: () -> Unit,
  ): TextView = TextView(activity).apply {
    text = symbol
    gravity = Gravity.CENTER
    setTextSize(TypedValue.COMPLEX_UNIT_SP, textSizeSp)
    setTextColor(textColor)
    background = if (useGlass) p.rounded(p.glass, 22f, p.glassBorder) else p.rounded(p.fill, 22f)
    contentDescription = description
    setOnClickListener { onClick() }
    layoutParams = LinearLayout.LayoutParams(p.px(44f), p.px(44f))
  }

  // MARK: - Empty State

  private fun buildEmptyView(activity: FragmentActivity, p: Palette): View = LinearLayout(activity).apply {
    orientation = LinearLayout.VERTICAL
    val top = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.END
      setPadding(p.px(20f), p.px(16f), p.px(20f), 0)
    }
    top.addView(circleButton(activity, p, "✕", "Close widget preview", useGlass = false, textSizeSp = 15f) { close() })
    addView(top, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    val center = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(p.px(36f), 0, p.px(36f), 0)
    }
    center.addView(TextView(activity).apply {
      text = "No Widgets Found"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setTextColor(p.text)
    })
    center.addView(TextView(activity).apply {
      text = "Add a *.widget.tsx file to your widgets/ folder and save to preview it here."
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setTextColor(p.secondary)
      gravity = Gravity.CENTER
      setPadding(0, p.px(8f), 0, 0)
    })
    addView(center, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
  }

  // MARK: - Screen 1: 04 Gallery

  private fun buildGalleryScreen(activity: FragmentActivity, p: Palette): View {
    val page = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

    // DevMenuHeaderView-matched header
    val header = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(p.px(20f), p.px(16f), p.px(20f), p.px(14f))
    }
    val titleCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
    titleCol.addView(TextView(activity).apply {
      text = "Widgets"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setTextColor(p.text)
    })
    titleCol.addView(TextView(activity).apply {
      text = if (hotReloadBadge) "Hot Reloaded" else "${widgets.size} widgets · ${effectiveColorScheme(activity)}"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setTextColor(if (hotReloadBadge) p.green else p.secondary)
      setPadding(0, p.px(2f), 0, 0)
    })
    header.addView(titleCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    val appearBtn = circleButton(
      activity,
      p,
      "◐",
      "Toggle appearance",
      useGlass = true,
      textColor = if (appearance != "system") p.text else p.secondary,
      textSizeSp = 18f,
    ) { toggleLightDark(activity) }
    (appearBtn.layoutParams as LinearLayout.LayoutParams).marginEnd = p.px(10f)
    header.addView(appearBtn)
    header.addView(circleButton(activity, p, "✕", "Close widget preview", useGlass = true, textSizeSp = 15f) { close() })
    page.addView(header, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    val scroll = ScrollView(activity)
    val grid = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(p.px(20f), p.px(4f), p.px(20f), p.px(28f))
    }

    val screenWidthDp = activity.resources.displayMetrics.widthPixels / activity.resources.displayMetrics.density
    val tileSideDp = ((screenWidthDp - 56f) / 2f).coerceIn(136f, 168f)
    galleryTileSideDp = tileSideDp
    val tileSidePx = p.px(tileSideDp)

    var i = 0
    while (i < widgets.size) {
      val row = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(0, 0, 0, p.px(18f))
      }
      for (col in 0..1) {
        val idx = i + col
        if (idx >= widgets.size) {
          row.addView(View(activity), LinearLayout.LayoutParams(0, 1, 1f))
          continue
        }
        val spec = widgets[idx]
        val firstFamily = spec.families.firstOrNull() ?: "small"
        val result = rendered[cacheKey(spec.kind, firstFamily)]
        val isLock = firstFamily.startsWith("accessory")

        val tile = LinearLayout(activity).apply {
          orientation = LinearLayout.VERTICAL
          setOnClickListener {
            selectedKind = spec.kind
            selectedFamilyIndex = 0
            entryIndex = 0
            screen = Screen.STAGE
            rebuildScreen()
            refreshSelectedWidget()
          }
        }
        val stage = FrameLayout(activity).apply {
          if (isLock) background = p.rounded(p.lockMat, 22f)
        }
        galleryTileSlots[spec.kind] = stage
        stage.addView(
          buildWidgetCardView(
            activity = activity,
            p = p,
            widget = spec,
            family = firstFamily,
            result = result,
            maxWidthDp = tileSideDp,
            maxHeightDp = tileSideDp,
            interactive = false,
            showShadow = false,
            fillAvailable = !isLock,
          ),
        )
        tile.addView(stage, LinearLayout.LayoutParams(tileSidePx, tileSidePx).apply { gravity = Gravity.CENTER_HORIZONTAL })
        tile.addView(TextView(activity).apply {
          text = spec.displayName
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
          setTextColor(p.text)
          maxLines = 1
          ellipsize = TextUtils.TruncateAt.END
          setPadding(0, p.px(8f), 0, 0)
        }, LinearLayout.LayoutParams(tileSidePx, ViewGroup.LayoutParams.WRAP_CONTENT).apply { gravity = Gravity.CENTER_HORIZONTAL })

        val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        if (col == 0) lp.marginEnd = p.px(16f)
        row.addView(tile, lp)
      }
      grid.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      i += 2
    }

    scroll.addView(grid)
    page.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
    return page
  }

  // MARK: - Screen 2: 01 Quiet Stage

  private fun buildQuietStageScreen(activity: FragmentActivity, p: Palette): View {
    val widget = selectedWidget() ?: return buildEmptyView(activity, p)
    val families = widget.families.ifEmpty { listOf("small") }
    val safeIndex = selectedFamilyIndex.coerceIn(0, families.lastIndex)
    selectedFamilyIndex = safeIndex

    val page = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
    stagePageContainer = page
    if (widget.parameters.isEmpty()) showParameters = false

    // Top bar: Back/Close | Widget pull-down | Sliders menu (or Done checkmark when editing parameters)
    val nav = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(p.px(16f), p.px(12f), p.px(16f), p.px(8f))
    }

    val leadingBtn = if (widgets.size > 1) {
      circleButton(activity, p, "‹", "Back to widgets", useGlass = true, textSizeSp = 22f) { navigateBack() }
    } else {
      circleButton(activity, p, "✕", "Close widget preview", useGlass = true, textSizeSp = 15f) { close() }
    }
    nav.addView(leadingBtn)

    val titleBtn = TextView(activity).apply {
      text = if (widgets.size > 1) "${widget.displayName} ▾" else widget.displayName
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setTextColor(p.text)
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
      setPadding(p.px(12f), 0, p.px(12f), 0)
      if (widgets.size > 1) {
        setOnClickListener { anchor -> showWidgetPickerMenu(activity, anchor) }
      }
    }
    nav.addView(titleBtn, LinearLayout.LayoutParams(0, p.px(44f), 1f))

    val optionsBtn = circleButton(
      activity,
      p,
      if (showParameters) "✓" else "≡",
      if (showParameters) "Done editing parameters" else "Widget options",
      useGlass = true,
      textSizeSp = 18f,
    ) {}
    optionsBtn.setOnClickListener { anchor ->
      if (showParameters) {
        setParametersOpen(activity, false)
      } else {
        showOptionsMenu(activity, anchor, widget)
      }
    }
    stageOptionsButton = optionsBtn
    nav.addView(optionsBtn)
    page.addView(nav, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    // Center quiet stage carousel (shrinks smoothly when Parameters drawer opens)
    val recycler = RecyclerView(activity).apply {
      layoutManager = LinearLayoutManager(activity, RecyclerView.HORIZONTAL, false)
      overScrollMode = View.OVER_SCROLL_NEVER
    }
    val adapter = FamilyCarouselAdapter(activity, p, widget, families)
    recycler.adapter = adapter
    carouselAdapter = adapter
    carouselRecycler = recycler
    val snapHelper = PagerSnapHelper()
    snapHelper.attachToRecyclerView(recycler)
    recycler.scrollToPosition(safeIndex)
    recycler.addOnScrollListener(object : RecyclerView.OnScrollListener() {
      override fun onScrollStateChanged(rv: RecyclerView, newState: Int) {
        if (newState == RecyclerView.SCROLL_STATE_IDLE) {
          val lm = rv.layoutManager as? LinearLayoutManager ?: return
          val snap = snapHelper.findSnapView(lm) ?: return
          val pos = lm.getPosition(snap)
          if (pos != RecyclerView.NO_POSITION && pos != selectedFamilyIndex) {
            selectedFamilyIndex = pos
            updateStageControls(activity)
          }
        }
      }
    })
    val stageLp = if (showParameters) {
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, p.px(184f))
    } else {
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
    }
    page.addView(recycler, stageLp)

    // Quiet status / dots row
    val statusRow = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
      setPadding(p.px(20f), p.px(4f), p.px(20f), p.px(if (showParameters) 6f else 10f))
    }
    statusRowContainer = statusRow
    page.addView(statusRow, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    // Bottom 44dp glass toolbar (visible when Parameters drawer is closed)
    val toolbar = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(p.px(16f), 0, p.px(16f), p.px(16f))
      visibility = if (showParameters) View.GONE else View.VISIBLE
    }
    stageToolbarContainer = toolbar

    val prevBtn = circleButton(activity, p, "‹", "Previous size", useGlass = true, textSizeSp = 22f) {
      if (selectedFamilyIndex > 0) {
        selectedFamilyIndex -= 1
        carouselRecycler?.smoothScrollToPosition(selectedFamilyIndex)
        updateStageControls(activity)
      }
    }
    prevSizeButton = prevBtn
    toolbar.addView(prevBtn)

    toolbar.addView(View(activity), LinearLayout.LayoutParams(0, 1, 1f))

    val actionPill = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = p.rounded(p.glass, 22f, p.glassBorder)
      setPadding(p.px(8f), 0, p.px(8f), 0)
    }
    val appearBtn = TextView(activity).apply {
      text = "◐"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      contentDescription = "Toggle appearance"
      setOnClickListener { toggleLightDark(activity) }
    }
    appearToolbarButton = appearBtn
    actionPill.addView(appearBtn, LinearLayout.LayoutParams(p.px(42f), p.px(44f)))

    val placeholderBtn = TextView(activity).apply {
      text = "▢"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      contentDescription = "Toggle placeholder"
      setOnClickListener { togglePlaceholder(activity) }
    }
    placeholderToolbarButton = placeholderBtn
    actionPill.addView(placeholderBtn, LinearLayout.LayoutParams(p.px(42f), p.px(44f)))

    val reloadBtn = TextView(activity).apply {
      text = "↻"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
      setTextColor(p.secondary)
      contentDescription = "Reload widget"
      setOnClickListener { refreshSelectedWidget() }
    }
    actionPill.addView(reloadBtn, LinearLayout.LayoutParams(p.px(42f), p.px(44f)))

    toolbar.addView(actionPill, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, p.px(44f)))

    toolbar.addView(View(activity), LinearLayout.LayoutParams(0, 1, 1f))

    val nextBtn = circleButton(activity, p, "›", "Next size", useGlass = true, textSizeSp = 22f) {
      if (selectedFamilyIndex < families.lastIndex) {
        selectedFamilyIndex += 1
        carouselRecycler?.smoothScrollToPosition(selectedFamilyIndex)
        updateStageControls(activity)
      }
    }
    nextSizeButton = nextBtn
    toolbar.addView(nextBtn)

    page.addView(toolbar, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    // Inline Parameters bottom drawer (animates up on the same screen)
    val drawer = buildParametersDrawer(activity, p, widget).apply {
      visibility = if (showParameters) View.VISIBLE else View.GONE
    }
    paramsDrawerContainer = drawer
    page.addView(drawer, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

    updateStageControls(activity)
    return page
  }

  private fun setParametersOpen(activity: FragmentActivity, open: Boolean) {
    if (showParameters == open) return
    val page = stagePageContainer ?: return
    val p = Palette(activity)
    showParameters = open
    TransitionManager.beginDelayedTransition(page, AutoTransition().setDuration(260))
    carouselRecycler?.layoutParams = if (open) {
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, p.px(184f))
    } else {
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
    }
    statusRowContainer?.setPadding(p.px(20f), p.px(4f), p.px(20f), p.px(if (open) 6f else 10f))
    stageToolbarContainer?.visibility = if (open) View.GONE else View.VISIBLE
    paramsDrawerContainer?.visibility = if (open) View.VISIBLE else View.GONE
    stageOptionsButton?.apply {
      text = if (open) "✓" else "≡"
      contentDescription = if (open) "Done editing parameters" else "Widget options"
    }
    carouselAdapter?.notifyDataSetChanged()
  }

  private fun updateStageControls(activity: FragmentActivity) {
    val widget = selectedWidget() ?: return
    val p = Palette(activity)
    val families = widget.families.ifEmpty { listOf("small") }
    val safeIndex = selectedFamilyIndex.coerceIn(0, families.lastIndex)
    val family = families[safeIndex]
    val result = rendered[cacheKey(widget.kind, family)]

    // Paging arrows
    val showPaging = families.size > 1
    prevSizeButton?.apply {
      visibility = if (showPaging) View.VISIBLE else View.INVISIBLE
      isEnabled = safeIndex > 0
      alpha = if (safeIndex > 0) 1f else 0.35f
    }
    nextSizeButton?.apply {
      visibility = if (showPaging) View.VISIBLE else View.INVISIBLE
      isEnabled = safeIndex < families.lastIndex
      alpha = if (safeIndex < families.lastIndex) 1f else 0.35f
    }

    // Center toolbar active states
    appearToolbarButton?.setTextColor(if (appearance != "system") p.text else p.secondary)
    placeholderToolbarButton?.setTextColor(if (mode == "placeholder") p.text else p.secondary)

    // Quiet footnote line
    val statusRow = statusRowContainer ?: return
    statusRow.removeAllViews()
    val error = result?.error
    val flash = statusFlash
    when {
      error != null && error.isNotEmpty() -> {
        statusRow.addView(TextView(activity).apply {
          text = error
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
          setTextColor(p.pink)
          gravity = Gravity.CENTER
          maxLines = 2
        })
      }
      flash != null -> {
        statusRow.addView(TextView(activity).apply {
          text = flash.text
          setTextSize(TypedValue.COMPLEX_UNIT_SP, if (flash.url != null) 12f else 13f)
          if (flash.url != null) typeface = Typeface.MONOSPACE
          setTextColor(when (flash.tone) {
            StatusTone.SUCCESS -> p.green
            StatusTone.ERROR -> p.pink
            StatusTone.NEUTRAL -> p.secondary
          })
          maxLines = 1
          ellipsize = TextUtils.TruncateAt.MIDDLE
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          weight = 0f
        })
        if (flash.url != null) {
          statusRow.addView(TextView(activity).apply {
            text = "Open"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            setTextColor(p.text)
            background = p.rounded(p.fill, 12f)
            setPadding(p.px(10f), p.px(3f), p.px(10f), p.px(3f))
            setOnClickListener {
              runCatching {
                activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(flash.url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
              }
            }
          }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            marginStart = p.px(8f)
          })
        }
      }
      else -> {
        if (families.size > 1) {
          for (idx in families.indices) {
            val dotWrap = FrameLayout(activity).apply {
              setPadding(p.px(4f), p.px(6f), p.px(4f), p.px(6f))
              setOnClickListener {
                selectedFamilyIndex = idx
                carouselRecycler?.smoothScrollToPosition(idx)
                updateStageControls(activity)
              }
            }
            val dot = View(activity).apply {
              background = p.rounded(if (idx == safeIndex) p.text else p.tertiary, 3.5f)
            }
            dotWrap.addView(dot, FrameLayout.LayoutParams(p.px(7f), p.px(7f), Gravity.CENTER))
            statusRow.addView(dotWrap)
          }
        } else {
          statusRow.addView(View(activity), LinearLayout.LayoutParams(1, p.px(19f)))
        }
      }
    }
  }

  private fun showWidgetPickerMenu(activity: FragmentActivity, anchor: View) {
    val menu = PopupMenu(activity, anchor)
    widgets.forEachIndexed { idx, spec ->
      val prefix = if (spec.kind == selectedKind) "✓ " else "   "
      menu.menu.add(0, idx, idx, "$prefix${spec.displayName}")
    }
    menu.setOnMenuItemClickListener { item ->
      val chosen = widgets.getOrNull(item.itemId) ?: return@setOnMenuItemClickListener false
      selectedKind = chosen.kind
      selectedFamilyIndex = 0
      entryIndex = 0
      rebuildScreen()
      refreshSelectedWidget()
      true
    }
    menu.show()
  }

  private fun showOptionsMenu(activity: FragmentActivity, anchor: View, widget: WidgetSpec) {
    val menu = PopupMenu(activity, anchor)
    val families = widget.families.ifEmpty { listOf("small") }
    val activeFamily = families[selectedFamilyIndex.coerceIn(0, families.lastIndex)]
    val activeResult = rendered[cacheKey(widget.kind, activeFamily)]
    val entryCount = activeResult?.entryCount?.toInt() ?: 0
    val (wDp, hDp) = familyDimensionsDp(activeFamily)
    val relText = activeResult?.relevanceScore?.let { " · Relevance ${it.toInt()}" } ?: ""
    menu.menu.add(Menu.NONE, 0, 0, "${familyDisplayLabel(activeFamily)} · ${wDp.toInt()}×${hDp.toInt()}dp$relText").isEnabled = false

    var id = 1
    val idParams = if (widget.parameters.isNotEmpty()) id++ else -1
    if (idParams > 0) menu.menu.add(0, idParams, 0, "Edit Parameters")

    if (widget.recommendations.isNotEmpty()) {
      val sub = menu.menu.addSubMenu(0, id++, 1, "Presets")
      widget.recommendations.forEachIndexed { idx, rec ->
        sub.add(10, idx, idx, rec.description)
      }
    }

    val appearSub = menu.menu.addSubMenu(1, id++, 2, "Appearance (${appearance.replaceFirstChar { it.uppercase() }})")
    val appearOptions = listOf("system" to "System", "light" to "Light", "dark" to "Dark")
    appearOptions.forEachIndexed { idx, (value, label) ->
      appearSub.add(20, idx, idx, if (appearance == value) "✓ $label" else "   $label")
    }

    val idRtl = id++
    menu.menu.add(1, idRtl, 3, if (layoutDirection == "rtl") "✓ Right to Left" else "   Right to Left")

    if (mode == "timeline" && entryCount > 1) {
      val entrySub = menu.menu.addSubMenu(1, id++, 4, "Timeline Entry (${(entryIndex + 1).coerceAtMost(entryCount)}/$entryCount)")
      for (i in 0 until entryCount) {
        entrySub.add(30, i, i, if (entryIndex == i) "✓ Entry ${i + 1}" else "   Entry ${i + 1}")
      }
    }

    val idLog = id++
    menu.menu.add(2, idLog, 5, if (events.isEmpty()) "Interaction Log" else "Interaction Log (${events.size})")

    val idClose = if (widgets.size > 1) id++ else -1
    if (idClose > 0) menu.menu.add(2, idClose, 6, "Close Preview")

    menu.setOnMenuItemClickListener { item ->
      when (item.groupId) {
        10 -> {
          val rec = widget.recommendations.getOrNull(item.itemId) ?: return@setOnMenuItemClickListener false
          configurations[widget.kind] = rec.configuration.toMutableMap()
          refreshWidget(widget.kind)
          flashStatus(rec.description, StatusTone.NEUTRAL, null, 2200L)
          true
        }
        20 -> {
          val chosen = appearOptions.getOrNull(item.itemId)?.first ?: return@setOnMenuItemClickListener false
          appearance = chosen
          refreshSelectedWidget()
          updateStageControls(activity)
          true
        }
        30 -> {
          entryIndex = item.itemId
          refreshSelectedWidget()
          true
        }
        else -> when (item.itemId) {
          idParams -> {
            setParametersOpen(activity, true)
            true
          }
          idRtl -> {
            layoutDirection = if (layoutDirection == "rtl") "ltr" else "rtl"
            refreshSelectedWidget()
            true
          }
          idLog -> {
            screen = Screen.LOG
            rebuildScreen()
            true
          }
          idClose -> {
            close()
            true
          }
          else -> false
        }
      }
    }
    menu.show()
  }

  // MARK: - Inline Parameters Drawer (animates from bottom on Quiet Stage)

  private fun buildParametersDrawer(activity: FragmentActivity, p: Palette, widget: WidgetSpec): LinearLayout {
    val drawer = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
    drawer.addView(View(activity).apply { setBackgroundColor(p.separator) }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, p.hairline))

    val scroll = ScrollView(activity)
    val form = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(p.px(20f), p.px(16f), p.px(20f), p.px(32f))
    }

    if (widget.recommendations.isNotEmpty()) {
      form.addView(TextView(activity).apply {
        text = "PRESETS"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(p.secondary)
        setPadding(p.px(16f), 0, p.px(16f), p.px(8f))
      })
      val presetGroup = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        background = p.rounded(p.groupBg, 16f)
      }
      widget.recommendations.forEachIndexed { idx, rec ->
        if (idx > 0) addHairline(activity, p, presetGroup)
        val row = LinearLayout(activity).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          minimumHeight = p.px(52f)
          setPadding(p.px(16f), p.px(12f), p.px(16f), p.px(12f))
          setOnClickListener {
            configurations[widget.kind] = rec.configuration.toMutableMap()
            refreshWidget(widget.kind)
            rebuildScreen()
          }
        }
        row.addView(TextView(activity).apply {
          text = "✦"
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
          setTextColor(p.secondary)
          setPadding(0, 0, p.px(12f), 0)
        })
        row.addView(TextView(activity).apply {
          text = rec.description
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
          setTextColor(p.text)
        })
        presetGroup.addView(row, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
      }
      form.addView(presetGroup, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = p.px(22f)
      })
    }

    val paramsHeader = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(p.px(16f), 0, p.px(16f), p.px(8f))
    }
    paramsHeader.addView(TextView(activity).apply {
      text = "PARAMETERS"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setTextColor(p.secondary)
    }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    val hasOverrides = configurations[widget.kind]?.isNotEmpty() == true
    val resetBtn = TextView(activity).apply {
      text = "Reset"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setTextColor(p.text)
      visibility = if (hasOverrides) View.VISIBLE else View.GONE
      setOnClickListener {
        configurations.remove(widget.kind)
        refreshWidget(widget.kind)
        rebuildScreen()
      }
    }
    paramResetButton = resetBtn
    paramsHeader.addView(resetBtn)
    form.addView(paramsHeader, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    val paramsGroup = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      background = p.rounded(p.groupBg, 16f)
    }
    val cfg = configurations.getOrPut(widget.kind) { mutableMapOf() }
    widget.parameters.forEachIndexed { idx, param ->
      if (idx > 0) addHairline(activity, p, paramsGroup)
      paramsGroup.addView(
        buildParameterRow(activity, p, widget, param, cfg[param.name] ?: param.defaultValue) { next ->
          if (next == null) cfg.remove(param.name) else cfg[param.name] = next
          updateParamResetState(p, widget)
          refreshWidget(widget.kind)
        },
      )
    }
    form.addView(paramsGroup, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    scroll.addView(form)
    drawer.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
    return drawer
  }

  private fun updateParamResetState(p: Palette, widget: WidgetSpec) {
    val hasOverrides = configurations[widget.kind]?.isNotEmpty() == true
    paramResetButton?.visibility = if (hasOverrides) View.VISIBLE else View.GONE
  }

  private fun addHairline(activity: FragmentActivity, p: Palette, parent: LinearLayout, insetDp: Float = 16f) {
    parent.addView(
      View(activity).apply { setBackgroundColor(p.separator) },
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, p.hairline).apply {
        marginStart = p.px(insetDp)
      },
    )
  }

  private fun buildParameterRow(
    activity: FragmentActivity,
    p: Palette,
    widget: WidgetSpec,
    param: ParameterSpec,
    value: String?,
    onChange: (String?) -> Unit,
  ): View {
    fun baseRow(): LinearLayout = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      minimumHeight = p.px(52f)
      setPadding(p.px(16f), p.px(8f), p.px(16f), p.px(8f))
    }

    fun titleView(): TextView = TextView(activity).apply {
      text = param.title
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTextColor(p.text)
    }

    return when (param.type) {
      "boolean" -> baseRow().apply {
        addView(titleView(), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        addView(MaterialSwitch(activity).apply {
          isChecked = value == "true"
          setOnCheckedChangeListener { _, checked -> onChange(if (checked) "true" else "false") }
        })
      }

      "enum", "dynamic", "entity" -> if (param.options.isNotEmpty()) {
        val currentTitle = param.options.firstOrNull { it.value == value }?.title ?: "Unset"
        baseRow().apply {
          addView(titleView(), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
          val picker = TextView(activity).apply {
            text = "$currentTitle ▾"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            setTextColor(p.secondary)
          }
          addView(picker)
          setOnClickListener { anchor ->
            val menu = PopupMenu(activity, anchor)
            menu.menu.add(Menu.NONE, 0, 0, if (value.isNullOrEmpty()) "✓ Unset" else "   Unset")
            param.options.forEachIndexed { idx, opt ->
              menu.menu.add(Menu.NONE, idx + 1, idx + 1, if (opt.value == value) "✓ ${opt.title}" else "   ${opt.title}")
            }
            menu.setOnMenuItemClickListener { item ->
              if (item.itemId == 0) {
                picker.text = "Unset ▾"
                onChange(null)
              } else {
                val opt = param.options.getOrNull(item.itemId - 1) ?: return@setOnMenuItemClickListener false
                picker.text = "${opt.title} ▾"
                onChange(opt.value)
              }
              true
            }
            menu.show()
          }
        }
      } else {
        textInputRow(activity, p, param, value, numeric = false, onChange = onChange)
      }

      "enumArray" -> {
        val selected = decodeStringArray(value).toMutableList()
        val arrayKey = "${widget.kind}::${param.name}"
        val expanded = expandedArrays.contains(arrayKey)
        val summary = if (selected.isEmpty()) "None"
        else param.options.filter { selected.contains(it.value) }.joinToString(", ") { it.title }

        LinearLayout(activity).apply {
          orientation = LinearLayout.VERTICAL
          val header = baseRow().apply {
            addView(titleView(), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(TextView(activity).apply {
              text = "$summary ${if (expanded) "▴" else "▾"}"
              setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
              setTextColor(p.secondary)
              maxLines = 1
              ellipsize = TextUtils.TruncateAt.END
            })
            setOnClickListener {
              if (expanded) expandedArrays.remove(arrayKey) else expandedArrays.add(arrayKey)
              rebuildScreen()
            }
          }
          addView(header)
          if (expanded) {
            for (opt in param.options) {
              addHairline(activity, p, this, insetDp = 32f)
              val isSelected = selected.contains(opt.value)
              val optRow = LinearLayout(activity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                minimumHeight = p.px(44f)
                setPadding(p.px(32f), p.px(8f), p.px(16f), p.px(8f))
                setOnClickListener {
                  if (isSelected) selected.remove(opt.value) else selected.add(opt.value)
                  onChange(JSONArray(selected).toString())
                  rebuildScreen()
                }
              }
              optRow.addView(TextView(activity).apply {
                text = opt.title
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                setTextColor(p.text)
              }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
              if (isSelected) {
                optRow.addView(TextView(activity).apply {
                  text = "✓"
                  setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
                  setTextColor(p.text)
                })
              }
              addView(optRow)
            }
          }
        }
      }

      "number" -> {
        var num = value?.toDoubleOrNull() ?: 0.0
        baseRow().apply {
          addView(titleView(), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
          val valueLabel = TextView(activity).apply {
            text = formatNumber(num)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            typeface = Typeface.MONOSPACE
            setTextColor(p.text)
            gravity = Gravity.CENTER
          }
          val stepper = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = p.rounded(p.fill, 16f)
          }
          val minus = TextView(activity).apply {
            text = "−"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTextColor(p.text)
            setOnClickListener {
              num -= 1.0
              val formatted = formatNumber(num)
              valueLabel.text = formatted
              onChange(formatted)
            }
          }
          val plus = TextView(activity).apply {
            text = "+"
            gravity = Gravity.CENTER
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTextColor(p.text)
            setOnClickListener {
              num += 1.0
              val formatted = formatNumber(num)
              valueLabel.text = formatted
              onChange(formatted)
            }
          }
          stepper.addView(minus, LinearLayout.LayoutParams(p.px(38f), p.px(32f)))
          stepper.addView(View(activity).apply { setBackgroundColor(p.separator) }, LinearLayout.LayoutParams(p.hairline, p.px(18f)))
          stepper.addView(valueLabel, LinearLayout.LayoutParams(p.px(44f), p.px(32f)))
          stepper.addView(View(activity).apply { setBackgroundColor(p.separator) }, LinearLayout.LayoutParams(p.hairline, p.px(18f)))
          stepper.addView(plus, LinearLayout.LayoutParams(p.px(38f), p.px(32f)))
          addView(stepper)
        }
      }

      "contact", "location", "file" -> baseRow().apply {
        addView(titleView(), LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val btn = TextView(activity).apply {
          text = if (value == null) "Set Sample" else "Clear"
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
          setTextColor(p.secondary)
          setOnClickListener {
            if (value != null) {
              onChange(null)
            } else {
              onChange(sampleJson(param.type))
            }
            rebuildScreen()
          }
        }
        addView(btn)
      }

      else -> textInputRow(activity, p, param, value, numeric = false, onChange = onChange)
    }
  }

  private fun textInputRow(
    activity: FragmentActivity,
    p: Palette,
    param: ParameterSpec,
    value: String?,
    numeric: Boolean,
    onChange: (String?) -> Unit,
  ): View = LinearLayout(activity).apply {
    orientation = LinearLayout.HORIZONTAL
    gravity = Gravity.CENTER_VERTICAL
    minimumHeight = p.px(52f)
    setPadding(p.px(16f), p.px(8f), p.px(16f), p.px(8f))
    addView(TextView(activity).apply {
      text = param.title
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTextColor(p.text)
    }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    addView(EditText(activity).apply {
      setText(value ?: "")
      hint = param.defaultValue ?: "Unset"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTextColor(p.secondary)
      setHintTextColor(p.tertiary)
      background = null
      gravity = Gravity.END or Gravity.CENTER_VERTICAL
      isSingleLine = true
      if (numeric) {
        inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_SIGNED or InputType.TYPE_NUMBER_FLAG_DECIMAL
      }
      addTextChangedListener(object : TextWatcher {
        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
        override fun afterTextChanged(s: Editable?) {
          val next = s?.toString()
          onChange(if (next.isNullOrEmpty()) null else next)
        }
      })
    }, LinearLayout.LayoutParams(p.px(176f), ViewGroup.LayoutParams.WRAP_CONTENT))
  }

  // MARK: - Screen 4: Interaction Log

  private fun buildLogScreen(activity: FragmentActivity, p: Palette): View {
    val page = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

    val nav = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(p.px(16f), p.px(12f), p.px(16f), p.px(8f))
    }
    nav.addView(circleButton(activity, p, "‹", "Back", useGlass = true, textSizeSp = 22f) { navigateBack() })
    nav.addView(TextView(activity).apply {
      text = "Interaction Log"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
      typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
      setTextColor(p.text)
    }, LinearLayout.LayoutParams(0, p.px(44f), 1f))
    val clearBtn = TextView(activity).apply {
      text = "Clear"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTextColor(if (events.isNotEmpty()) p.text else p.tertiary)
      isEnabled = events.isNotEmpty()
      setPadding(p.px(10f), 0, p.px(10f), 0)
      setOnClickListener {
        events.clear()
        statusFlash = null
        rebuildScreen()
      }
    }
    nav.addView(clearBtn, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, p.px(44f)))
    page.addView(nav, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    if (events.isEmpty()) {
      val empty = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(p.px(36f), 0, p.px(36f), 0)
      }
      empty.addView(TextView(activity).apply {
        text = "No interactions yet"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
        setTextColor(p.text)
      })
      empty.addView(TextView(activity).apply {
        text = "Tap buttons, toggles, or links inside a widget to record events here."
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        setTextColor(p.secondary)
        gravity = Gravity.CENTER
        setPadding(0, p.px(6f), 0, 0)
      })
      page.addView(empty, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
      return page
    }

    val scroll = ScrollView(activity)
    val wrap = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(p.px(20f), p.px(14f), p.px(20f), p.px(28f))
    }
    val group = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      background = p.rounded(p.groupBg, 16f)
    }
    events.forEachIndexed { idx, entry ->
      if (idx > 0) addHairline(activity, p, group)
      val row = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        minimumHeight = p.px(52f)
        setPadding(p.px(16f), p.px(12f), p.px(16f), p.px(12f))
      }
      val textCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
      val topLine = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
      }
      topLine.addView(TextView(activity).apply {
        text = entry.title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        setTextColor(if (entry.isError) p.pink else p.text)
      }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
      topLine.addView(TextView(activity).apply {
        text = entry.timestamp
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        typeface = Typeface.MONOSPACE
        setTextColor(p.tertiary)
      })
      textCol.addView(topLine)
      if (entry.detail != null) {
        textCol.addView(TextView(activity).apply {
          text = entry.detail
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
          typeface = Typeface.MONOSPACE
          setTextColor(p.secondary)
          maxLines = 2
          setPadding(0, p.px(2f), 0, 0)
        })
      }
      row.addView(textCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
      if (entry.url != null) {
        row.addView(TextView(activity).apply {
          text = "Open"
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
          typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
          setTextColor(p.text)
          background = p.rounded(p.fill, 14f)
          setPadding(p.px(12f), p.px(5f), p.px(12f), p.px(5f))
          setOnClickListener {
            runCatching {
              activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(entry.url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
          }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          marginStart = p.px(10f)
        })
      }
      group.addView(row)
    }
    wrap.addView(group)
    scroll.addView(wrap)
    page.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
    return page
  }

  // MARK: - Widget Card Surface

  private fun buildWidgetCardView(
    activity: FragmentActivity,
    p: Palette,
    widget: WidgetSpec,
    family: String,
    result: AndroidWidgetPreviewRenderResult?,
    maxWidthDp: Float,
    maxHeightDp: Float,
    interactive: Boolean,
    showShadow: Boolean,
    fillAvailable: Boolean,
  ): View {
    val (nativeW, nativeH) = familyDimensionsDp(family)
    val fitScale = minOf(maxWidthDp / nativeW, maxHeightDp / nativeH)
    val scale = if (fillAvailable) fitScale else minOf(1f, fitScale)
    val widthPx = p.px(nativeW * scale)
    val heightPx = p.px(nativeH * scale)
    val isLock = family.startsWith("accessory")
    val radiusPx = p.dp(if (family == "accessoryCircular") nativeW * scale / 2f else if (isLock) 12f else 22f)

    val card = FrameLayout(activity).apply {
      layoutParams = FrameLayout.LayoutParams(widthPx, heightPx, Gravity.CENTER)
      elevation = if (showShadow) p.dp(if (isLock) 2f else 6f) else 0f
      clipToOutline = true
      outlineProvider = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
          outline.setRoundRect(0, 0, view.width, view.height, radiusPx)
        }
      }
    }

    val treeJson = result?.treeJson
    if (treeJson != null) {
      val renderedView = NitroWidgetPreviewRenderer.render(
        context = activity,
        treeJson = treeJson,
        background = widget.background,
        backgroundGradient = widget.backgroundGradient,
        contentMarginsDisabled = widget.contentMarginsDisabled,
        redacted = result.redacted,
        darkTheme = effectiveDark(activity),
        isLockScreenFamily = isLock,
        callbacks = NitroWidgetPreviewRenderer.Callbacks(
          interactive = interactive,
          onButton = { encodedAction -> performAction(widget.kind, encodedAction, null) },
          onToggle = { encodedAction, nextValue -> performAction(widget.kind, encodedAction, nextValue) },
          onLink = { url -> recordLink(url) },
        ),
      )
      renderedView.layoutDirection = if (layoutDirection == "rtl") View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
      card.addView(renderedView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    } else {
      card.setBackgroundColor(if (effectiveDark(activity)) Color.rgb(39, 39, 42) else Color.WHITE)
      card.addView(
        ProgressBar(activity),
        FrameLayout.LayoutParams(p.px(24f), p.px(24f), Gravity.CENTER),
      )
    }

    // Subtle hairline border so light cards stand out cleanly on light canvas
    if (!isLock) {
      card.foreground = GradientDrawable().apply {
        setColor(Color.TRANSPARENT)
        cornerRadius = radiusPx
        setStroke(p.hairline, p.cardStroke)
      }
    }

    if (isLock) {
      val backdrop = FrameLayout(activity).apply {
        layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER)
        background = p.rounded(Color.argb(184, 0, 0, 0), 18f)
        setPadding(p.px(16f), p.px(12f), p.px(16f), p.px(12f))
      }
      backdrop.addView(card)
      return backdrop
    }
    return card
  }

  private class FamilyCarouselAdapter(
    private val activity: FragmentActivity,
    private val p: Palette,
    private val widget: WidgetSpec,
    private val families: List<String>,
  ) : RecyclerView.Adapter<FamilyCarouselAdapter.Holder>() {
    class Holder(val container: FrameLayout) : RecyclerView.ViewHolder(container)

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
      val page = FrameLayout(activity).apply {
        layoutParams = RecyclerView.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT,
        )
      }
      return Holder(page)
    }

    override fun getItemCount(): Int = families.size

    override fun onBindViewHolder(holder: Holder, position: Int) {
      holder.container.removeAllViews()
      val family = families[position]
      val result = rendered[cacheKey(widget.kind, family)]
      val metrics = activity.resources.displayMetrics
      val screenWidthDp = metrics.widthPixels / metrics.density
      val screenHeightDp = metrics.heightPixels / metrics.density
      val maxWidthDp = (screenWidthDp - 48f).coerceAtLeast(150f)
      val maxHeightDp = if (showParameters) 166f else (screenHeightDp - 220f).coerceIn(160f, 360f)
      val card = buildWidgetCardView(
        activity = activity,
        p = p,
        widget = widget,
        family = family,
        result = result,
        maxWidthDp = maxWidthDp,
        maxHeightDp = maxHeightDp,
        interactive = true,
        showShadow = true,
        fillAvailable = false,
      )
      holder.container.addView(card)
    }
  }

  // MARK: - Rendering & Actions

  private fun refreshVisible() {
    if (screen == Screen.GALLERY) {
      refreshGallery()
    } else {
      refreshSelectedWidget()
    }
  }

  private fun refreshSelectedWidget() {
    val widget = selectedWidget() ?: return
    refreshWidget(widget.kind)
  }

  private fun refreshGallery() {
    for (widget in widgets) {
      val first = widget.families.firstOrNull() ?: "small"
      load(widget.kind, first)
    }
  }

  private fun refreshWidget(kind: String) {
    val widget = widgets.firstOrNull { it.kind == kind } ?: return
    for (family in widget.families.ifEmpty { listOf("small") }) {
      load(kind, family)
    }
  }

  private fun load(kind: String, family: String) {
    val activity = currentActivity ?: return
    val render = renderFn ?: return
    val key = cacheKey(kind, family)
    val token = (renderTokens[key] ?: 0) + 1
    renderTokens[key] = token
    val configJson = JSONObject(configurations[kind] ?: emptyMap<String, String>()).toString()
    val scheme = effectiveColorScheme(activity)
    val envJson = runCatching {
      JSONObject(HybridAndroidWidgets.currentEnvironmentJson(activity))
        .put("renderingMode", "fullColor")
        .put("showsContainerBackground", true)
        .put("layoutDirection", layoutDirection)
        .put("colorScheme", scheme)
        .toString()
    }.getOrDefault("{}")

    runCatching {
      render(kind, family, mode, scheme, entryIndex, configJson, envJson)
        .then { result ->
          mainHandler.post {
            if (renderTokens[key] != token || !isOpen) return@post
            rendered[key] = result
            onRenderCompleted(kind)
          }
        }
        .catch { error ->
          mainHandler.post {
            if (renderTokens[key] != token || !isOpen) return@post
            rendered[key] = AndroidWidgetPreviewRenderResult(
              treeJson = null,
              redacted = true,
              url = null,
              date = null,
              entryCount = 0.0,
              relevanceScore = null,
              error = error.message ?: error.toString(),
            )
            onRenderCompleted(kind)
          }
        }
    }
  }

  private fun onRenderCompleted(kind: String) {
    val activity = currentActivity ?: return
    when (screen) {
      Screen.GALLERY -> {
        val spec = widgets.firstOrNull { it.kind == kind } ?: return
        val slot = galleryTileSlots[kind] ?: return
        val firstFamily = spec.families.firstOrNull() ?: "small"
        val isLock = firstFamily.startsWith("accessory")
        slot.removeAllViews()
        slot.addView(
          buildWidgetCardView(
            activity = activity,
            p = Palette(activity),
            widget = spec,
            family = firstFamily,
            result = rendered[cacheKey(spec.kind, firstFamily)],
            maxWidthDp = galleryTileSideDp,
            maxHeightDp = galleryTileSideDp,
            interactive = false,
            showShadow = false,
            fillAvailable = !isLock,
          ),
        )
      }
      Screen.STAGE -> {
        val widget = selectedWidget() ?: return
        if (widget.kind != kind) return
        carouselAdapter?.notifyDataSetChanged()
        updateStageControls(activity)
      }
      Screen.LOG -> Unit
    }
  }

  private fun performAction(kind: String, encodedAction: String, value: Boolean?) {
    val act = actionFn ?: return
    runCatching {
      act(kind, encodedAction, value)
        .then { responseJson ->
          mainHandler.post {
            if (!isOpen) return@post
            recordActionResponse(encodedAction, value, responseJson)
            refreshWidget(kind)
          }
        }
        .catch { error ->
          mainHandler.post {
            if (!isOpen) return@post
            val message = error.message ?: error.toString()
            appendEvent("Action failed", message, url = null, isError = true)
            flashStatus(message, StatusTone.ERROR, null, 3500L)
          }
        }
    }
  }

  private fun recordActionResponse(encodedAction: String, value: Boolean?, responseJson: String) {
    val parsed = runCatching { JSONObject(responseJson) }.getOrNull()
    val name = parsed?.optStringOrNull("name") ?: encodedAction
    val ok = parsed?.optBoolean("ok", true) != false
    val parts = mutableListOf<String>()
    parsed?.optStringOrNull("error")?.let { parts.add(it) }
    if (value != null) parts.add("value=$value")
    if (parsed != null && parsed.has("payload") && !parsed.isNull("payload")) {
      parts.add("${parsed.get("payload")}")
    }
    val detail = parts.takeIf { it.isNotEmpty() }?.joinToString(" · ")
    appendEvent(name, detail, url = null, isError = !ok)
    val summary = if (detail != null) "$name · $detail" else name
    flashStatus(summary, if (ok) StatusTone.NEUTRAL else StatusTone.ERROR, null, 2800L)
  }

  private fun recordLink(url: String) {
    appendEvent("Link tapped", url, url = url, isError = false)
    flashStatus(url, StatusTone.NEUTRAL, url, 5000L)
  }

  private fun appendEvent(title: String, detail: String?, url: String?, isError: Boolean) {
    val time = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
    events.add(0, EventEntry(time, title, detail, url, isError))
    while (events.size > 25) events.removeAt(events.lastIndex)
    if (screen == Screen.LOG) rebuildScreen()
  }

  private fun flashStatus(text: String, tone: StatusTone, url: String?, durationMs: Long) {
    val id = ++statusFlashSeq
    statusFlash = StatusFlash(id, text, tone, url)
    currentActivity?.let { if (screen == Screen.STAGE) updateStageControls(it) }
    mainHandler.postDelayed({
      if (statusFlash?.id == id) {
        statusFlash = null
        currentActivity?.let { if (screen == Screen.STAGE) updateStageControls(it) }
      }
    }, durationMs)
  }

  // MARK: - Helpers & Decoding

  private fun cacheKey(kind: String, family: String) = "$kind::$family"

  private fun formatNumber(value: Double): String =
    if (value % 1.0 == 0.0) value.toLong().toString() else value.toString()

  private fun decodeStringArray(raw: String?): List<String> {
    if (raw.isNullOrEmpty()) return emptyList()
    val array = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
    return List(array.length()) { array.optString(it) }
  }

  private fun sampleJson(type: String): String = when (type) {
    "contact" -> "{\"displayName\":\"Jane Appleseed\",\"handle\":\"jane@example.com\"}"
    "location" -> "{\"name\":\"Apple Park\",\"locality\":\"Cupertino\",\"country\":\"US\",\"latitude\":37.3346,\"longitude\":-122.009}"
    "file" -> "{\"filename\":\"report.pdf\",\"mimeType\":\"application/pdf\"}"
    else -> "{}"
  }

  private fun familyDimensionsDp(family: String): Pair<Float, Float> = when (family) {
    "small" -> 150f to 150f
    "medium" -> 320f to 150f
    "large" -> 320f to 320f
    "extraLarge" -> 360f to 320f
    "accessoryCircular" -> 72f to 72f
    "accessoryRectangular" -> 160f to 72f
    "accessoryInline" -> 234f to 26f
    else -> 150f to 150f
  }

  private fun familyDisplayLabel(family: String): String = when (family) {
    "small" -> "Small"
    "medium" -> "Medium"
    "large" -> "Large"
    "extraLarge" -> "Extra Large"
    "accessoryCircular" -> "Circular"
    "accessoryRectangular" -> "Rectangular"
    "accessoryInline" -> "Inline"
    else -> family
  }

  private fun parseWidgets(json: String): List<WidgetSpec> {
    val array = runCatching { JSONArray(json) }.getOrNull() ?: return emptyList()
    val list = mutableListOf<WidgetSpec>()
    for (i in 0 until array.length()) {
      val item = array.optJSONObject(i) ?: continue
      val families = mutableListOf<String>()
      val fArray = item.optJSONArray("families")
      if (fArray != null) {
        for (j in 0 until fArray.length()) families.add(fArray.getString(j))
      }
      val parameters = mutableListOf<ParameterSpec>()
      val pArray = item.optJSONArray("parameters")
      if (pArray != null) {
        for (j in 0 until pArray.length()) {
          val p = pArray.optJSONObject(j) ?: continue
          val opts = mutableListOf<ParameterOption>()
          val oArray = p.optJSONArray("options")
          if (oArray != null) {
            for (k in 0 until oArray.length()) {
              val o = oArray.optJSONObject(k) ?: continue
              opts.add(ParameterOption(o.optString("value"), o.optString("title")))
            }
          }
          parameters.add(
            ParameterSpec(
              name = p.optString("name"),
              title = p.optString("title"),
              type = p.optString("type"),
              defaultValue = p.optStringOrNull("defaultValue"),
              options = opts,
            ),
          )
        }
      }
      val recs = mutableListOf<RecommendationSpec>()
      val rArray = item.optJSONArray("recommendations")
      if (rArray != null) {
        for (j in 0 until rArray.length()) {
          val r = rArray.optJSONObject(j) ?: continue
          val cfgMap = mutableMapOf<String, String>()
          val cfgObj = r.optJSONObject("configuration")
          if (cfgObj != null) {
            val keys = cfgObj.keys()
            while (keys.hasNext()) {
              val key = keys.next()
              cfgMap[key] = cfgObj.optString(key)
            }
          }
          recs.add(RecommendationSpec(r.optString("description"), cfgMap))
        }
      }
      list.add(
        WidgetSpec(
          kind = item.optString("kind"),
          displayName = item.optString("displayName"),
          description = item.optString("description"),
          families = families,
          background = item.optStringOrNull("background"),
          backgroundGradient = item.optJSONObject("backgroundGradient"),
          contentMarginsDisabled = item.optBoolean("contentMarginsDisabled", false),
          parameters = parameters,
          recommendations = recs,
        ),
      )
    }
    return list
  }
}
