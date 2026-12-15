package android.net

import java.io.File

class Uri private constructor(val value: String) {
  companion object {
    @JvmStatic fun fromFile(file: File): Uri = Uri(file.path)
    @JvmStatic fun parse(value: String): Uri = Uri(value)
  }
}
