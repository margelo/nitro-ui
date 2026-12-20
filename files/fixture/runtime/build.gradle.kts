plugins {
  id("com.android.library")
  id("com.margelo.nitroui")
}
android {
  namespace = "com.example.fixtureruntime"
  compileSdk = (providers.gradleProperty("fixtureCompileSdk").orNull ?: "35").toInt()
}
