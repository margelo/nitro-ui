package com.margelo.reactnitro.runtime

/** Release builds run the bundled JavaScript, so their copy has no dev tools in it. */
internal object DevServerStart {
  // NitroActivity calls this only in Debug builds.
  @Suppress("UNUSED_PARAMETER")
  fun start(activity: NitroActivity) {}
}
