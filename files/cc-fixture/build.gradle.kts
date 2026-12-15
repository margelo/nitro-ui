plugins { id("com.margelo.nitroui") }

tasks.register<com.margelo.nitroui.gradle.NitroUIImages>("genImages") {
  inputDirectory.set(layout.projectDirectory.dir("input"))
  outputDirectory.set(layout.buildDirectory.dir("out"))
}
