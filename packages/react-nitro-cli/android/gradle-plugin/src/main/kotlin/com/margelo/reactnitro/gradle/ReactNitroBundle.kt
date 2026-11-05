package com.margelo.reactnitro.gradle

import org.gradle.api.file.DirectoryProperty
import org.gradle.api.tasks.Exec
import org.gradle.api.tasks.OutputDirectory

abstract class ReactNitroBundle : Exec() {
  @get:OutputDirectory abstract val outputDirectory: DirectoryProperty
  @get:OutputDirectory abstract val imageDirectory: DirectoryProperty
}
