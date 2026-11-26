package com.margelo.nitro.networking

import java.util.WeakHashMap

class HybridFetchCancellation : HybridFetchCancellationSpec() {
  private val requests = WeakHashMap<FetchRequest, Unit>()
  private var cancelled = false

  @Synchronized
  internal fun attach(request: FetchRequest): Boolean {
    if (cancelled) return false
    requests[request] = Unit
    return true
  }

  override fun cancel() {
    val pending = synchronized(this) {
      cancelled = true
      val pending = requests.keys.toList()
      requests.clear()
      pending
    }
    for (request in pending) request.close()
  }

  companion object : HybridFetchCancellationSpec.Companion {
    override fun constructor() = HybridFetchCancellation()
  }
}
