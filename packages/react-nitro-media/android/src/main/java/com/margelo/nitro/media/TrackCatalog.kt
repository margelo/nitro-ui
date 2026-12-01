package com.margelo.nitro.media

import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer

/** Lists and selects the audio, subtitle and video renditions of a player's current source. */
@OptIn(UnstableApi::class)
internal class TrackCatalog(private val player: ExoPlayer) {
  private class Entry(val track: MediaTrack, val group: Tracks.Group, val index: Int)

  private var entries = emptyList<Entry>()

  /** Runs when the tracks or the selected tracks change. */
  var onChange: (() -> Unit)? = null

  // Kept until the tracks change, so equal player states share these arrays.
  var audio: Array<MediaTrack> = emptyArray()
    private set
  var subtitles: Array<MediaTrack> = emptyArray()
    private set
  var video: Array<MediaTrack> = emptyArray()
    private set
  var selectedAudio: MediaTrack? = null
    private set
  var selectedSubtitle: MediaTrack? = null
    private set

  fun update(tracks: Tracks) {
    entries =
      tracks.groups.withIndex().flatMap { (groupIndex, group) ->
        val kind =
          when (group.type) {
            C.TRACK_TYPE_AUDIO -> "audio"
            C.TRACK_TYPE_TEXT -> "subtitle"
            C.TRACK_TYPE_VIDEO -> "video"
            else -> return@flatMap emptyList()
          }
        (0 until group.length).filter(group::isTrackSupported).map { index ->
          Entry(track(kind, groupIndex, index, group.getTrackFormat(index)), group, index)
        }
      }
    audio = tracks(C.TRACK_TYPE_AUDIO)
    subtitles = tracks(C.TRACK_TYPE_TEXT)
    video = tracks(C.TRACK_TYPE_VIDEO)
    selectedAudio = selected(C.TRACK_TYPE_AUDIO)
    selectedSubtitle = selected(C.TRACK_TYPE_TEXT)
    onChange?.invoke()
  }

  private fun track(kind: String, groupIndex: Int, index: Int, format: Format): MediaTrack {
    val isVideo = kind == "video"
    return MediaTrack(
      "$kind:$groupIndex:$index",
      format.label,
      format.language,
      if (isVideo && format.bitrate != Format.NO_VALUE) format.bitrate.toDouble() else null,
      if (isVideo && format.width != Format.NO_VALUE) format.width.toDouble() else null,
      if (isVideo && format.height != Format.NO_VALUE) format.height.toDouble() else null,
    )
  }

  private fun tracks(type: Int) = entries.filter { it.group.type == type }.map { it.track }.toTypedArray()

  private fun selected(type: Int) =
    entries.firstOrNull { it.group.type == type && it.group.isTrackSelected(it.index) }?.track

  fun selectAudio(id: String?) {
    val builder = player.trackSelectionParameters.buildUpon()
    if (id == null) {
      builder.clearOverridesOfType(C.TRACK_TYPE_AUDIO)
    } else {
      builder.setOverrideForType(override(id, C.TRACK_TYPE_AUDIO, "audio"))
    }
    player.trackSelectionParameters = builder.build()
  }

  fun selectSubtitle(id: String?) {
    val builder = player.trackSelectionParameters.buildUpon()
    if (id == null) {
      builder.clearOverridesOfType(C.TRACK_TYPE_TEXT).setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true)
    } else {
      builder
        .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false)
        .setOverrideForType(override(id, C.TRACK_TYPE_TEXT, "subtitle"))
    }
    player.trackSelectionParameters = builder.build()
  }

  private fun override(id: String, type: Int, kind: String): TrackSelectionOverride {
    val entry = entries.firstOrNull { it.track.id == id && it.group.type == type }
    requireNotNull(entry) { "No $kind track has the id \"$id\"." }
    return TrackSelectionOverride(entry.group.mediaTrackGroup, entry.index)
  }
}
