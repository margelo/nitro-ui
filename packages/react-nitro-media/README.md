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

## Read state

Everything about a player that can change, apart from its position, is in one `PlayerState`: `status`, `error`, `isPlaying`, `isBuffering`, `duration`, `isLive`, `playbackRate`, `volume`, `muted`, `videoSize` and `currentIndex`. `usePlayerState` re-renders when it changes:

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

## One view per player

A player shows its picture in one `VideoView` at a time. Giving it to a second view moves the picture there, and the first view goes blank. ExoPlayer renders to a single surface, and iOS behaves the same way so code works alike on both platforms. In a feed, reuse a few players and pass each one to whichever view is on screen.

On Android, a player decodes video only while a view shows it, so audio playback holds no video decoder. Showing a playing player in a view starts the picture at the next keyframe.
