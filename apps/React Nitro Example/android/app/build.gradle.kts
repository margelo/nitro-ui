plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
  id("com.margelo.reactnitro")
}

val typographyAssets = tasks.register<Sync>("syncTypographyAssets") {
  from("../../React Nitro Example/Fonts") { into("fonts") }
  into(layout.buildDirectory.dir("generated/typographyAssets"))
}

tasks.named("preBuild") {
  dependsOn(typographyAssets)
}

android {
  sourceSets["main"].assets.srcDir(typographyAssets)
  namespace = "com.margelo.reactnitro.example"
  compileSdk = 36
  ndkVersion = "29.0.14206865"
  defaultConfig {
    applicationId = "com.margelo.reactnitro.example"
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
