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
import android.text.TextUtils
import android.text.TextWatcher
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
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

/** Fullscreen interactive Android widget preview sheet opened from the dev menu or CLI (`w`). */
internal object AndroidWidgetPreviewSheet : ActivityAttachment {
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
  private data class EventEntry(val timestamp: String, val title: String, val detail: String?, val isError: Boolean)

  private val mainHandler = Handler(Looper.getMainLooper())
  private var dialog: BottomSheetDialog? = null
  private var currentActivity: FragmentActivity? = null
  private var renderFn: AndroidPreviewRenderFn? = null
  private var actionFn: AndroidPreviewActionFn? = null
  private var onCloseFn: (() -> Unit)? = null

  private var widgets: List<WidgetSpec> = emptyList()
  private var selectedKind: String = ""
  private var selectedFamilyIndex: Int = 0
  private var showGallery: Boolean = false
  private var mode: String = "timeline"
  private var appearance: String = "system"
  private var layoutDirection: String = "ltr"
  private var entryIndex: Int = 0
  private val configurations = mutableMapOf<String, MutableMap<String, String>>()
  private val rendered = mutableMapOf<String, AndroidWidgetPreviewRenderResult>()
  private val renderTokens = mutableMapOf<String, Int>()
  private val events = mutableListOf<EventEntry>()
  private var latestLink: Pair<String, String>? = null
  private var hotReloadBadge = false

  // Live view references inside the open sheet
  private var bodyContainer: FrameLayout? = null
  private var titleLabel: TextView? = null
  private var subtitleLabel: TextView? = null
  private var galleryToggleButton: TextView? = null
  private var carouselAdapter: FamilyCarouselAdapter? = null
  private var pageDotsContainer: LinearLayout? = null
  private var familyMetaLabel: TextView? = null
  private var urlPillLabel: TextView? = null
  private var errorBannerLabel: TextView? = null
  private var linkBannerContainer: LinearLayout? = null
  private var eventLogContainer: LinearLayout? = null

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
      if (widgets.none { it.kind == selectedKind }) {
        selectedKind = widgets.firstOrNull()?.kind ?: ""
        selectedFamilyIndex = 0
        entryIndex = 0
      }
      rendered.clear()
      showDialog(activity)
      refreshSelectedWidget()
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
    bodyContainer = null
    titleLabel = null
    subtitleLabel = null
    galleryToggleButton = null
    carouselAdapter = null
    pageDotsContainer = null
    familyMetaLabel = null
    urlPillLabel = null
    errorBannerLabel = null
    linkBannerContainer = null
    eventLogContainer = null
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
    rendered.clear()
    if (isHotReload) {
      hotReloadBadge = true
      updateHeader()
      mainHandler.postDelayed({
        hotReloadBadge = false
        updateHeader()
      }, 2000)
    }
    rebuildBody()
    refreshSelectedWidget()
    if (showGallery) refreshGallery()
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

  private fun dp(activity: FragmentActivity, value: Float): Int =
    (value * activity.resources.displayMetrics.density + 0.5f).toInt()

  private fun rounded(color: Int, radiusPx: Float, strokeColor: Int? = null, strokePx: Int = 0): GradientDrawable =
    GradientDrawable().apply {
      setColor(color)
      cornerRadius = radiusPx
      if (strokeColor != null && strokePx > 0) setStroke(strokePx, strokeColor)
    }

  private fun showDialog(activity: FragmentActivity) {
    val isDarkUi = isSystemDark(activity)
    val sheetBg = if (isDarkUi) Color.parseColor("#111318") else Color.parseColor("#F2F4F8")
    val secondaryBg = if (isDarkUi) Color.parseColor("#1E2128") else Color.WHITE
    val labelPrimary = if (isDarkUi) Color.WHITE else Color.parseColor("#111827")
    val labelSecondary = if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280")

    val root = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(sheetBg)
    }

    // Grabber handle
    val grabber = View(activity).apply {
      background = rounded(if (isDarkUi) Color.parseColor("#4B5563") else Color.parseColor("#CBD5E1"), dp(activity, 2.5f).toFloat())
    }
    root.addView(
      grabber,
      LinearLayout.LayoutParams(dp(activity, 36f), dp(activity, 5f)).apply {
        gravity = Gravity.CENTER_HORIZONTAL
        topMargin = dp(activity, 8f)
      },
    )

