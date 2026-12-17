package com.margelo.nitro.widgets

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.service.quicksettings.TileService
import android.text.InputType
import android.util.TypedValue
import android.view.ViewGroup
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.Switch
import android.widget.TextView
import org.json.JSONArray
import org.json.JSONObject

/**
 * Configuration activity launched when the user adds/reconfigures a parameterized Android widget
 * (`ACTION_APPWIDGET_CONFIGURE`) or long-presses a configurable Quick Settings Tile
 * (`ACTION_QS_TILE_PREFERENCES`). Reads the generated schema from `assets/NitroWidgetSchemas/<kind>.json`,
 * lets the user edit each parameter, saves values in [NitroWidgetStore], and triggers a live refresh.
 */
class NitroWidgetConfigActivity : Activity() {
  private var appWidgetId: Int = AppWidgetManager.INVALID_APPWIDGET_ID
  private var isTilePreferences: Boolean = false
  private var widgetKind: String? = null
  private val fieldReaders = mutableListOf<Pair<String, () -> String>>()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    HybridAndroidWidgets.initialize(this)
    setResult(RESULT_CANCELED)

    val action = intent?.action
    isTilePreferences = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && action == TileService.ACTION_QS_TILE_PREFERENCES

    val kind: String?
    if (isTilePreferences) {
      kind = resolveTileKind(intent)
    } else {
      appWidgetId = intent?.extras?.getInt(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        ?: AppWidgetManager.INVALID_APPWIDGET_ID
      if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
        finish()
        return
      }
      kind = resolveKind(appWidgetId)
    }
    if (kind == null) {
      finish()
      return
    }
    widgetKind = kind

    val schema = readSchema(kind)
    if (schema == null) {
      finishWithSuccess(kind)
      return
    }

    val rawSaved = if (isTilePreferences) {
      NitroWidgetStore.getControlConfiguration(this, kind)
    } else {
      NitroWidgetStore.getWidgetConfiguration(this, kind, appWidgetId)
    }
    val saved = rawSaved?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()

    val dp = resources.displayMetrics.density
    fun px(value: Int) = (value * dp).toInt()

