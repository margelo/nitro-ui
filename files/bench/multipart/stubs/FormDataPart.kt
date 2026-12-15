package com.margelo.nitro.networking

import com.margelo.nitro.core.ArrayBuffer

data class FormDataPart(
  val name: String,
  val value: String?,
  val fileUri: String?,
  val bytes: ArrayBuffer?,
  val fileName: String?,
  val mimeType: String?,
)
