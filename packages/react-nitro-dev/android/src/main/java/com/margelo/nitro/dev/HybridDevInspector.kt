package com.margelo.nitro.dev

import android.annotation.SuppressLint
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.LayerDrawable
import android.os.Build
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.TextView
import com.margelo.nitro.renderer.AndroidHost
import org.json.JSONArray
import org.json.JSONObject

// Nitro calls these synchronous methods on the runtime's main thread.
class HybridDevInspector : HybridDevInspectorSpec() {
  companion object : HybridDevInspectorSpec.Companion {
    // ANDROID_ID is scoped to the app's signing key and user, which suits a local dev tool.
    @SuppressLint("HardwareIds")
    override fun getDevice(): DevDevice {
      val context = AndroidHost.context
      val id = Settings.Secure.getString(context.contentResolver, Settings.Secure.ANDROID_ID) ?: Build.FINGERPRINT
      val emulator = Build.FINGERPRINT.contains("generic") || Build.PRODUCT.contains("sdk")
      val model = "${Build.MANUFACTURER} ${Build.MODEL}"
      return DevDevice(id, if (emulator) "$model (Emulator)" else model, Build.VERSION.RELEASE)
    }

    override fun describeViews(): String {
      val activity = AndroidHost.activity
      val root = JSONObject()
        .put("platform", "android")
        .put("unit", "px")
        .put("scale", activity.resources.displayMetrics.density.toDouble())
        .put("windows", JSONArray().put(JSONObject().put("key", true).put("root", describe(activity.window.decorView))))
      return root.toString()
    }

    private fun describe(view: View): JSONObject {
      val location = IntArray(2)
      view.getLocationInWindow(location)
      val props = JSONObject()
      describeBackground(view.background, props)
      if (view.id != View.NO_ID) {
        val name = runCatching { view.resources.getResourceEntryName(view.id) }.getOrNull()
        props.put("id", name ?: "#${Integer.toHexString(view.id)}")
      }
      if (view.elevation != 0f) props.put("elevation", view.elevation.toDouble())
      if (view.isClickable) props.put("clickable", true)
      if (view.clipToOutline) props.put("clipToOutline", true)
      view.contentDescription?.let { props.put("contentDescription", it.toString()) }
      if (view.paddingLeft != 0 || view.paddingTop != 0 || view.paddingRight != 0 || view.paddingBottom != 0) {
        props.put("padding", JSONArray(listOf(view.paddingLeft, view.paddingTop, view.paddingRight, view.paddingBottom)))
      }
      when (view) {
        is TextView -> {
          props.put("text", view.text?.toString() ?: "")
          props.put("textSize", view.textSize.toDouble())
          props.put("textColor", hex(view.currentTextColor))
          if (view.maxLines != Int.MAX_VALUE) props.put("maxLines", view.maxLines)
        }
        is ImageView -> view.drawable?.let { props.put("imageSize", JSONArray(listOf(it.intrinsicWidth, it.intrinsicHeight))) }
      }
      if (view.visibility != View.VISIBLE) props.put("visibility", if (view.visibility == View.GONE) "gone" else "invisible")

      val node = JSONObject()
        .put("type", view.javaClass.name)
        .put("baseType", frameworkBase(view))
        .put("frame", JSONArray(listOf(location[0], location[1], view.width, view.height)))
        .put("hidden", view.visibility != View.VISIBLE)
        .put("alpha", view.alpha.toDouble())
      if (props.length() > 0) node.put("props", props)
      if (view is ViewGroup && view.childCount > 0) {
        val children = JSONArray()
        for (index in 0 until view.childCount) children.put(describe(view.getChildAt(index)))
        node.put("children", children)
      }
      return node
    }

    // React Nitro paints backgrounds with a GradientDrawable, inside a LayerDrawable for gradients;
    // framework views mostly use ColorDrawable.
    private fun describeBackground(drawable: Drawable?, props: JSONObject) {
      when (drawable) {
        null -> return
        is ColorDrawable -> props.put("backgroundColor", hex(drawable.color))
        is GradientDrawable -> {
          drawable.color?.defaultColor?.let { props.put("backgroundColor", hex(it)) }
          if (drawable.cornerRadius > 0f) props.put("cornerRadius", drawable.cornerRadius.toDouble())
        }
        is LayerDrawable -> {
          props.put("background", "LayerDrawable(${drawable.numberOfLayers} layers)")
          val layer = (0 until drawable.numberOfLayers).map(drawable::getDrawable).firstOrNull { it is GradientDrawable }
          if (layer != null) describeBackground(layer, props)
        }
        else -> props.put("background", drawable.javaClass.simpleName)
      }
    }

    // The nearest Android framework class, so custom views show what they build on.
    private fun frameworkBase(view: View): String {
      var current: Class<*>? = view.javaClass
      while (current != null) {
        if (current.name.startsWith("android.")) return current.name
        current = current.superclass
      }
      return View::class.java.name
    }

    private fun hex(color: Int): String =
      "#%02x%02x%02x%02x".format((color shr 16) and 0xff, (color shr 8) and 0xff, color and 0xff, (color ushr 24) and 0xff)
  }
}
