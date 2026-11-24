package com.margelo.nitro.dev

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import android.os.Handler
import android.os.Looper
import android.util.Log
import java.net.Inet4Address
import java.net.Inet6Address

/** Finds dev servers that advertise `_reactnitro._tcp` on the local network. */
internal class DevServerBrowser(context: Context, private val onChange: (List<Server>) -> Unit) {
  class Server(val name: String, val url: String)

  private val nsd = context.getSystemService(NsdManager::class.java)
  // Android 12 and below, and Android 13 without T extensions 7, drop mDNS packets on Wi-Fi without this lock.
  private val multicastLock = context.getSystemService(WifiManager::class.java).createMulticastLock("ReactNitroDev").apply {
    setReferenceCounted(false)
  }
  private val main = Handler(Looper.getMainLooper())
  // NsdManager calls back on its own thread, so these change only on the main thread.
  private val servers = mutableMapOf<String, Server>()
  private val pending = ArrayDeque<NsdServiceInfo>()
  private var resolving = false
  private var browsing = false

  private val discovery = object : NsdManager.DiscoveryListener {
    override fun onDiscoveryStarted(serviceType: String) {}

    override fun onDiscoveryStopped(serviceType: String) {}

    override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
      Log.w(LOG_TAG, "Could not look for dev servers (NsdManager error $errorCode).")
      // NsdManager has already dropped the listener, so stop() must not pass it back.
      main.post {
        browsing = false
        multicastLock.release()
      }
    }

    override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) {}

    override fun onServiceFound(service: NsdServiceInfo) {
      main.post {
        if (browsing == false || servers.containsKey(service.serviceName)) return@post
        pending.addLast(service)
        resolveNext()
      }
    }

    override fun onServiceLost(service: NsdServiceInfo) {
      main.post {
        pending.removeAll { it.serviceName == service.serviceName }
        if (servers.remove(service.serviceName) != null) publish()
      }
    }
  }

  fun start() {
    browsing = true
    multicastLock.acquire()
    nsd.discoverServices("_reactnitro._tcp", NsdManager.PROTOCOL_DNS_SD, discovery)
  }

  fun stop() {
    if (browsing == false) return
    browsing = false
    pending.clear()
    multicastLock.release()
    nsd.stopServiceDiscovery(discovery)
  }

  // Resolves the found services one after another.
  @Suppress("DEPRECATION")
  private fun resolveNext() {
    if (resolving || browsing == false) return
    val service = pending.removeFirstOrNull() ?: return
    resolving = true
    nsd.resolveService(service, object : NsdManager.ResolveListener {
      override fun onServiceResolved(info: NsdServiceInfo) {
        main.post {
          resolving = false
          if (browsing) {
            servers[info.serviceName] = Server(info.serviceName, url(info))
            publish()
          }
          resolveNext()
        }
      }

      override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) {
        main.post {
          resolving = false
          resolveNext()
        }
      }
    })
  }

  @Suppress("DEPRECATION")
  private fun url(info: NsdServiceInfo): String {
    val host = when (val address = info.host) {
      is Inet4Address -> address.hostAddress
      // A scoped IPv6 address keeps its zone, which URLs write as %25.
      is Inet6Address -> "[${address.hostAddress.replace("%", "%25")}]"
      else -> error("Unexpected dev server address $address.")
    }
    return "http://$host:${info.port}"
  }

  private fun publish() {
    onChange(servers.values.sortedBy { it.name })
  }
}
