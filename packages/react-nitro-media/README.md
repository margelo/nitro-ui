# React Nitro Media

`react-nitro-media` plays audio and video with `AVPlayer` on iOS and Media3 ExoPlayer on Android.

A `MediaPlayer` plays any source: video, audio, or both. It is separate from the view that shows its picture. You create a player, control it from anywhere, and hand it to a `VideoView` when there is something to see. The player keeps its state when views come and go, so you can start loading before a screen appears, move one player between views, or play audio with no view at all.

```sh
bun add react-nitro-media
```

Run `bun run react-nitro prepare` and rebuild the native app.

## Play media

```tsx
import { useMediaPlayer, VideoView } from 'react-nitro-media'

export function Clip() {
  const player = useMediaPlayer('https://example.com/clip.m3u8', { autoPlay: true, loop: true })
  return <VideoView player={player} contentFit="cover" layout={{ width: '100%', aspectRatio: 9 / 16 }} />
}
```

`useMediaPlayer` creates the player and releases it when the component unmounts. Its options work like props: change `loop`, `muted`, `volume` or `playbackRate` and the player follows. Changing the source loads it on the same player, and `autoPlay` plays each new source.

Control playback with the player's methods, such as `play()`, `pause()` and `seekTo()`. If you create a player with `new MediaPlayer()`, call `release()` yourself when you are done with it.

## Play a queue

Pass an array of sources to play them one after another:

```tsx
const player = useMediaPlayer(episodes.map((episode) => ({ uri: episode.url })))
const { currentIndex } = usePlayerState(player)
```

`next()`, `previous()` and `skipTo(index)` move through the queue, and the player moves to the next source when one ends. `status` becomes `'ended'` after the last one. `previous()` restarts the current source when more than 3 seconds have played, like a media remote. Outside React, call `setQueue(sources)`. `replace(source)` sets a queue of one.

## Play in the background

By default a player pauses when the app goes to the background and resumes when it comes back. To keep playing with the screen locked, and to show lock screen controls:

```tsx
const player = useMediaPlayer(
  {
    uri: 'https://example.com/episode.mp3',
    metadata: { title: 'Episode 12', artist: 'The Show', artworkUri: 'https://example.com/cover.jpg' },
  },
  { staysActiveInBackground: true, showNowPlayingNotification: true },
)
```

One player owns the lock screen controls at a time: the last one that started playing with `showNowPlayingNotification` on. A queue of several sources gets next and previous track buttons. Other players get 15 second skip buttons.

Both settings need native configuration. Debug builds throw from `play()` when it is missing.

On iOS, add the `audio` background mode to `Info.plist`:

```xml
<key>UIBackgroundModes</key>
<array>
  <string>audio</string>
</array>
```

On Android, declare the playback service and its permissions in `AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />

<application>
  <service
    android:name="com.margelo.nitro.media.MediaPlaybackService"
    android:exported="true"
    android:foregroundServiceType="mediaPlayback">
    <intent-filter>
      <action android:name="androidx.media3.session.MediaSessionService" />
    </intent-filter>
  </service>
</application>
```

Android can stop a background app at any time unless it runs a foreground service. Turn on `showNowPlayingNotification` with `staysActiveInBackground` so playback runs in `MediaPlaybackService`.

### Mixing with other apps

`audioMixingMode` controls what happens to music from other apps while a player plays. The default, `'auto'`, stops other audio while the player is audible and mixes with it while the player is muted, so a muted video feed leaves the user's music playing. Use `'mixWithOthers'`, `'duckOthers'` or `'doNotMix'` to choose yourself.

Players pause when headphones are unplugged and when a phone call or another app interrupts them. On iOS they resume after an interruption when the system allows it.

## Picture in picture and full screen

Turn on `allowsPictureInPicture` and call methods on the view's ref:

```tsx
const view = useRef<VideoViewRef>(null)

<VideoView ref={view} player={player} allowsPictureInPicture startsPictureInPictureAutomatically />

view.current?.startPictureInPicture()
view.current?.enterFullscreen()
```

`startsPictureInPictureAutomatically` moves a playing video into picture in picture when the user leaves the app. On Android it needs Android 12 or later. A player in picture in picture keeps playing in the background even without `staysActiveInBackground`.

