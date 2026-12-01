package com.margelo.nitro.media

import androidx.media3.exoplayer.ExoPlayer

/**
 * A media player whose [ExoPlayer] other native code can use.
 *
 * Every `MediaPlayer` implements it. Use it from another package to read the
 * underlying [ExoPlayer], for example to render it into your own surface.
 */
interface NativeMediaPlayer {
  val exoPlayer: ExoPlayer
}
