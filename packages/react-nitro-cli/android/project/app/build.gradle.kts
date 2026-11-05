plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
  id("com.margelo.reactnitro")
}

android {
  namespace = "__APPLICATION_ID__"
  compileSdk = 36
  ndkVersion = "29.0.14206865"
  defaultConfig {
    applicationId = "__APPLICATION_ID__"
    minSdk = 26
    targetSdk = 36
    versionCode = 1
    versionName = "1.0"
  }
}

dependencies {
  val runtime = project(":runtime")
  implementation(runtime)
}
