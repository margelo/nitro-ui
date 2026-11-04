package com.margelo.reactnitro.gradle

import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.api.JavaVersion
import com.android.build.api.artifact.SingleArtifact
import groovy.json.JsonSlurper

class ReactNitroAppPlugin implements Plugin<Project> {
  void apply(Project project) {
    project.pluginManager.withPlugin('com.android.application') {
      configure(project)
    }
  }

  private void configure(Project project) {
    def configPath = project.extensions.extraProperties.get('reactNitroConfigDirectory')
    def configDirectory = project.file(configPath)
    def parser = new JsonSlurper()
    def configurationFile = new File(configDirectory, 'packages.json')
    def config = parser.parse(configurationFile)
    def applicationRoot = project.file(config.projectRoot)
    def abiProperty = project.providers.gradleProperty('reactNitroAbis')
    def abiList = abiProperty.getOrElse('arm64-v8a,x86_64')
    def abis = abiList.split(',')
    def android = project.extensions.getByName('android')
    android.defaultConfig.ndk.abiFilters.addAll(abis)
    android.packaging.jniLibs.pickFirsts.addAll(['**/libc++_shared.so', '**/libfbjni.so'])
    android.compileOptions.sourceCompatibility = JavaVersion.VERSION_17
    android.compileOptions.targetCompatibility = JavaVersion.VERSION_17
    def kotlin = project.extensions.getByName('kotlin')
    kotlin.jvmToolchain(17)
    def components = project.extensions.getByName('androidComponents')
    def selector = components.selector()
    def variants = selector.all()
    def cliFile = new File(config.cliDirectory, 'src/cli.ts')
    def sourceDirectories = new ArrayList(config.packages.values())
    for (module in config.modules) sourceDirectories.add(module.directory)

    components.onVariants(variants) { variant ->
      def capitalized = variant.name.capitalize()
      def buildType = android.buildTypes.getByName(variant.buildType)
      def production = buildType.debuggable == false
      def assetsDirectory = project.layout.buildDirectory.dir("generated/reactNitro/assets/${variant.name}")
      def imagesDirectory = project.layout.buildDirectory.dir("generated/reactNitro/images/${variant.name}")
      def resourcesDirectory = project.layout.buildDirectory.dir("generated/reactNitro/res/${variant.name}")
      def bundle = project.tasks.register("bundle${capitalized}JavaScript", ReactNitroBundle) {
        outputDirectory.set(assetsDirectory)
        imageDirectory.set(imagesDirectory)
        workingDir(applicationRoot)
        executable(config.bun)
        inputs.file(cliFile)
        inputs.property('production', production)
        inputs.property('bun', config.bun)
        inputs.property('applicationRoot', applicationRoot.absolutePath)
        def appSources = project.fileTree(applicationRoot) {
          include '**/*.ts', '**/*.tsx', '**/*.js', '**/*.cjs', '**/*.mjs', '**/*.json', '**/*.svg', '**/*.png', '**/*.jpg', '**/*.jpeg', 'bun.lock'
          exclude 'node_modules/**', '.nitro/**', 'android/**', 'ios/**', '.git/**'
        }
        inputs.files(appSources)
        for (directory in sourceDirectories) {
          def sources = project.fileTree(directory) {
            include 'src/**', 'Generated/*.ts', 'nitrogen/generated/shared/javascript/**', 'package.json'
          }
          inputs.files(sources)
        }
        doFirst {
          def assets = outputDirectory.get().asFile
          def images = imageDirectory.get().asFile
          def destination = new File(assets, 'main.js')
          def arguments = [cliFile.absolutePath, 'bundle', '--root', applicationRoot.absolutePath,
            '--output', destination.absolutePath, '--android-assets-dir', images.absolutePath]
          if (production) arguments.add('--release')
          setArgs(arguments)
        }
      }
      variant.sources.assets.addGeneratedSourceDirectory(bundle) { it.outputDirectory }
      def imageInput = bundle.flatMap { it.imageDirectory }
      def images = project.tasks.register("generate${capitalized}ReactNitroImages", ReactNitroImages) {
        inputDirectory.set(imageInput)
        outputDirectory.set(resourcesDirectory)
      }
      variant.sources.res.addGeneratedSourceDirectory(images) { it.outputDirectory }
      def apkDirectory = variant.artifacts.get(SingleArtifact.APK.INSTANCE)
      def artifactLoader = variant.artifacts.getBuiltArtifactsLoader()
      def metadataFile = new File(configDirectory, "apks/${variant.name}.json")
      project.tasks.register("record${capitalized}ReactNitroApk", ReactNitroApk) {
        dependsOn("assemble${capitalized}")
        inputDirectory.set(apkDirectory)
        loader.set(artifactLoader)
        outputFile.set(metadataFile)
      }
    }
  }
}