Full screen uses the system player on iOS. On Android it covers the window, hides the system bars, and the back gesture exits.

Picture in picture needs the `audio` background mode on iOS (see above). On Android, the activity needs:

```xml
<activity
  android:name=".MainActivity"
  android:supportsPictureInPicture="true"
  android:configChanges="screenSize|smallestScreenSize|screenLayout|orientation" />
```

## Feeds

For a vertical video feed, reuse a few players instead of creating one per item. `useMediaPlayerPool` creates a fixed set of players and releases them on unmount. It takes the same settings as `useMediaPlayer`, applied to every player. `acquire(key, source)` returns the player that already has `key`, or loads `source` into the least recently used one:

```tsx
const pool = useMediaPlayerPool(3, { loop: true })
const current = pool.acquire(items[index].id, items[index].source)
pool.acquire(items[index + 1].id, items[index + 1].source)
```

Acquire the previous, next and current items, in that order, and the next item is loaded and paused before the user swipes to it.

`useMediaPreloader` loads the start of items further ahead. A player that later loads the same source starts from the preloaded data:

```tsx
const preloader = useMediaPreloader()
preloader.preload(items[index + 2].source, 4)
```

On Android, `useCaching: true` on a source stores what it downloads in a shared 512 MB disk cache, so replays and preloads read from disk. `MediaCache` reports its size and clears it. iOS has no equivalent cache for streamed media.

The Reels example in the example app's Media screen puts these together.

## Output devices

`RoutePickerButton` opens the system picker for outputs: AirPlay and Bluetooth on iOS, the output switcher on Android.

```tsx
<RoutePickerButton tintColor="white" layout={{ width: 44, height: 44 }} />
```

On iOS, `isExternalPlaybackActive` in the player state reports when a player plays on an AirPlay device. Set the `allowsExternalPlayback` option to `false` to mirror the screen instead.

## Tracks and quality

Once a source loads, its renditions are part of the player state: `audioTracks`, `subtitleTracks` and `videoTracks`, with `selectedAudioTrack` and `selectedSubtitleTrack`:

```tsx
const { audioTracks, subtitleTracks, selectedSubtitleTrack } = usePlayerState(player)

player.selectAudioTrack(audioTracks[1]?.id)
player.selectSubtitleTrack(undefined) // subtitles off
```

Adaptive streams pick a quality level by bandwidth. To cap it, for example on cellular, set `preferredMaxBitrate` or `preferredMaxResolution`, as options or on the player:

```tsx
const player = useMediaPlayer(source, { preferredMaxResolution: { width: 1280, height: 720 } })
```

`videoTracks` lists the quality levels for display. Subtitles render inside `VideoView` on both platforms.

## Thumbnails

`VideoThumbnails` reads frames from a video file without a player. `useVideoThumbnails` wraps it:

```tsx
const { images } = useVideoThumbnails({ uri: 'https://example.com/clip.mp4' }, [0, 5, 10], { maxWidth: 320 })
return images?.map((image, index) => <Image key={index} image={image} />)
```

By default each thumbnail uses the nearest keyframe, which is fast. Pass `exact: true` for the exact frame. Thumbnails work with progressive files such as MP4 and MOV, not with HLS or DASH streams.

## Download for offline playback

`MediaDownloads` saves sources to disk so they play without a network connection. Every instance shares one list of downloads, and the list survives app restarts. `useDownloads` re-renders as downloads progress:

```tsx
import { MediaDownloads, useDownloads, useMediaPlayer } from 'react-nitro-media'

const [downloads] = useState(() => new MediaDownloads())
const list = useDownloads(downloads)

downloads.download('episode-12', { uri: 'https://example.com/episode.m3u8' }, { maxBitrate: 2_000_000 })

// Once its state is 'completed':
const player = useMediaPlayer(downloads.getLocalSource('episode-12'))
```

`pause`, `resume` and `remove` take the same ID. `resume` also retries a failed download. For HLS and DASH streams, `maxBitrate` picks the best video quality at or below that bitrate. Without it the best quality downloads.

