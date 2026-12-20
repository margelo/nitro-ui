plugins {
  id("com.android.library")
  id("com.margelo.nitroui")
}
android {
  namespace = "com.example.fixtureruntime"
  compileSdk = (providers.gradleProperty("fixtureCompileSdk").orNull ?: "35").toInt()
}
// The fixture has no CMake build, which production (release) variants require; only debug is under test.
androidComponents {
  beforeVariants(selector().withBuildType("release")) { it.enable = false }
}