    // Header
    val header = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(dp(activity, 16f), dp(activity, 12f), dp(activity, 16f), dp(activity, 12f))
    }

    val toggleBtn = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTextColor(labelPrimary)
      typeface = Typeface.DEFAULT_BOLD
      setPadding(dp(activity, 12f), dp(activity, 7f), dp(activity, 12f), dp(activity, 7f))
      background = rounded(secondaryBg, dp(activity, 18f).toFloat())
      setOnClickListener {
        showGallery = !showGallery
        updateHeader()
        rebuildBody()
        if (showGallery) refreshGallery() else refreshSelectedWidget()
      }
    }
    galleryToggleButton = toggleBtn
    header.addView(toggleBtn)

    val titleStack = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      setPadding(dp(activity, 8f), 0, dp(activity, 8f), 0)
    }
    val title = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      setTextColor(labelPrimary)
      typeface = Typeface.DEFAULT_BOLD
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
    }
    val subtitle = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      setTextColor(labelSecondary)
      typeface = Typeface.MONOSPACE
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
    }
    titleLabel = title
    subtitleLabel = subtitle
    titleStack.addView(title)
    titleStack.addView(subtitle)
    header.addView(titleStack, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

    val closeBtn = TextView(activity).apply {
      text = "✕"
      gravity = Gravity.CENTER
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setTextColor(labelSecondary)
      typeface = Typeface.DEFAULT_BOLD
      background = rounded(secondaryBg, dp(activity, 16f).toFloat())
      contentDescription = "Close widget preview"
      setOnClickListener { close() }
    }
    header.addView(closeBtn, LinearLayout.LayoutParams(dp(activity, 32f), dp(activity, 32f)))
    root.addView(header, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    val divider = View(activity).apply {
      setBackgroundColor(if (isDarkUi) Color.argb(40, 255, 255, 255) else Color.argb(24, 0, 0, 0))
    }
    root.addView(divider, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1))

    val body = FrameLayout(activity)
    bodyContainer = body
    root.addView(body, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

    updateHeader()
    rebuildBody()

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
    val bottomSheet = sheetDialog.findViewById<View>(com.google.android.material.R.id.design_bottom_sheet)
    if (bottomSheet != null) {
      bottomSheet.layoutParams.height = ViewGroup.LayoutParams.MATCH_PARENT
      sheetDialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
      sheetDialog.behavior.skipCollapsed = true
      sheetDialog.behavior.isDraggable = true
      val cornerRadius = dp(activity, 24f).toFloat()
      bottomSheet.post {
        (bottomSheet.background as? MaterialShapeDrawable)?.let { shape ->
          shape.fillColor = ColorStateList.valueOf(sheetBg)
          shape.shapeAppearanceModel = shape.shapeAppearanceModel.toBuilder()
            .setTopLeftCorner(CornerFamily.ROUNDED, cornerRadius)
            .setTopRightCorner(CornerFamily.ROUNDED, cornerRadius)
            .build()
        }
      }
    }
    dialog = sheetDialog
    sheetDialog.show()
  }

  private fun updateHeader() {
    val activity = currentActivity ?: return
    val isDarkUi = isSystemDark(activity)
    val labelSecondary = if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280")
    galleryToggleButton?.text = if (showGallery) "Inspector" else "All (${widgets.size})"
    titleLabel?.text = if (showGallery) "Widget Gallery" else (selectedWidget()?.displayName ?: "Widget Preview")
    if (hotReloadBadge) {
      subtitleLabel?.text = "Hot Reloaded"
      subtitleLabel?.setTextColor(Color.parseColor("#22C55E"))
    } else {
      subtitleLabel?.text = if (showGallery) "${widgets.size} widgets" else (selectedWidget()?.kind ?: "")
      subtitleLabel?.setTextColor(labelSecondary)
    }
  }

  private fun rebuildBody() {
    val activity = currentActivity ?: return
    val body = bodyContainer ?: return
    body.removeAllViews()
    carouselAdapter = null
    pageDotsContainer = null
    familyMetaLabel = null
    urlPillLabel = null
    errorBannerLabel = null
    linkBannerContainer = null
    eventLogContainer = null

    if (widgets.isEmpty()) {
      body.addView(buildEmptyState(activity))
      return
    }
    if (showGallery) {
      body.addView(buildGalleryView(activity))
    } else {
      body.addView(buildInspectorView(activity))
    }
  }

  private fun buildEmptyState(activity: FragmentActivity): View {
    val isDarkUi = isSystemDark(activity)
    return LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(activity, 32f), dp(activity, 48f), dp(activity, 32f), dp(activity, 48f))
      addView(TextView(activity).apply {
        text = "No Widgets Found"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(if (isDarkUi) Color.WHITE else Color.parseColor("#111827"))
      })
      addView(TextView(activity).apply {
        text = "Add a *.widget.tsx file to your widgets/ folder and save to preview it here automatically."
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        gravity = Gravity.CENTER
        setTextColor(if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280"))
        setPadding(0, dp(activity, 8f), 0, 0)
      })
    }
  }

  private fun buildGalleryView(activity: FragmentActivity): View {
    val isDarkUi = isSystemDark(activity)
    val cardBg = if (isDarkUi) Color.parseColor("#1E2128") else Color.WHITE
    val stageBg = if (isDarkUi) Color.parseColor("#161925") else Color.parseColor("#E5E9F3")
    val labelPrimary = if (isDarkUi) Color.WHITE else Color.parseColor("#111827")
    val labelSecondary = if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280")
    val accent = Color.parseColor("#4F46E5")

    val scroll = ScrollView(activity).apply { isNestedScrollingEnabled = true }
    val grid = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(activity, 14f), dp(activity, 14f), dp(activity, 14f), dp(activity, 28f))
    }

    var index = 0
    while (index < widgets.size) {
      val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
      for (col in 0 until 2) {
        val spec = widgets.getOrNull(index + col)
        if (spec == null) {
          row.addView(View(activity), LinearLayout.LayoutParams(0, 1, 1f))
          continue
        }
        val firstFamily = spec.families.firstOrNull() ?: "small"
        val result = rendered[cacheKey(spec.kind, firstFamily)]
        val card = LinearLayout(activity).apply {
          orientation = LinearLayout.VERTICAL
          gravity = Gravity.CENTER_HORIZONTAL
          setPadding(dp(activity, 10f), dp(activity, 10f), dp(activity, 10f), dp(activity, 12f))
          val selected = spec.kind == selectedKind
          background = rounded(cardBg, dp(activity, 20f).toFloat(), if (selected) accent else null, dp(activity, 2f))
          setOnClickListener {
            selectedKind = spec.kind
            selectedFamilyIndex = 0
            entryIndex = 0
            showGallery = false
            updateHeader()
            rebuildBody()
            refreshSelectedWidget()
          }
        }
        val thumbStage = FrameLayout(activity).apply {
          background = rounded(stageBg, dp(activity, 16f).toFloat())
        }
        thumbStage.addView(
          buildWidgetCardView(activity, spec, firstFamily, result, maxWidthDp = 128f, maxHeightDp = 112f, interactive = false),
          FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER),
        )
        card.addView(thumbStage, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(activity, 132f)))
        card.addView(TextView(activity).apply {
          text = spec.displayName
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
          typeface = Typeface.DEFAULT_BOLD
          setTextColor(labelPrimary)
          maxLines = 1
          ellipsize = TextUtils.TruncateAt.END
          setPadding(0, dp(activity, 8f), 0, 0)
        })
        card.addView(TextView(activity).apply {
          val count = spec.families.size
          text = "$count ${if (count == 1) "size" else "sizes"}"
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
          setTextColor(labelSecondary)
        })
        val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
          if (col == 0) marginEnd = dp(activity, 6f) else marginStart = dp(activity, 6f)
          bottomMargin = dp(activity, 12f)
        }
        row.addView(card, lp)
      }
      grid.addView(row)
      index += 2
    }

    scroll.addView(grid)
    return scroll
  }

  private fun buildInspectorView(activity: FragmentActivity): View {
    val widget = selectedWidget() ?: return buildEmptyState(activity)
    val isDarkUi = isSystemDark(activity)
    val cardBg = if (isDarkUi) Color.parseColor("#1E2128") else Color.WHITE
    val stageBg = if (effectiveDark(activity)) Color.parseColor("#161925") else Color.parseColor("#E5E9F3")
    val labelPrimary = if (isDarkUi) Color.WHITE else Color.parseColor("#111827")
    val labelSecondary = if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280")
    val accent = Color.parseColor("#4F46E5")

    val scroll = ScrollView(activity).apply { isNestedScrollingEnabled = true }
    val column = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(0, dp(activity, 10f), 0, dp(activity, 28f))
    }

    // Horizontal widget switcher strip
    if (widgets.size > 1) {
      val stripScroll = HorizontalScrollView(activity).apply { isHorizontalScrollBarEnabled = false }
      val strip = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(dp(activity, 16f), 0, dp(activity, 16f), dp(activity, 10f))
      }
      for (spec in widgets) {
        val active = spec.kind == widget.kind
        val pill = TextView(activity).apply {
          text = spec.displayName
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
          typeface = if (active) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
          setTextColor(if (active) Color.WHITE else labelPrimary)
          setPadding(dp(activity, 13f), dp(activity, 7f), dp(activity, 13f), dp(activity, 7f))
          background = rounded(if (active) accent else cardBg, dp(activity, 18f).toFloat())
          setOnClickListener {
            selectedKind = spec.kind
            selectedFamilyIndex = 0
            entryIndex = 0
            updateHeader()
            rebuildBody()
            refreshSelectedWidget()
          }
        }
        strip.addView(pill, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          marginEnd = dp(activity, 8f)
        })
      }
      stripScroll.addView(strip)
      column.addView(stripScroll)
    }

    // Hero stage (iOS Add Widget style horizontal carousel)
    val stage = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER_HORIZONTAL
      background = rounded(stageBg, dp(activity, 24f).toFloat())
      setPadding(0, dp(activity, 16f), 0, dp(activity, 16f))
    }
    stage.addView(TextView(activity).apply {
      text = widget.displayName
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(if (effectiveDark(activity)) Color.WHITE else Color.parseColor("#111827"))
      gravity = Gravity.CENTER
    })
    if (widget.description.isNotEmpty()) {
      stage.addView(TextView(activity).apply {
        text = widget.description
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(if (effectiveDark(activity)) Color.parseColor("#A1A1AA") else Color.parseColor("#4B5563"))
        gravity = Gravity.CENTER
        maxLines = 2
        ellipsize = TextUtils.TruncateAt.END
        setPadding(dp(activity, 20f), dp(activity, 4f), dp(activity, 20f), dp(activity, 12f))
      })
    }

    val families = widget.families.ifEmpty { listOf("small") }
    val hasLarge = families.any { it == "large" || it == "extraLarge" }
    val carouselHeight = dp(activity, if (hasLarge) 348f else 192f)

    val recycler = RecyclerView(activity).apply {
      val layoutManager = LinearLayoutManager(activity, LinearLayoutManager.HORIZONTAL, false)
      this.layoutManager = layoutManager
      val snapHelper = PagerSnapHelper()
      snapHelper.attachToRecyclerView(this)
      val adapter = FamilyCarouselAdapter(activity, widget, families)
      carouselAdapter = adapter
      this.adapter = adapter
      addOnScrollListener(object : RecyclerView.OnScrollListener() {
        override fun onScrollStateChanged(recyclerView: RecyclerView, newState: Int) {
          if (newState == RecyclerView.SCROLL_STATE_IDLE) {
            val snapped = snapHelper.findSnapView(layoutManager) ?: return
            val pos = layoutManager.getPosition(snapped)
            if (pos in families.indices && pos != selectedFamilyIndex) {
              selectedFamilyIndex = pos
              updateCarouselMeta(activity, widget, families)
            }
          }
        }
      })
      scrollToPosition(selectedFamilyIndex.coerceIn(0, families.lastIndex))
    }
    stage.addView(recycler, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, carouselHeight))

    val meta = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(if (effectiveDark(activity)) Color.WHITE else Color.parseColor("#111827"))
      setPadding(dp(activity, 12f), dp(activity, 5f), dp(activity, 12f), dp(activity, 5f))
      background = rounded(if (effectiveDark(activity)) Color.argb(64, 255, 255, 255) else Color.argb(26, 0, 0, 0), dp(activity, 14f).toFloat())
    }
    familyMetaLabel = meta
    stage.addView(meta, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 8f)
    })

    val dots = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER
    }
    pageDotsContainer = dots
    stage.addView(dots, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 8f)
    })

    val urlPill = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      typeface = Typeface.MONOSPACE
      setTextColor(labelSecondary)
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.MIDDLE
      setPadding(dp(activity, 10f), dp(activity, 4f), dp(activity, 10f), dp(activity, 4f))
      background = rounded(if (effectiveDark(activity)) Color.argb(40, 255, 255, 255) else Color.argb(20, 0, 0, 0), dp(activity, 12f).toFloat())
      visibility = View.GONE
    }
    urlPillLabel = urlPill
    stage.addView(urlPill, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 6f)
      marginStart = dp(activity, 16f)
      marginEnd = dp(activity, 16f)
    })

    val errorBanner = TextView(activity).apply {
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setTextColor(Color.WHITE)
      setPadding(dp(activity, 12f), dp(activity, 8f), dp(activity, 12f), dp(activity, 8f))
      background = rounded(Color.parseColor("#DC2626"), dp(activity, 12f).toFloat())
      visibility = View.GONE
    }
    errorBannerLabel = errorBanner
    stage.addView(errorBanner, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 8f)
      marginStart = dp(activity, 16f)
      marginEnd = dp(activity, 16f)
    })

    column.addView(stage, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      marginStart = dp(activity, 16f)
      marginEnd = dp(activity, 16f)
    })

    // Link banner container
    val linkBox = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = rounded(cardBg, dp(activity, 16f).toFloat())
      setPadding(dp(activity, 12f), dp(activity, 10f), dp(activity, 12f), dp(activity, 10f))
      visibility = View.GONE
    }
    linkBannerContainer = linkBox
    column.addView(linkBox, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 12f)
      marginStart = dp(activity, 16f)
      marginEnd = dp(activity, 16f)
    })
    updateLinkBanner(activity)

    // Preview controls card
    column.addView(buildControlsCard(activity, widget, cardBg, labelPrimary, accent), cardParams(activity))

    // Parameters card
    if (widget.parameters.isNotEmpty()) {
      column.addView(buildParametersCard(activity, widget, cardBg, labelPrimary, labelSecondary, accent), cardParams(activity))
    }

    // Event log card
    val logCard = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      background = rounded(cardBg, dp(activity, 18f).toFloat())
      setPadding(dp(activity, 14f), dp(activity, 14f), dp(activity, 14f), dp(activity, 14f))
    }
    eventLogContainer = logCard
    column.addView(logCard, cardParams(activity))
    updateEventLog(activity)

    updateCarouselMeta(activity, widget, families)
    scroll.addView(column)
    return scroll
  }

  private fun cardParams(activity: FragmentActivity) =
    LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 12f)
      marginStart = dp(activity, 16f)
      marginEnd = dp(activity, 16f)
    }

  private fun buildControlsCard(
    activity: FragmentActivity,
    widget: WidgetSpec,
    cardBg: Int,
    labelPrimary: Int,
    accent: Int,
  ): View {
    val isDarkUi = isSystemDark(activity)
    val pillBg = if (isDarkUi) Color.parseColor("#2B2F3A") else Color.parseColor("#E5E7EB")

    val card = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      background = rounded(cardBg, dp(activity, 18f).toFloat())
      setPadding(dp(activity, 14f), dp(activity, 14f), dp(activity, 14f), dp(activity, 14f))
    }

    val headerRow = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    headerRow.addView(TextView(activity).apply {
      text = "Preview Controls"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(labelPrimary)
    }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    headerRow.addView(TextView(activity).apply {
      text = "Refresh"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(labelPrimary)
      setPadding(dp(activity, 10f), dp(activity, 5f), dp(activity, 10f), dp(activity, 5f))
      background = rounded(pillBg, dp(activity, 14f).toFloat())
      setOnClickListener { refreshWidget(widget.kind) }
    })
    card.addView(headerRow)

    // Mode pills
    card.addView(segmentedRow(activity, listOf("timeline" to "Timeline", "placeholder" to "Placeholder"), mode, pillBg, accent, labelPrimary) { next ->
      mode = next
      rebuildBody()
      refreshWidget(widget.kind)
    }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 10f)
    })

    // Appearance pills
    card.addView(segmentedRow(activity, listOf("system" to "System", "light" to "Light", "dark" to "Dark"), appearance, pillBg, accent, labelPrimary) { next ->
      appearance = next
      rebuildBody()
      refreshWidget(widget.kind)
    }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 8f)
    })

    // Layout direction pills
    card.addView(segmentedRow(activity, listOf("ltr" to "LTR", "rtl" to "RTL"), layoutDirection, pillBg, accent, labelPrimary) { next ->
      layoutDirection = next
      rebuildBody()
      refreshWidget(widget.kind)
    }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(activity, 8f)
    })

    return card
  }

  private fun segmentedRow(
    activity: FragmentActivity,
    items: List<Pair<String, String>>,
    selected: String,
    pillBg: Int,
    accent: Int,
    labelPrimary: Int,
    onSelect: (String) -> Unit,
  ): View {
    val row = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      background = rounded(pillBg, dp(activity, 12f).toFloat())
      setPadding(dp(activity, 3f), dp(activity, 3f), dp(activity, 3f), dp(activity, 3f))
    }
    for ((value, label) in items) {
      val active = value == selected
      val btn = TextView(activity).apply {
        text = label
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        typeface = if (active) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
        setTextColor(if (active) Color.WHITE else labelPrimary)
        setPadding(dp(activity, 8f), dp(activity, 6f), dp(activity, 8f), dp(activity, 6f))
        if (active) background = rounded(accent, dp(activity, 9f).toFloat())
        setOnClickListener { onSelect(value) }
      }
      row.addView(btn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    }
    return row
  }

  private fun buildParametersCard(
    activity: FragmentActivity,
    widget: WidgetSpec,
    cardBg: Int,
    labelPrimary: Int,
    labelSecondary: Int,
    accent: Int,
  ): View {
    val isDarkUi = isSystemDark(activity)
    val pillBg = if (isDarkUi) Color.parseColor("#2B2F3A") else Color.parseColor("#E5E7EB")
    val config = configurations.getOrPut(widget.kind) { mutableMapOf() }

    val card = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      background = rounded(cardBg, dp(activity, 18f).toFloat())
      setPadding(dp(activity, 14f), dp(activity, 14f), dp(activity, 14f), dp(activity, 14f))
    }
    val header = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(TextView(activity).apply {
      text = "Parameters"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(labelPrimary)
    }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    header.addView(TextView(activity).apply {
      text = "Reset"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(accent)
      setOnClickListener {
        configurations.remove(widget.kind)
        rebuildBody()
        refreshWidget(widget.kind)
      }
    })
    card.addView(header)

    if (widget.recommendations.isNotEmpty()) {
      val recScroll = HorizontalScrollView(activity).apply { isHorizontalScrollBarEnabled = false }
      val recRow = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        setPadding(0, dp(activity, 8f), 0, dp(activity, 4f))
      }
      for (rec in widget.recommendations) {
        recRow.addView(TextView(activity).apply {
          text = "✦ ${rec.description}"
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
          setTextColor(accent)
          setPadding(dp(activity, 10f), dp(activity, 6f), dp(activity, 10f), dp(activity, 6f))
          background = rounded(Color.argb(36, 79, 70, 229), dp(activity, 14f).toFloat())
          setOnClickListener {
            configurations[widget.kind] = rec.configuration.toMutableMap()
            rebuildBody()
            refreshWidget(widget.kind)
          }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
          marginEnd = dp(activity, 8f)
        })
      }
      recScroll.addView(recRow)
      card.addView(recScroll)
    }

    for (param in widget.parameters) {
      val value = config[param.name] ?: param.defaultValue
      val row = LinearLayout(activity).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPadding(0, dp(activity, 8f), 0, dp(activity, 2f))
      }
      row.addView(TextView(activity).apply {
        text = param.title
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
        setTextColor(labelPrimary)
      }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))

      when (param.type) {
        "boolean" -> {
          row.addView(MaterialSwitch(activity).apply {
            isChecked = value == "true"
            setOnCheckedChangeListener { _, checked ->
              config[param.name] = if (checked) "true" else "false"
              refreshWidget(widget.kind)
            }
          })
        }
        "enum", "dynamic", "entity" -> {
          if (param.options.isNotEmpty()) {
            val currentIdx = param.options.indexOfFirst { it.value == value }
            val display = if (currentIdx >= 0) param.options[currentIdx].title else "Unset"
            row.addView(TextView(activity).apply {
              text = "$display ▾"
              setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
              setTextColor(labelPrimary)
              setPadding(dp(activity, 10f), dp(activity, 6f), dp(activity, 10f), dp(activity, 6f))
              background = rounded(pillBg, dp(activity, 12f).toFloat())
              setOnClickListener {
                val nextIdx = currentIdx + 1
                if (nextIdx >= param.options.size) {
                  config.remove(param.name)
                } else {
                  config[param.name] = param.options[nextIdx].value
                }
                rebuildBody()
                refreshWidget(widget.kind)
              }
            })
          } else {
            row.addView(parameterEditText(activity, value, param.defaultValue, labelPrimary, labelSecondary, pillBg) { next ->
              if (next.isEmpty()) config.remove(param.name) else config[param.name] = next
              refreshWidget(widget.kind)
            })
          }
        }
        else -> {
          row.addView(parameterEditText(activity, value, param.defaultValue, labelPrimary, labelSecondary, pillBg) { next ->
            if (next.isEmpty()) config.remove(param.name) else config[param.name] = next
            refreshWidget(widget.kind)
          })
        }
      }
      card.addView(row)
    }

    return card
  }

  private fun parameterEditText(
    activity: FragmentActivity,
    value: String?,
    placeholder: String?,
    textColor: Int,
    hintColor: Int,
    bgColor: Int,
    onChange: (String) -> Unit,
  ): EditText = EditText(activity).apply {
    setText(value ?: "")
    hint = placeholder ?: "Unset"
    setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
    setTextColor(textColor)
    setHintTextColor(hintColor)
    gravity = Gravity.END
    setSingleLine(true)
    background = rounded(bgColor, dp(activity, 10f).toFloat())
    setPadding(dp(activity, 10f), dp(activity, 6f), dp(activity, 10f), dp(activity, 6f))
    layoutParams = LinearLayout.LayoutParams(dp(activity, 150f), ViewGroup.LayoutParams.WRAP_CONTENT)
    addTextChangedListener(object : TextWatcher {
      override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
      override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
      override fun afterTextChanged(s: Editable?) {
        onChange(s?.toString() ?: "")
      }
    })
  }

  private fun updateCarouselMeta(activity: FragmentActivity, widget: WidgetSpec, families: List<String>) {
    val safeIndex = selectedFamilyIndex.coerceIn(0, families.lastIndex)
    val family = families[safeIndex]
    val (w, h) = familyDimensionsDp(family)
    val result = rendered[cacheKey(widget.kind, family)]
    val label = familyDisplayLabel(family)
    val relevance = result?.relevanceScore?.let { " · Relevance ${it.toInt()}" } ?: ""
    familyMetaLabel?.text = "$label · ${w.toInt()}×${h.toInt()}dp$relevance"

    val dots = pageDotsContainer
    if (dots != null) {
      dots.removeAllViews()
      if (families.size > 1) {
        val activeColor = if (effectiveDark(activity)) Color.WHITE else Color.parseColor("#111827")
        val inactiveColor = Color.argb(60, Color.red(activeColor), Color.green(activeColor), Color.blue(activeColor))
        for (i in families.indices) {
          val size = dp(activity, if (i == safeIndex) 8f else 6.5f)
          val dot = View(activity).apply {
            background = rounded(if (i == safeIndex) activeColor else inactiveColor, size / 2f)
          }
          dots.addView(dot, LinearLayout.LayoutParams(size, size).apply {
            marginStart = dp(activity, 3.5f)
            marginEnd = dp(activity, 3.5f)
          })
        }
      }
    }

    val url = result?.url
    val urlPill = urlPillLabel
    if (urlPill != null) {
      if (url != null) {
        urlPill.visibility = View.VISIBLE
        urlPill.text = "🔗 $url"
        urlPill.setOnClickListener { recordLink(url, widget.kind) }
      } else {
        urlPill.visibility = View.GONE
      }
    }

    val err = result?.error
    val errorView = errorBannerLabel
    if (errorView != null) {
      if (!err.isNullOrEmpty()) {
        errorView.visibility = View.VISIBLE
        errorView.text = err
      } else {
        errorView.visibility = View.GONE
      }
    }
  }

  private fun updateLinkBanner(activity: FragmentActivity) {
    val container = linkBannerContainer ?: return
    val link = latestLink
    container.removeAllViews()
    if (link == null) {
      container.visibility = View.GONE
      return
    }
    val isDarkUi = isSystemDark(activity)
    container.visibility = View.VISIBLE
    val textCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
    textCol.addView(TextView(activity).apply {
      text = "Widget Link (${link.second})"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(if (isDarkUi) Color.WHITE else Color.parseColor("#111827"))
    })
    textCol.addView(TextView(activity).apply {
      text = link.first
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      typeface = Typeface.MONOSPACE
      setTextColor(if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280"))
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.MIDDLE
    })
    container.addView(textCol, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    container.addView(TextView(activity).apply {
      text = "Open"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(Color.WHITE)
      setPadding(dp(activity, 12f), dp(activity, 6f), dp(activity, 12f), dp(activity, 6f))
      background = rounded(Color.parseColor("#4F46E5"), dp(activity, 14f).toFloat())
      setOnClickListener {
        runCatching {
          val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link.first)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
          activity.startActivity(intent)
        }
      }
    })
  }

  private fun updateEventLog(activity: FragmentActivity) {
    val container = eventLogContainer ?: return
    val isDarkUi = isSystemDark(activity)
    val labelPrimary = if (isDarkUi) Color.WHITE else Color.parseColor("#111827")
    val labelSecondary = if (isDarkUi) Color.parseColor("#9CA3AF") else Color.parseColor("#6B7280")
    container.removeAllViews()

    val header = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }
    header.addView(TextView(activity).apply {
      text = "Interaction Log"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      typeface = Typeface.DEFAULT_BOLD
      setTextColor(labelPrimary)
    }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
    if (events.isNotEmpty()) {
      header.addView(TextView(activity).apply {
        text = "Clear"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(labelSecondary)
        setOnClickListener {
          events.clear()
          latestLink = null
          updateLinkBanner(activity)
          updateEventLog(activity)
        }
      })
    }
    container.addView(header)

    if (events.isEmpty()) {
      container.addView(TextView(activity).apply {
        text = "Tap buttons, toggles, or links inside the widget above to test interactive actions live."
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        setTextColor(labelSecondary)
        setPadding(0, dp(activity, 6f), 0, 0)
      })
      return
    }

    for (entry in events.take(10)) {
      val row = LinearLayout(activity).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(0, dp(activity, 6f), 0, 0)
      }
      row.addView(TextView(activity).apply {
        text = "${entry.timestamp}  ${entry.title}"
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        typeface = Typeface.DEFAULT_BOLD
        setTextColor(if (entry.isError) Color.parseColor("#EF4444") else labelPrimary)
      })
      if (entry.detail != null) {
        row.addView(TextView(activity).apply {
          text = entry.detail
          setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
          typeface = Typeface.MONOSPACE
          setTextColor(labelSecondary)
        })
      }
      container.addView(row)
    }
  }

  private fun buildWidgetCardView(
    activity: FragmentActivity,
    widget: WidgetSpec,
    family: String,
    result: AndroidWidgetPreviewRenderResult?,
    maxWidthDp: Float,
    maxHeightDp: Float,
    interactive: Boolean,
  ): View {
    val (nativeW, nativeH) = familyDimensionsDp(family)
    val scale = minOf(1f, minOf(maxWidthDp / nativeW, maxHeightDp / nativeH))
    val widthPx = dp(activity, nativeW * scale)
    val heightPx = dp(activity, nativeH * scale)
    val isLock = family.startsWith("accessory")
    val radiusPx = dp(activity, if (family == "accessoryCircular") nativeW * scale / 2f else if (isLock) 12f else 22f).toFloat()

    val card = FrameLayout(activity).apply {
      layoutParams = FrameLayout.LayoutParams(widthPx, heightPx, Gravity.CENTER)
      elevation = dp(activity, if (isLock) 2f else 8f).toFloat()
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
          onLink = { url -> recordLink(url, widget.kind) },
        ),
      )
      renderedView.layoutDirection = if (layoutDirection == "rtl") View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
      card.addView(renderedView, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
    } else {
      card.setBackgroundColor(if (effectiveDark(activity)) Color.parseColor("#27272A") else Color.WHITE)
      card.addView(
        ProgressBar(activity),
        FrameLayout.LayoutParams(dp(activity, 28f), dp(activity, 28f), Gravity.CENTER),
      )
    }

    if (isLock) {
      val backdrop = FrameLayout(activity).apply {
        background = rounded(Color.argb(176, 0, 0, 0), dp(activity, 18f).toFloat())
        setPadding(dp(activity, 16f), dp(activity, 12f), dp(activity, 16f), dp(activity, 12f))
      }
      backdrop.addView(card)
      return backdrop
    }
    return card
  }

  private class FamilyCarouselAdapter(
    private val activity: FragmentActivity,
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
      val screenWidthDp = activity.resources.displayMetrics.widthPixels / activity.resources.displayMetrics.density
      val maxWidthDp = (screenWidthDp - 64f).coerceAtLeast(150f)
      val maxHeightDp = if (families.any { it == "large" || it == "extraLarge" }) 328f else 172f
      val card = buildWidgetCardView(activity, widget, family, result, maxWidthDp, maxHeightDp, interactive = true)
      holder.container.addView(
        card,
        FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER),
      )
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
    if (showGallery) {
      rebuildBody()
      return
    }
    val widget = selectedWidget() ?: return
    if (widget.kind != kind) return
    carouselAdapter?.notifyDataSetChanged()
    updateCarouselMeta(activity, widget, widget.families.ifEmpty { listOf("small") })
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
            appendEvent("Action failed", error.message ?: error.toString(), isError = true)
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
      parts.add("payload=${parsed.get("payload")}")
    }
    appendEvent(name, parts.takeIf { it.isNotEmpty() }?.joinToString(" · "), isError = !ok)
  }

  private fun recordLink(url: String, kind: String) {
    val activity = currentActivity ?: return
    latestLink = url to kind
    appendEvent("Link tapped", url, isError = false)
    updateLinkBanner(activity)
  }

  private fun appendEvent(title: String, detail: String?, isError: Boolean) {
    val time = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
    events.add(0, EventEntry(time, title, detail, isError))
    while (events.size > 25) events.removeAt(events.lastIndex)
    currentActivity?.let { updateEventLog(it) }
  }

  private fun cacheKey(kind: String, family: String) = "$kind::$family"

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
    "accessoryCircular" -> "Lock Screen Circular"
    "accessoryRectangular" -> "Lock Screen Rectangular"
    "accessoryInline" -> "Lock Screen Inline"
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
