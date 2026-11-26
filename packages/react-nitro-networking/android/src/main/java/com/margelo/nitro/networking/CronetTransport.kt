package com.margelo.nitro.networking

import android.content.Context
import java.io.File
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import org.chromium.net.CronetEngine
import org.chromium.net.CronetProvider

internal object CronetTransport {
  val workers = Executors.newFixedThreadPool(4)
  val directExecutor = Executor { task -> task.run() }
  private lateinit var engine: CompletableFuture<CronetEngine>

  fun initialize(context: Context) {
    if (::engine.isInitialized) return
    val application = context.applicationContext
    engine =
      CompletableFuture.supplyAsync(
        {
          val providers = CronetProvider.getAllProviders(application)
          val provider = providers.single { it.name == CronetProvider.PROVIDER_NAME_APP_PACKAGED }
          check(provider.isEnabled) { "The embedded Cronet provider is disabled." }
          val cache = File(application.cacheDir, "react-nitro-cronet")
          check(cache.isDirectory || cache.mkdirs()) { "Cannot create Cronet's cache directory." }
          val builder = provider.createBuilder()
          builder.enableHttp2(true)
          builder.enableQuic(true)
          builder.enableBrotli(true)
          builder.setStoragePath(cache.absolutePath)
          builder.enableHttpCache(CronetEngine.Builder.HTTP_CACHE_DISK, 50L * 1024 * 1024)
          builder.build()
        },
        workers,
      )
  }

  fun start(operation: (CronetEngine) -> Unit, failed: (Throwable) -> Unit, executor: Executor = workers) {
    executor.execute {
      try {
        val transport = engine.get()
        operation(transport)
      } catch (error: Throwable) {
        failed(error.cause ?: error)
      }
    }
  }
}
