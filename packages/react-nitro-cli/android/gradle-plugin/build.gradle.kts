plugins {
  kotlin("jvm") version "2.2.0"
  `java-gradle-plugin`
}
repositories { google(); mavenCentral() }
dependencies {
  implementation("com.android.tools.build:gradle:8.13.2")
  implementation("com.android.tools:sdk-common:31.13.2")
  implementation("com.google.code.gson:gson:2.11.0")
  compileOnly("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.0")
}
kotlin { jvmToolchain(17) }
gradlePlugin {
  plugins {
    create("reactNitroApp") {
      id = "com.margelo.reactnitro"
      implementationClass = "com.margelo.reactnitro.gradle.ReactNitroAppPlugin"
    }
  }
}
