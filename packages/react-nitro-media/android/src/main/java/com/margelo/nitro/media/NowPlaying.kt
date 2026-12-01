package com.margelo.nitro.media

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import androidx.annotation.OptIn
import androidx.media3.common.ForwardingPlayer
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.MediaSession
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.margelo.nitro.renderer.AndroidHost
import java.lang.reflect.InvocationHandler
import java.lang.reflect.InvocationTargetException
import java.lang.reflect.Proxy

/**
 * Publishes one player through a [MediaSession] in [MediaPlaybackService], which
 * shows the media notification and lock screen controls. Used only on the main Looper.
 */
@OptIn(UnstableApi::class)
internal object NowPlaying {
  private var owner: PlaybackEngine? = null
  private var controller: ListenableFuture<MediaController>? = null

  var session: MediaSession? = null
    private set

  var service: MediaPlaybackService? = null

  private val context: Context
    get() = AndroidHost.context.applicationContext

  /** Makes [engine] the player shown in the system media controls. */
  fun claim(engine: PlaybackEngine) {
    if (owner === engine) return
    owner = engine
    val player = SessionPlayer(engine)
    val current = session
    if (current != null) {
      current.player = player
      return
    }
    val builder = MediaSession.Builder(context, player).setId("react-nitro-media")
    launchIntent()?.let { builder.setSessionActivity(it) }
    session = builder.build()
    // Connecting a controller starts the service, which then shows the notification while playing.
    val token = SessionToken(context, ComponentName(context, MediaPlaybackService::class.java))
    controller = MediaController.Builder(context, token).buildAsync()
  }

  /** Clears the system media controls if [engine] owns them. */
  fun resign(engine: PlaybackEngine) {
    if (owner !== engine) return
    owner = null
    controller?.let { MediaController.releaseFuture(it) }
    controller = null
    session?.let { current ->
      service?.removeSession(current)
      current.release()
    }
    session = null
    service?.stopSelf()
  }

  private fun launchIntent(): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }
}

/**
 * The player the session controls. It routes play and pause through the engine,
 * and adds next and previous for a queue, which ExoPlayer does not know about
 * because the engine loads one source at a time.
 */
@OptIn(UnstableApi::class)
private class SessionPlayer(private val engine: PlaybackEngine) : ForwardingPlayer(engine.player) {
  private val listeners = HashMap<Player.Listener, Player.Listener>()

  override fun getAvailableCommands(): Player.Commands {
    val commands = super.getAvailableCommands()
    if (!engine.hasQueue) return commands
    return commands
      .buildUpon()
      .addAll(
        COMMAND_SEEK_TO_NEXT,
        COMMAND_SEEK_TO_NEXT_MEDIA_ITEM,
        COMMAND_SEEK_TO_PREVIOUS,
        COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM,
      )
      .build()
  }

  override fun isCommandAvailable(command: Int) = availableCommands.contains(command)

  // The session reads commands from this event, so report the queue commands there too.
  // A proxy forwards every other event: each Player.Listener method is a Java default method,
  // which Kotlin's `by` delegation does not forward.
  override fun addListener(listener: Player.Listener) {
    val handler =
      InvocationHandler { proxy, method, arguments ->
        when {
          method.declaringClass == Any::class.java ->
            when (method.name) {
              "equals" -> proxy === arguments?.get(0)
              "hashCode" -> System.identityHashCode(proxy)
              else -> "SessionPlayer.Listener($listener)"
            }
          method.name == "onAvailableCommandsChanged" -> listener.onAvailableCommandsChanged(availableCommands)
          else ->
            try {
              method.invoke(listener, *(arguments ?: emptyArray()))
            } catch (error: InvocationTargetException) {
              throw error.targetException
            }
        }
      }
    val wrapper = Proxy.newProxyInstance(Player.Listener::class.java.classLoader, arrayOf(Player.Listener::class.java), handler) as Player.Listener
    listeners[listener] = wrapper
    super.addListener(wrapper)
  }

  override fun removeListener(listener: Player.Listener) {
    super.removeListener(listeners.remove(listener) ?: return)
  }

  override fun play() = engine.play()

  override fun pause() = engine.pause()

  override fun setPlayWhenReady(playWhenReady: Boolean) = if (playWhenReady) engine.play() else engine.pause()

  override fun hasNextMediaItem() = if (engine.hasQueue) engine.hasNext else super.hasNextMediaItem()

  override fun hasPreviousMediaItem() = if (engine.hasQueue) engine.hasPrevious else super.hasPreviousMediaItem()

  override fun seekToNext() = if (engine.hasQueue) engine.next() else super.seekToNext()

  override fun seekToNextMediaItem() = if (engine.hasQueue) engine.next() else super.seekToNextMediaItem()

  override fun seekToPrevious() = if (engine.hasQueue) engine.previous() else super.seekToPrevious()

  override fun seekToPreviousMediaItem() = if (engine.hasQueue) engine.previous() else super.seekToPreviousMediaItem()
}