Downloads keep running in the background. On iOS, HLS streams download with `AVAssetDownloadURLSession` and files with a background `URLSession`, and both finish while the app is suspended. On Android, declare the download service and its permission in `AndroidManifest.xml`. Debug builds throw from `download()` when they are missing:

```xml
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_DATA_SYNC" />

<application>
  <service
    android:name="com.margelo.nitro.media.MediaDownloadService"
    android:exported="false"
    android:foregroundServiceType="dataSync" />
</application>
```

On Android, a player reads downloaded media from disk whenever its source has the same URI as a completed download, so `getLocalSource` returns the original URI. On iOS it returns a `file:` URL. DRM protected sources cannot be downloaded yet.

## Read state

Everything about a player that can change, apart from its position, is in one `PlayerState`: `status`, `error`, `isPlaying`, `isBuffering`, `duration`, `isLive`, `playbackRate`, `volume`, `muted`, `videoSize`, `currentIndex`, the tracks and `isExternalPlaybackActive`. `usePlayerState` re-renders when it changes:

```tsx
const { status, isPlaying, isBuffering } = usePlayerState(player)
```

Pass a selector to re-render only when part of it changes:

```tsx
const duration = usePlayerState(player, (state) => state.duration)
```

`isPlaying` is what the player should be doing. It turns `true` on `play()` and stays `true` while the player buffers, so a play button does not flicker. Show a spinner with `isBuffering`.

`status` follows the whole lifecycle: `idle`, `loading`, `ready`, `ended`, `error`, and `released` after `release()`.

The position moves several times a second, so it has its own hook. Use it in a small component so only that component re-renders:

```tsx
function Progress({ player }: { player: MediaPlayer }) {
  const currentTime = useCurrentTime(player)
  const duration = usePlayerState(player, (state) => state.duration)
  return <Text>{`${Math.floor(currentTime)} / ${Math.floor(duration)}`}</Text>
}
```

## React to changes

Outside React, or to act on a transition, listen to the state. The listener gets the new state and the one before it, and changes made together arrive in one call:

```tsx
useEffect(() => {
  const subscription = player.addOnStateChangedListener((state, previous) => {
    if (state.status === 'ended' && previous.status !== 'ended') showNextVideo()
  })
  return () => subscription.remove()
}, [player])
```

`addOnTimeChangedListener` reports the position and buffered position every `timeUpdateInterval` while playing, and after seeks.

## Sources

A source is a URL string or a `MediaSource`:

| Field | Description |
|-------|-------------|
| `uri` | An `https:` or `file:` URL. |
| `headers` | HTTP headers for every request, such as `Authorization`. |
| `contentType` | `'auto'` (default), `'hls'`, `'dash'`, `'smoothStreaming'` or `'progressive'`. DASH and Smooth Streaming play on Android only. |
| `startPosition` | Where playback starts, in seconds. |

## Protected content

Add `drm` to a source to play DRM protected streams. iOS supports FairPlay. Android supports Widevine and ClearKey:

```tsx
const source = Platform.select({
  ios: {
    uri: 'https://example.com/movie.m3u8',
    drm: {
      type: 'fairplay',
      licenseServer: 'https://example.com/fairplay/license',
      certificateUri: 'https://example.com/fairplay/certificate',
      headers: { Authorization: `Bearer ${token}` },
    },
  },
  android: {
    uri: 'https://example.com/movie.mpd',
    drm: { type: 'widevine', licenseServer: 'https://example.com/widevine/license' },
  },
})
```

The player sends key requests to `licenseServer` with HTTP POST and the given headers. FairPlay does not work in the iOS Simulator, so test on a device. Protected sources are not preloaded on iOS, thumbnails cannot read them, and they cannot be downloaded.

## One view per player

A player shows its picture in one `VideoView` at a time. Giving it to a second view moves the picture there, and the first view goes blank. ExoPlayer renders to a single surface, and iOS behaves the same way so code works alike on both platforms. In a feed, reuse a few players and pass each one to whichever view is on screen.

On Android, a player decodes video only while a view shows it, so audio playback holds no video decoder. Showing a playing player in a view starts the picture at the next keyframe.
