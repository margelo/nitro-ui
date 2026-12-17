plugins {
  id("com.margelo.nitroui")
}

tasks.register<com.margelo.nitroui.gradle.NitroUIImages>("images") {
  inputDirectory.set(layout.projectDirectory.dir("input"))
  outputDirectory.set(layout.buildDirectory.dir("out"))
}
