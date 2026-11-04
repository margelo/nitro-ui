package com.margelo.reactnitro.gradle

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.tasks.InputDirectory
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.TaskAction
import com.android.ide.common.vectordrawable.Svg2Vector

abstract class ReactNitroImages extends DefaultTask {
  @InputDirectory abstract DirectoryProperty getInputDirectory()
  @OutputDirectory abstract DirectoryProperty getOutputDirectory()

  @TaskAction void generate() {
    def input = inputDirectory.get().asFile
    def output = outputDirectory.get().asFile
    project.delete(output)
    project.copy { from(input) { include 'drawable-*/**' }; into(output) }
    def drawables = new File(output, 'drawable')
    drawables.mkdirs()
    def vectorDirectory = new File(input, 'svg')
    def vectors = project.fileTree(vectorDirectory) { include '*.svg' }
    def sources = vectors.files.sort { it.name }
    for (source in sources) {
      def extensionIndex = source.name.lastIndexOf('.')
      def basename = source.name.take(extensionIndex)
      def destination = new File(drawables, "${basename}.xml")
      destination.withOutputStream { stream ->
        def path = source.toPath()
        def diagnostics = Svg2Vector.parseSvgToXml(path, stream)
        if (diagnostics.isBlank() == false) throw new GradleException("Cannot convert ${source.name}:\n${diagnostics}")
      }
    }
  }
}
