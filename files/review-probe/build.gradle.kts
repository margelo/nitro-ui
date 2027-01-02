plugins { kotlin("jvm") version "2.2.0" }
repositories { google(); mavenCentral() }
dependencies {
  implementation(gradleApi())
  implementation("com.android.tools.build:gradle:8.13.2")
  implementation("com.android.tools:sdk-common:31.13.2")
  implementation("com.google.code.gson:gson:2.11.0")
  compileOnly("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.0")
  testImplementation(kotlin("test"))
}
kotlin { jvmToolchain(17) }
sourceSets { main { kotlin.srcDir("../packages/nitro-ui-cli/android/gradle-plugin/src/main/kotlin") } }
tasks.test {
  outputs.upToDateWhen { false }
  testLogging { showStandardStreams = true; events("passed", "failed") }
}
