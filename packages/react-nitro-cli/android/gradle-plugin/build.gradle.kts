plugins {
  groovy
  `java-gradle-plugin`
}
repositories { google(); mavenCentral() }
dependencies {
  implementation("com.android.tools.build:gradle:8.13.2")
  implementation("com.android.tools:sdk-common:31.13.2")
}
java { toolchain.languageVersion.set(JavaLanguageVersion.of(17)) }
gradlePlugin {
  plugins {
    create("reactNitroApp") {
      id = "com.margelo.reactnitro"
      implementationClass = "com.margelo.reactnitro.gradle.ReactNitroAppPlugin"
    }
  }
}
