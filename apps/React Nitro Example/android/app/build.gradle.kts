import com.android.ide.common.vectordrawable.Svg2Vector

plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
}

val abiList = providers.gradleProperty("reactNitroAbis").getOrElse("arm64-v8a,x86_64")
val supportedAbis = abiList.split(",")

android {
  namespace = "com.margelo.reactnitro.example"
  compileSdk = 36
  ndkVersion = "29.0.14206865"
  defaultConfig {
    applicationId = "com.margelo.reactnitro.example"
    minSdk = 26
    targetSdk = 36
    versionCode = 1
    versionName = "1.0"
    ndk { abiFilters += supportedAbis }
  }
  packaging { jniLibs.pickFirsts += setOf("**/libc++_shared.so", "**/libfbjni.so") }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

for (variant in listOf("debug", "release")) {
  val capitalized = variant.replaceFirstChar { it.uppercase() }
  val destination = layout.buildDirectory.file("generated/assets/$variant/main.js")
  val imageAssetsDirectory = layout.buildDirectory.dir("generated/images/$variant")
  val resourcesDirectory = layout.buildDirectory.dir("generated/res/$variant")
  val assetsDirectory = layout.buildDirectory.dir("generated/assets/$variant")
  android.sourceSets[variant].assets.srcDir(assetsDirectory)
  android.sourceSets[variant].res.srcDir(resourcesDirectory)

  val bundleJavaScript =
    tasks.register<Exec>("bundle${capitalized}JavaScript") {
      val repository = rootProject.projectDir.resolve("../../..")
      workingDir(repository)
      val packagesDirectory = repository.resolve("packages")
      val sources =
        fileTree(packagesDirectory) {
          include(
            "*/src/**",
            "*/Generated/*.ts",
            "*/nitrogen/generated/shared/javascript/**",
            "*/package.json",
          )
        }
      val lockfile = repository.resolve("bun.lock")
      val appSources = repository.resolve("apps/React Nitro Example/src")
      inputs.files(sources)
      inputs.file(lockfile)
      inputs.dir(appSources)
      outputs.file(destination)
      outputs.dir(imageAssetsDirectory)
      if (variant == "release") dependsOn(":runtime:buildHermesCompiler")
      val outputFile = destination.get().asFile
      val imageAssetsOutput = imageAssetsDirectory.get().asFile
      doFirst { outputFile.parentFile.mkdirs() }
      val arguments =
        mutableListOf(
          "bun",
          "packages/react-nitro-cli/src/cli.ts",
          "bundle",
          "--root",
          "apps/React Nitro Example",
          "--entry",
          "src/index.tsx",
          "--output",
          outputFile.absolutePath,
          "--android-assets-dir",
          imageAssetsOutput.absolutePath,
        )
      if (variant == "release") arguments.add("--release")
      commandLine(arguments)
    }

  val generateImageResources =
    tasks.register("generate${capitalized}ImageResources") {
      dependsOn(bundleJavaScript)
      inputs.dir(imageAssetsDirectory)
      outputs.dir(resourcesDirectory)
      doLast {
        val output = resourcesDirectory.get().asFile
        delete(output)
        val input = imageAssetsDirectory.get().asFile
        copy {
          from(input) { include("drawable-*/**") }
          into(output)
        }
        val drawables = output.resolve("drawable")
        drawables.mkdirs()
        val vectors = input.resolve("svg")
        val sources = fileTree(vectors) { include("*.svg") }
        val ordered = sources.files.sortedBy { it.name }
        for (source in ordered) {
          val destination = drawables.resolve("${source.nameWithoutExtension}.xml")
          val path = source.toPath()
          val stream = destination.outputStream()
          stream.use {
            val diagnostics = Svg2Vector.parseSvgToXml(path, it)
            val valid = diagnostics.isBlank()
            check(valid) {
              "Cannot convert ${source.name} to an Android VectorDrawable:\n$diagnostics"
            }
          }
        }
      }
    }
  tasks.configureEach { if (name == "pre${capitalized}Build") dependsOn(generateImageResources) }
}

dependencies { implementation(project(":runtime")) }

kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