    val root = ScrollView(this).apply {
      isFillViewport = true
      setBackgroundColor(Color.WHITE)
    }
    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(px(20), px(48), px(20), px(24))
    }
    root.addView(container, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))

    val title = TextView(this).apply {
      text = schema.optString("displayName", kind)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
      setTypeface(null, Typeface.BOLD)
      setTextColor(Color.parseColor("#111827"))
    }
    container.addView(title)

    val description = schema.optString("description", "")
    if (description.isNotEmpty()) {
      val subtitle = TextView(this).apply {
        text = description
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        setTextColor(Color.parseColor("#4B5563"))
        setPadding(0, px(4), 0, px(16))
      }
      container.addView(subtitle)
    }

    val parameters = schema.optJSONArray("parameters") ?: JSONArray()
    for (index in 0 until parameters.length()) {
      val param = parameters.optJSONObject(index) ?: continue
      val name = param.optString("name", "")
      if (name.isEmpty()) continue
      val paramTitle = param.optString("title", name)
      val type = param.optString("type", "string")
      val savedRaw = saved.optStringOrNull(name)

      val label = TextView(this).apply {
        text = paramTitle
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
        setTypeface(null, Typeface.BOLD)
        setTextColor(Color.parseColor("#1F2937"))
        setPadding(0, px(12), 0, px(4))
      }
      container.addView(label)

      when (type) {
        "boolean" -> {
          val initial = savedRaw?.let { it == "true" } ?: param.optBoolean("default", false)
          val toggle = Switch(this).apply { isChecked = initial }
          container.addView(toggle)
          fieldReaders.add(name to { if (toggle.isChecked) "true" else "false" })
        }
        "number" -> {
          val initial = savedRaw ?: if (param.has("default") && !param.isNull("default")) param.optDouble("default", 0.0).toString() else "0"
          val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
            setText(initial)
          }
          container.addView(input)
          fieldReaders.add(name to { input.text.toString().trim() })
        }
        "entity" -> {
          val options = NitroWidgetStore.getParameterOptions(this, kind, name)
            ?.let { runCatching { JSONArray(it) }.getOrNull() }
            ?: JSONArray()
          val rawPayloads = mutableListOf<String>()
          val ids = mutableListOf<String>()
          val titles = mutableListOf<String>()
          for (optIndex in 0 until options.length()) {
            val opt = options.optJSONObject(optIndex) ?: continue
            val id = opt.optStringOrNull("id") ?: opt.optStringOrNull("value") ?: continue
            if (id.isEmpty()) continue
            val optTitle = opt.optString("title", id)
            val subtitle = opt.optStringOrNull("subtitle")
            ids.add(id)
            rawPayloads.add(opt.toString())
            titles.add(if (subtitle != null && subtitle.isNotEmpty()) "$optTitle - $subtitle" else optTitle)
          }
          if (ids.isEmpty()) {
            val empty = TextView(this).apply {
              text = "No entities available yet"
              setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
              setTextColor(Color.parseColor("#6B7280"))
            }
            container.addView(empty)
            fieldReaders.add(name to { savedRaw ?: "" })
          } else {
            val spinner = Spinner(this).apply {
              adapter = ArrayAdapter(this@NitroWidgetConfigActivity, android.R.layout.simple_spinner_dropdown_item, titles)
            }
            val savedId = savedRaw?.let { runCatching { JSONObject(it) }.getOrNull() }?.let {
              it.optStringOrNull("id") ?: it.optStringOrNull("value")
            }
            val selectedIndex = if (savedId != null) ids.indexOf(savedId).coerceAtLeast(0) else 0
            spinner.setSelection(selectedIndex)
            container.addView(spinner)
            fieldReaders.add(name to {
              val pos = spinner.selectedItemPosition
              if (pos in rawPayloads.indices) rawPayloads[pos] else rawPayloads.first()
            })
          }
        }
        "enum", "dynamic" -> {
          val options = if (type == "dynamic") {
            NitroWidgetStore.getParameterOptions(this, kind, name)
              ?.let { runCatching { JSONArray(it) }.getOrNull() }
              ?: JSONArray()
          } else {
            param.optJSONArray("options") ?: JSONArray()
          }
          val values = mutableListOf<String>()
          val titles = mutableListOf<String>()
          for (optIndex in 0 until options.length()) {
            val opt = options.optJSONObject(optIndex) ?: continue
            val value = opt.optString("value", "")
            if (value.isEmpty()) continue
            values.add(value)
            titles.add(opt.optString("title", value))
          }
          if (values.isEmpty()) {
            val empty = TextView(this).apply {
              text = "No options available yet"
              setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
              setTextColor(Color.parseColor("#6B7280"))
            }
            container.addView(empty)
            fieldReaders.add(name to { savedRaw ?: "" })
          } else {
            val spinner = Spinner(this).apply {
              adapter = ArrayAdapter(this@NitroWidgetConfigActivity, android.R.layout.simple_spinner_dropdown_item, titles)
            }
            val defaultValue = savedRaw ?: param.optStringOrNull("default") ?: values.first()
            val selectedIndex = values.indexOf(defaultValue).coerceAtLeast(0)
            spinner.setSelection(selectedIndex)
            container.addView(spinner)
            fieldReaders.add(name to {
              val pos = spinner.selectedItemPosition
              if (pos in values.indices) values[pos] else values.first()
            })
          }
        }
        "enumArray" -> {
          val options = param.optJSONArray("options") ?: JSONArray()
          val initialSelected = mutableSetOf<String>()
          val rawArray = savedRaw?.let { runCatching { JSONArray(it) }.getOrNull() } ?: param.optJSONArray("default")
          if (rawArray != null) {
            for (i in 0 until rawArray.length()) {
              initialSelected.add(rawArray.optString(i))
            }
          }
          val checks = mutableListOf<Pair<String, CheckBox>>()
          for (optIndex in 0 until options.length()) {
            val opt = options.optJSONObject(optIndex) ?: continue
            val value = opt.optString("value", "")
            if (value.isEmpty()) continue
            val box = CheckBox(this).apply {
              text = opt.optString("title", value)
              isChecked = initialSelected.contains(value)
            }
            container.addView(box)
            checks.add(value to box)
          }
          fieldReaders.add(name to {
            val selected = JSONArray()
            for ((value, box) in checks) {
              if (box.isChecked) selected.put(value)
            }
            selected.toString()
          })
        }
        else -> {
          val initial = savedRaw ?: param.optStringOrNull("default") ?: ""
          val input = EditText(this).apply {
            inputType = when (type) {
              "url" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
              else -> InputType.TYPE_CLASS_TEXT
            }
            if (type == "date") hint = "YYYY-MM-DD"
            setText(initial)
          }
          container.addView(input)
          fieldReaders.add(name to { input.text.toString() })
        }
      }
    }

    val saveButton = Button(this).apply {
      text = if (isTilePreferences) "Save Tile" else "Save Widget"
      setOnClickListener {
        val result = JSONObject()
        for ((name, read) in fieldReaders) {
          result.put(name, read())
        }
        if (isTilePreferences) {
          NitroWidgetStore.setControlConfiguration(this@NitroWidgetConfigActivity, kind, result.toString())
        } else {
          NitroWidgetStore.setWidgetConfiguration(this@NitroWidgetConfigActivity, kind, appWidgetId, result.toString())
        }
        finishWithSuccess(kind)
      }
    }
    val buttonParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
      topMargin = px(24)
    }
    container.addView(saveButton, buttonParams)

    setContentView(root)
  }

  private fun finishWithSuccess(kind: String) {
    if (isTilePreferences) {
      NitroWidgetStore.requestControlUpdate(this, kind)
      setResult(RESULT_OK)
      finish()
      return
    }
    NitroWidgetStore.requestUpdate(this, kind)
    val resultIntent = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
    setResult(RESULT_OK, resultIntent)
    finish()
  }

  private fun resolveTileKind(launchIntent: Intent?): String? {
    if (launchIntent == null) return null
    val component = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      launchIntent.getParcelableExtra(Intent.EXTRA_COMPONENT_NAME, ComponentName::class.java)
    } else {
      @Suppress("DEPRECATION")
      launchIntent.getParcelableExtra(Intent.EXTRA_COMPONENT_NAME)
    }
    if (component != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      val service = runCatching { Class.forName(component.className).getDeclaredConstructor().newInstance() }.getOrNull()
      if (service is NitroTileService) return service.kind
    }
    return launchIntent.getStringExtra("nitro.control.kind")
  }

  private fun resolveKind(widgetId: Int): String? {
    val info = AppWidgetManager.getInstance(this).getAppWidgetInfo(widgetId) ?: return null
    val receiver = runCatching { Class.forName(info.provider.className).getDeclaredConstructor().newInstance() }.getOrNull()
    return (receiver as? NitroGlanceReceiver)?.kind
  }

  private fun readSchema(kind: String): JSONObject? {
    val path = "NitroWidgetSchemas/$kind.json"
    val raw = runCatching { assets.open(path).bufferedReader().use { it.readText() } }.getOrNull() ?: return null
    return runCatching { JSONObject(raw) }.getOrNull()
  }
}
