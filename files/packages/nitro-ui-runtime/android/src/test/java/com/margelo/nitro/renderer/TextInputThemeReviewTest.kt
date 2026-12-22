package com.margelo.nitro.renderer

import android.widget.EditText
import android.widget.FrameLayout
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.core.Callback
import com.margelo.nitro.core.RuntimeResources
import com.margelo.nitro.navigation.ShadowLayoutNode
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.android.controller.ActivityController
import org.robolectric.annotation.Config
import org.robolectric.annotation.LooperMode

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], shadows = [ShadowLayoutNode::class])
@LooperMode(LooperMode.Mode.PAUSED)
class TextInputThemeReviewTest {
  private var controller: ActivityController<FragmentActivity>? = null

  private fun attach() {
    val c = Robolectric.buildActivity(FragmentActivity::class.java)
    controller = c
    val activity = c.get()
    activity.setTheme(com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar)
    c.setup()
    activity.setContentView(FrameLayout(activity))
    AndroidHost.attach(activity) {}
    RuntimeResources.setActive(true)
  }

  private fun detach(preserve: Boolean) {
    val c = controller ?: return
    AndroidHost.detach(c.get(), preserve)
    c.pause(); c.stop(); c.destroy()
    controller = null
  }

  @After fun close() { detach(preserve = false); RuntimeResources.close() }

  private val HybridTextInput.editor: EditText get() = nativeState.view as EditText

  private fun check(step: String, mounted: List<HybridTextInput>) {
    val fresh = HybridTextInput.create(multiline = false).editor
    for ((i, m) in mounted.withIndex()) {
      println("REVIEW $step input$i text=${Integer.toHexString(m.editor.currentTextColor)} fresh=${Integer.toHexString(fresh.currentTextColor)} highlight=${Integer.toHexString(m.editor.highlightColor)} freshHighlight=${Integer.toHexString(fresh.highlightColor)}")
    }
    for ((i, m) in mounted.withIndex()) {
      assertEquals("$step text $i", fresh.currentTextColor, m.editor.currentTextColor)
      assertEquals("$step highlight $i", fresh.highlightColor, m.editor.highlightColor)
    }
  }

  @Test
  fun successiveTogglesAndMultilineFollowTheTheme() {
    RuntimeEnvironment.setQualifiers("notnight")
    attach()
    val single = HybridTextInput.create(multiline = false)
    val multi = HybridTextInput.create(multiline = true)
    var layouts = 0
    single.addOnLayoutInvalidatedListener(Callback.native { layouts++; Unit })
    val light = single.editor.currentTextColor
    check("light", listOf(single, multi))

    detach(preserve = true)
    RuntimeEnvironment.setQualifiers("night")
    attach()
    check("dark", listOf(single, multi))
    assertNotEquals(light, single.editor.currentTextColor)

    detach(preserve = true)
    RuntimeEnvironment.setQualifiers("notnight")
    attach()
    check("lightAgain", listOf(single, multi))
    assertEquals(light, single.editor.currentTextColor)
    println("REVIEW themeOnlyLayouts=$layouts")
    assertEquals(0, layouts)
  }

  @Test
  fun inputCreatedWhileDetachedFollowsTheNextActivity() {
    RuntimeEnvironment.setQualifiers("notnight")
    attach()
    detach(preserve = true)
    val created = HybridTextInput.create(multiline = false)
    println("REVIEW detachedCreated text=${Integer.toHexString(created.editor.currentTextColor)}")
    RuntimeEnvironment.setQualifiers("night")
    attach()
    check("createdWhileDetached", listOf(created))
  }
}
