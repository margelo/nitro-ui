package com.margelo.nitro.networking

import com.margelo.nitro.core.ArrayBuffer
import java.lang.management.ManagementFactory

private fun form(data: ByteArray) = arrayOf(
  FormDataPart("title", "sample", null, null, null, null),
  FormDataPart("data", null, null, ArrayBuffer(data), "data.bin", "application/octet-stream"),
)

fun main(args: Array<String>) {
  val label = args[0]
  val size = args[1].toInt()
  val warmup = args[2].toInt()
  val samples = args[3].toInt()
  val inner = args[4].toInt()
  val mx = ManagementFactory.getThreadMXBean() as com.sun.management.ThreadMXBean
  mx.isThreadAllocatedMemoryEnabled = true
  val data = ByteArray(size) { 0x5a }
  val resolver = android.content.ContentResolver()
  val readRemote: (String) -> ByteArray = { error("unexpected remote read") }

  // Correctness check: the encoded body must match the expected multipart layout.
  val (body, type) = MultipartBody(form(data)).encode(resolver, readRemote)
  val boundary = type.substringAfter("boundary=")
  val normalized = String(body, Charsets.ISO_8859_1).replace(boundary, "BOUNDARY")
  val expected = "--BOUNDARY\r\nContent-Disposition: form-data; name=\"title\"\r\n\r\nsample\r\n" +
    "--BOUNDARY\r\nContent-Disposition: form-data; name=\"data\"; filename=\"data.bin\"\r\nContent-Type: application/octet-stream\r\n\r\n" +
    "Z".repeat(size) + "\r\n--BOUNDARY--\r\n"
  check(normalized == expected) { "$label produced an unexpected body" }

  // Build the bodies outside the measured window. The ArrayBuffer capture copy is the same in both arms.
  val bodies = Array(inner) { MultipartBody(form(data)) }
  var sink = 0L
  repeat(warmup) { for (b in bodies) sink += b.encode(resolver, readRemote).first.size }

  val tid = Thread.currentThread().id
  val alloc = LongArray(samples)
  val nanos = DoubleArray(samples)
  for (i in 0 until samples) {
    val a0 = mx.getThreadAllocatedBytes(tid)
    val t0 = System.nanoTime()
    for (b in bodies) sink += b.encode(resolver, readRemote).first.size
    val t1 = System.nanoTime()
    val a1 = mx.getThreadAllocatedBytes(tid)
    alloc[i] = (a1 - a0) / inner
    nanos[i] = (t1 - t0).toDouble() / inner
  }
  alloc.sort(); nanos.sort()
  val n = samples
  println(String.format(
    "RESULT arm=%s payload=%d samples=%d encodesPerSample=%d allocBytesPerEncode[min=%d median=%d max=%d] usPerEncode[min=%.1f median=%.1f p90=%.1f] bodyBytes=%d sink=%d",
    label, size, n, inner, alloc[0], alloc[n / 2], alloc[n - 1],
    nanos[0] / 1000, nanos[n / 2] / 1000, nanos[(n * 9) / 10] / 1000, body.size, sink,
  ))
}
