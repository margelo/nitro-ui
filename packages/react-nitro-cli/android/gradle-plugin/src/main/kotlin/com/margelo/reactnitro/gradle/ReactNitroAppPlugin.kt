package com.margelo.reactnitro.gradle

import com.android.build.api.artifact.SingleArtifact
import com.android.build.api.dsl.ApplicationExtension
import com.android.build.api.variant.ApplicationAndroidComponentsExtension
import com.google.gson.Gson
import java.io.File
import org.gradle.api.JavaVersion
import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.api.file.FileTreeElement
import org.gradle.api.specs.Spec
import org.jetbrains.kotlin.gradle.dsl.KotlinAndroidProjectExtension

class ReactNitroAppPlugin : Plugin<Project> {
  override fun apply(project: Project) {
    project.pluginManager.withPlugin("com.android.application") {
      configure(project)
    }
  }

  private fun configure(project: Project) {
    val configuredPath = project.extensions.extraProperties.get("reactNitroConfigDirectory")
    val configPath = requireNotNull(configuredPath)
    val configDirectory = project.file(configPath)
    val configurationFile = File(configDirectory, "packages.json")
    val reader = configurationFile.reader()
    val gson = Gson()
    val config = reader.use { gson.fromJson(it, AppConfiguration::class.java) }
    val applicationRoot = project.file(config.projectRoot)
    val abiProperty = project.providers.gradleProperty("reactNitroAbis")
    val abiList = abiProperty.getOrElse("arm64-v8a,x86_64")
    val abis = abiList.split(',')
    val android = project.extensions.getByType(ApplicationExtension::class.java)
    android.defaultConfig.ndk.abiFilters.addAll(abis)
    val sharedLibraries = listOf("**/libc++_shared.so", "**/libfbjni.so")
    android.packaging.jniLibs.pickFirsts.addAll(sharedLibraries)
    android.compileOptions.sourceCompatibility = JavaVersion.VERSION_17
    android.compileOptions.targetCompatibility = JavaVersion.VERSION_17
    val kotlin = project.extensions.getByType(KotlinAndroidProjectExtension::class.java)
    kotlin.jvmToolchain(17)
    val components = project.extensions.getByType(ApplicationAndroidComponentsExtension::class.java)
    val selector = components.selector()
    val variants = selector.all()
    val cliFile = File(config.cliDirectory, "src/cli.ts")
    val sourceDirectories = config.packages.values.toMutableList()
    for (module in config.modules) sourceDirectories.add(module.directory)
    val fontSource = Spec<FileTreeElement> { entry ->
      val extension = entry.file.extension.lowercase()
      extension == "ttf" || extension == "otf"
    }

    components.onVariants(variants) { variant ->
      val capitalized = variant.name.replaceFirstChar { it.uppercase() }
      val production = variant.debuggable == false
      val assetsDirectory = project.layout.buildDirectory.dir("generated/reactNitro/assets/${variant.name}")
      val imagesDirectory = project.layout.buildDirectory.dir("generated/reactNitro/images/${variant.name}")
      val resourcesDirectory = project.layout.buildDirectory.dir("generated/reactNitro/res/${variant.name}")
      val bundle = project.tasks.register("bundle${capitalized}JavaScript", ReactNitroBundle::class.java) { task ->
        task.outputDirectory.set(assetsDirectory)
        task.imageDirectory.set(imagesDirectory)
        task.workingDir(applicationRoot)
        task.executable(config.bun)
        task.inputs.file(cliFile)
        task.inputs.property("production", production)
        task.inputs.property("bun", config.bun)
        task.inputs.property("applicationRoot", applicationRoot.absolutePath)
        val appSources = project.fileTree(applicationRoot) { tree ->
          tree.include("**/*.ts", "**/*.tsx", "**/*.js", "**/*.cjs", "**/*.mjs", "**/*.json", "**/*.svg", "**/*.png", "**/*.jpg", "**/*.jpeg", "bun.lock")
          tree.include(fontSource)
          tree.exclude("node_modules/**", ".nitro/**", "android/**", "ios/**", ".git/**")
        }
        task.inputs.files(appSources)
        for (directory in sourceDirectories) {
          val sources = project.fileTree(directory) { tree ->
            tree.include("src/**", "Generated/*.ts", "nitrogen/generated/shared/javascript/**", "package.json")
            tree.include(fontSource)
          }
          task.inputs.files(sources)
        }
        task.doFirst {
          val assets = task.outputDirectory.get().asFile
          val images = task.imageDirectory.get().asFile
          val destination = File(assets, "main.js")
          val arguments = mutableListOf(
            cliFile.absolutePath, "bundle", "--root", applicationRoot.absolutePath,
            "--output", destination.absolutePath, "--android-assets-dir", images.absolutePath, "--platform", "android",
          )
          if (production) arguments.add("--release")
          task.setArgs(arguments)
        }
      }
      val assets = checkNotNull(variant.sources.assets) { "React Nitro requires Android assets." }
      assets.addGeneratedSourceDirectory(bundle) { it.outputDirectory }
      val imageInput = bundle.flatMap { it.imageDirectory }
      val images = project.tasks.register("generate${capitalized}ReactNitroImages", ReactNitroImages::class.java) { task ->
        task.inputDirectory.set(imageInput)
        task.outputDirectory.set(resourcesDirectory)
      }
      val resources = checkNotNull(variant.sources.res) { "React Nitro requires Android resources." }
      resources.addGeneratedSourceDirectory(images) { it.outputDirectory }
      val apkDirectory = variant.artifacts.get(SingleArtifact.APK)
      val artifactLoader = variant.artifacts.getBuiltArtifactsLoader()
      val metadataFile = File(configDirectory, "apks/${variant.name}.json")
      project.tasks.register("record${capitalized}ReactNitroApk", ReactNitroApk::class.java) { task ->
        task.dependsOn("assemble${capitalized}")
        task.inputDirectory.set(apkDirectory)
        task.loader.set(artifactLoader)
        task.outputFile.set(metadataFile)
      }
    }
  }
}

private data class AppConfiguration(
  val projectRoot: String,
  val cliDirectory: String,
  val bun: String,
  val packages: Map<String, String>,
  val modules: List<AppModule>,
)

private data class AppModule(val directory: String)
