package com.margelo.nitro.networking

import java.util.WeakHashMap

class HybridFetchCancellation : HybridFetchCancellationSpec() {
  private val requests = WeakHashMap<FetchRequest, Unit>()
  @get:Synchronized
  override var cancelled = false
    private set

  @Synchronized
  internal fun attach(request: FetchRequest): Boolean {
    if (cancelled) return false
    requests[request] = Unit
    return true
  }

  @Synchronized
  internal fun detach(request: FetchRequest) {
    requests.remove(request)
  }

  override fun cancel() {
    val pending = synchronized(this) {
      cancelled = true
      val pending = buildList { for (request in requests.keys) add(request) }
      requests.clear()
      pending
    }
    for (request in pending) request.close()
  }

  companion object : HybridFetchCancellationSpec.Companion {
    override fun constructor() = HybridFetchCancellation()
  }
}
