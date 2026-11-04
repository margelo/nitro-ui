package com.margelo.reactnitro.gradle

import org.gradle.api.file.DirectoryProperty
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.Exec

abstract class ReactNitroBundle extends Exec {
  @OutputDirectory abstract DirectoryProperty getOutputDirectory()
  @OutputDirectory abstract DirectoryProperty getImageDirectory()
}
