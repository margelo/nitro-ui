pluginManagement {
  includeBuild("../packages/nitro-ui-cli/android/gradle-plugin")
  repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
  repositories { google(); mavenCentral() }
}
rootProject.name = "cc-fixture"
