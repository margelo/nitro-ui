package com.margelo.reactnitro.gradle

import com.android.build.api.variant.BuiltArtifactsLoader
import com.google.gson.Gson
import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.OutputFile
import org.gradle.api.tasks.TaskAction

abstract class ReactNitroApk : DefaultTask() {
  @get:InputDirectory abstract val inputDirectory: DirectoryProperty
  @get:OutputFile abstract val outputFile: RegularFileProperty
  @get:Internal abstract val loader: Property<BuiltArtifactsLoader>

  @TaskAction fun record() {
    val artifactLoader = loader.get()
    val input = inputDirectory.get()
    val artifacts = artifactLoader.load(input)
      ?: throw GradleException("Android did not produce APK metadata.")
    val elements = artifacts.elements.map { artifact ->
      val filters = artifact.filters.map { filter ->
        ApkFilter(filter.filterType.name, filter.identifier)
      }
      ApkElement(artifact.outputFile, filters)
    }
    val metadata = ApkMetadata(artifacts.applicationId, elements)
    val gson = Gson()
    val contents = gson.toJson(metadata)
    val destination = outputFile.get().asFile
    destination.parentFile.mkdirs()
    destination.writeText(contents)
  }
}

private data class ApkMetadata(val applicationId: String, val elements: List<ApkElement>)
private data class ApkElement(val outputFile: String, val filters: List<ApkFilter>)
private data class ApkFilter(val type: String, val identifier: String)
