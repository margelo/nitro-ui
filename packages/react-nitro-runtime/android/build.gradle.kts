import groovy.json.JsonSlurper

plugins {
  id("com.android.library")
  id("org.jetbrains.kotlin.android")
}

val repository = projectDir.resolve("../../..")
val nitroManifest = repository.resolve("node_modules/nitro-core/package.json")

fun readNitroVersion(manifest: File): String {
  val parser = JsonSlurper()
  val metadata = parser.parse(manifest)
  check(metadata is Map<*, *>) { "Nitro Core's package manifest must be an object." }
  val version = metadata["version"]
  check(version is String) { "Nitro Core's package manifest must contain a version." }
  return version
}

val nitroVersion = readNitroVersion(nitroManifest)
val packages =
  listOf(
    "react-nitro-core",
    "react-nitro-networking",
    "react-nitro-renderer",
    "react-nitro-navigation",
  )
val abiList = providers.gradleProperty("reactNitroAbis").getOrElse("arm64-v8a,x86_64")
val supportedAbis = abiList.split(",")

android {
  namespace = "com.margelo.reactnitro.runtime"
  compileSdk = 36
  ndkVersion = "29.0.14206865"
  defaultConfig {
    minSdk = 26
    ndk { abiFilters += supportedAbis }
    consumerProguardFiles("consumer-rules.pro")
    externalNativeBuild {
      cmake {
        arguments += listOf("-DANDROID_STL=c++_shared", "-DREACT_NITRO_CORE_VERSION=$nitroVersion")
        targets += "ReactNitroRuntime"
        cppFlags += listOf("-std=c++20")
      }
    }
  }
  buildFeatures {
    prefab = true
    buildConfig = true
  }
  externalNativeBuild {
    cmake {
      path = file("CMakeLists.txt")
      version = "3.22.1"
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  sourceSets["main"].java.apply {
    srcDir(repository.resolve("node_modules/nitro-core/native/android/src/main/java"))
    srcDir(repository.resolve("packages/react-nitro-hermes/hermes/lib/Platform/Intl/java"))
    for (name in packages) {
      srcDir(repository.resolve("packages/$name/android/src/main/java"))
      srcDir(repository.resolve("packages/$name/nitrogen/generated/android/kotlin"))
    }
  }
}

val buildHermesCompiler by
  tasks.registering(Exec::class) {
    workingDir(repository)
    commandLine("bun", "run", "--cwd", "packages/react-nitro-hermes", "build")
  }

tasks.configureEach { if (name.startsWith("configureCMake")) dependsOn(buildHermesCompiler) }

dependencies {
  api("androidx.fragment:fragment-ktx:1.8.9")
  implementation("androidx.annotation:annotation:1.9.1")
  implementation("androidx.dynamicanimation:dynamicanimation:1.1.0")
  implementation("androidx.exifinterface:exifinterface:1.4.2")
  implementation("com.facebook.fbjni:fbjni:0.7.0")
  implementation("com.facebook.soloader:nativeloader:0.10.5")
  implementation("com.facebook.yoga:proguard-annotations:1.19.0")
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")
  compileOnly("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.1")
  implementation("org.chromium.net:cronet-embedded:143.7445.0")
}

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
