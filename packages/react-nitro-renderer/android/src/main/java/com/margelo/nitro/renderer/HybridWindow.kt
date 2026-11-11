package com.margelo.nitro.renderer

class HybridWindow
private constructor(
  private val scene: HybridWindowScene,
  private val controller: HybridViewController,
) : HybridWindowSpec() {
  override val screen: HybridScreenSpec = HybridScreen()
  private val splashScreen = WindowSplashScreen()

  override fun showSplashScreen(resourceName: String) = splashScreen.show(resourceName)

  override fun hideSplashScreen() = splashScreen.hide()

  override fun dispose() {
    splashScreen.close()
    super.dispose()
  }

  override fun makeKeyAndVisible() {
    if (controller.fragment.isAdded) return
    val activity = AndroidHost.activity
    val container = activity.findViewById<android.view.ViewGroup>(android.R.id.content)
    check(container.childCount == 1) { "The Activity must contain the React Nitro root container." }
    val root = container.getChildAt(0)
    val transaction = activity.supportFragmentManager.beginTransaction()
    transaction.replace(root.id, controller.fragment)
    transaction.commitNow()
    controller.restorePresentations()
    root.requestApplyInsets()
  }

  companion object : HybridWindowSpec.Companion {
    override fun constructor(
      scene: HybridWindowSceneSpec,
      rootViewController: HybridViewControllerSpec,
    ): HybridWindow {
      require(scene is HybridWindowScene && rootViewController is HybridViewController) {
        "Expected Android window scene and controller."
      }
      val empty = scene.registeredWindows.isEmpty()
      require(empty) { "Android supports one window per Activity." }
      val window = HybridWindow(scene, rootViewController)
      scene.registeredWindows.add(window)
      return window
    }
  }
}
