package com.margelo.nitro.core

import java.lang.ref.Reference
import java.util.WeakHashMap
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Before
import org.junit.Test

class RuntimeResourcesTest {
  private class Resource : AutoCloseable {
    var closeCount = 0

    override fun close() {
      closeCount++
    }
  }

  private val stale = Resource()
  private val registry: WeakHashMap<*, *>
    get() {
      val field = RuntimeResources::class.java.getDeclaredField("resources")
      field.isAccessible = true
      return field.get(RuntimeResources) as WeakHashMap<*, *>
    }

  @Before
  fun clearTheOnlyKey() {
    RuntimeResources.setActive(true)
    RuntimeResources.register(stale)
    val entry = registry.entries.single()
    assertSame(stale, entry.key)
    // On OpenJDK and Android, the entry itself is the weak reference.
    // Clearing it without enqueueing leaves size at one with no iterable key.
    val reference = entry as Reference<*>
    reference.clear()
    assertEquals(1, registry.size)
  }

  @After
  fun resetRegistry() {
    registry.clear()
    RuntimeResources.close()
  }

  @Test
  fun closeSkipsAClearedSingleton() {
    RuntimeResources.close()
    assertEquals(0, stale.closeCount)
  }

  @Test
  fun closeStillClosesALiveResourceExactlyOnce() {
    val live = Resource()
    RuntimeResources.register(live)
    RuntimeResources.close()
    RuntimeResources.close()
    assertEquals(0, stale.closeCount)
    assertEquals(1, live.closeCount)
  }
}
