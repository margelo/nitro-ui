package com.margelo.reactnitro.gradle

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.provider.Property
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.OutputFile
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.TaskAction
import com.android.build.api.variant.BuiltArtifactsLoader
import groovy.json.JsonOutput

abstract class ReactNitroApk extends DefaultTask {
  @InputDirectory abstract DirectoryProperty getInputDirectory()
  @OutputFile abstract RegularFileProperty getOutputFile()
  @Internal abstract Property<BuiltArtifactsLoader> getLoader()

  @TaskAction void record() {
    def artifactLoader = loader.get()
    def input = inputDirectory.get()
    def artifacts = artifactLoader.load(input)
    if (artifacts == null) throw new GradleException('Android did not produce APK metadata.')
    def elements = artifacts.elements.collect { artifact ->
      [outputFile: artifact.outputFile, filters: artifact.filters.collect { filter ->
        [type: filter.filterType.name(), identifier: filter.identifier]
      }]
    }
    def metadata = [applicationId: artifacts.applicationId, elements: elements]
    def destination = outputFile.get().asFile
    destination.parentFile.mkdirs()
    destination.text = JsonOutput.toJson(metadata)
  }
}
