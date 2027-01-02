package probe

import com.margelo.nitroui.gradle.NitroUIImages
import java.io.File
import kotlin.test.Test
import org.gradle.testfixtures.ProjectBuilder

class ProbeTest {
  private val h = """<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"""
  private val d = "M2 2h20v20H2z"
  private val cases = linkedMapOf(
    "fill_attr" to "$h><path fill=\"currentColor\" d=\"$d\"/></svg>",
    "stroke_attr" to "$h><path fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" d=\"$d\"/></svg>",
    "lower" to "$h><path fill=\"currentcolor\" d=\"$d\"/></svg>",
    "upper_style" to "$h><path style=\"fill:none; stroke: CurrentColor; stroke-width:2\" d=\"$d\"/></svg>",
    "style_attr" to "$h><path style=\"fill:currentColor\" d=\"$d\"/></svg>",
    "css_rule" to "$h><style>.a{fill:currentColor}</style><path class=\"a\" d=\"$d\"/></svg>",
    "root_inherit" to "$h fill=\"currentColor\"><path d=\"$d\"/></svg>",
    "group" to "$h><g fill=\"currentColor\" stroke=\"currentColor\"><path d=\"$d\"/></g></svg>",
    "color_set" to "$h color=\"#ff0000\"><path fill=\"currentColor\" d=\"$d\"/></svg>",
    "mixed" to "$h><path fill=\"currentColor\" d=\"$d\"/><path fill=\"#ff0000\" d=\"M4 4h4v4H4z\"/></svg>",
    "opacity" to "$h><path fill=\"currentColor\" fill-opacity=\"0.5\" d=\"$d\"/></svg>",
    "padded" to "$h><path fill=\" currentColor \" d=\"$d\"/></svg>",
    "gradient" to "$h><defs><linearGradient id=\"g\"><stop offset=\"0\" stop-color=\"currentColor\"/><stop offset=\"1\" stop-color=\"#fff\"/></linearGradient></defs><path fill=\"url(#g)\" d=\"$d\"/></svg>",
    "plain_control" to "$h><path fill=\"#123456\" d=\"$d\"/></svg>",
  )

  @Test fun probe() {
    val root = File("build/probe").apply { deleteRecursively(); mkdirs() }
    val project = ProjectBuilder.builder().withProjectDir(File(root, "project").apply { mkdirs() }).build()
    val summary = StringBuilder()
    for ((name, svg) in cases) {
      val input = File(root, "in/$name")
      File(input, "svg").mkdirs()
      File(input, "svg/nitro_image_$name.svg").writeText(svg)
      val output = File(root, "out/$name")
      val task = project.tasks.register("images_$name", NitroUIImages::class.java).get()
      task.inputDirectory.set(input)
      task.outputDirectory.set(output)
      try {
        task.generate()
        val xml = File(output, "drawable/nitro_image_$name.xml").readText()
        val colors = Regex("(fillColor|strokeColor|android:color)=\"[^\"]*\"").findAll(xml).map { it.value }.toList()
        summary.append("CASE $name GENERATED colors=$colors\n")
        println("==== $name\n$xml")
      } catch (e: Throwable) {
        summary.append("CASE $name THREW ${e.message?.replace('\n', ' ')?.take(200)}\n")
      }
    }
    File(root, "summary.txt").writeText(summary.toString())
    print(summary)
  }
}
