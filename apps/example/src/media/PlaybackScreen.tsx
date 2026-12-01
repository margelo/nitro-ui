import { useEffect, useRef, useState } from 'react'
import { Platform } from 'react-nitro-core'
import {
  useMediaPlayer,
  usePlayerState,
  VideoView,
  type MediaSource,
  type PlayerState,
  type VideoContentFit,
  type VideoViewRef,
  RoutePickerButton,
} from 'react-nitro-media'
import { ScrollView, ScrollViewContent } from 'react-nitro-renderer'
import { Text } from '../Text'
import { Button, Progress, Row } from './MediaControls'

type Sample = {
  name: string
  source: MediaSource
}

const samples: Sample[] = [
  {
    name: 'HLS (Apple bipbop)',
    source: { uri: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8' },
  },
  {
    name: 'MP4 (Big Buck Bunny)',
    source: { uri: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4' },
  },
  {
    name: 'MP3 (audio only)',
    source: { uri: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  },
  // iOS plays HLS but not DASH.
  ...Platform.select<Sample[], Sample[]>({
    ios: [],
    android: [
      {
        name: 'DASH (Angel One)',
        source: { uri: 'https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd', contentType: 'dash' },
      },
      // Google's public Widevine test content and license proxy.
      {
        name: 'DASH with Widevine (Tears of Steel)',
        source: {
          uri: 'https://storage.googleapis.com/wvmedia/cenc/h264/tears/tears.mpd',
          contentType: 'dash',
          drm: { type: 'widevine', licenseServer: 'https://proxy.uat.widevine.com/proxy?provider=widevine_test' },
        },
      },
    ],
  }),
  { name: 'Broken URL', source: { uri: 'https://example.invalid/missing.m3u8' } },
]

const fits: VideoContentFit[] = ['contain', 'cover', 'fill']
const rates = [0.5, 1, 1.5, 2]

function describeChange(state: PlayerState, previous: PlayerState): string[] {
  const changes: string[] = []
  if (state.status !== previous.status) changes.push(`status: ${previous.status} → ${state.status}`)
  if (state.isPlaying !== previous.isPlaying) changes.push(state.isPlaying ? 'playing' : 'paused')
  if (state.isBuffering !== previous.isBuffering) changes.push(state.isBuffering ? 'buffering' : 'buffered')
  if (state.error !== undefined && previous.error === undefined) changes.push(`error: ${state.error.code}`)
  return changes
}

export function PlaybackScreen() {
  const [sampleIndex, setSampleIndex] = useState(0)
  const [contentFit, setContentFit] = useState<VideoContentFit>('contain')
  const [loop, setLoop] = useState(false)
  const [muted, setMuted] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [background, setBackground] = useState(false)
  const [maxHeight, setMaxHeight] = useState(0)
  const [events, setEvents] = useState<string[]>([])
  const videoView = useRef<VideoViewRef>(null)
  const sample = samples[sampleIndex]
  const player = useMediaPlayer(sample?.source, {
    autoPlay: true,
    loop: loop,
    muted: muted,
    playbackRate: playbackRate,
    staysActiveInBackground: background,
    showNowPlayingNotification: background,
    preferredMaxResolution: { width: maxHeight === 0 ? 0 : 4096, height: maxHeight },
  })
  const {
    status,
    error,
    isPlaying,
    isBuffering,
    isLive,
    videoSize,
    audioTracks,
    selectedAudioTrack,
    subtitleTracks,
    selectedSubtitleTrack,
    videoTracks,
  } = usePlayerState(player)
  const log = (...entries: string[]) => setEvents((logged) => [...entries, ...logged].slice(0, 8))

  useEffect(() => {
    const subscription = player.addOnStateChangedListener((state, previous) => {
      const changes = describeChange(state, previous)
      if (changes.length > 0) setEvents((logged) => [...changes, ...logged].slice(0, 8))
    })
    return () => subscription.remove()
  }, [player])

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        <VideoView
          ref={videoView}
          player={player}
          allowsPictureInPicture
          startsPictureInPictureAutomatically
          onPictureInPictureStart={() => log('picture in picture started')}
          onPictureInPictureStop={() => log('picture in picture stopped')}
          onFullscreenEnter={() => log('full screen entered')}
          onFullscreenExit={() => log('full screen exited')}
          contentFit={contentFit}
          layout={{ width: '100%', aspectRatio: 16 / 9 }}
          style={{ background: 'black', cornerRadius: 12 }}
          onFirstFrameRender={() => log('first frame')}
        />
        <Text fontSize={15} layout={{ marginTop: 12 }}>
          {`${sample?.name ?? 'No source'} · ${status}${isBuffering ? ' · buffering' : ''}${isLive ? ' · live' : ''}`}
        </Text>
        <Text fontSize={15} layout={{ marginTop: 4 }}>
          {`${videoSize.width}×${videoSize.height} · ${playbackRate}x${muted ? ' · muted' : ''}`}
        </Text>
        <Progress player={player} />
        {error !== undefined && (
          <Text fontSize={13} color="red" layout={{ marginTop: 4 }}>{`${error.code}: ${error.message}`}</Text>
        )}

        <Row>
          <Button text={isPlaying ? 'Pause' : 'Play'} onTap={() => (isPlaying ? player.pause() : player.play())} />
          <Button text="-10s" onTap={() => player.seekBy(-10)} />
          <Button text="+10s" onTap={() => player.seekBy(10)} />
          <Button text="Replay" onTap={() => player.replay()} />
        </Row>
        <Row>
          <Button text={muted ? 'Unmute' : 'Mute'} onTap={() => setMuted(!muted)} />
          <Button text={loop ? 'Loop: on' : 'Loop: off'} onTap={() => setLoop(!loop)} />
          <Button text={background ? 'Background: plays' : 'Background: pauses'} onTap={() => setBackground(!background)} />
        </Row>
        <Row>
          <Button text="Picture in picture" onTap={() => videoView.current?.startPictureInPicture()} />
          <Button text="Full screen" onTap={() => videoView.current?.enterFullscreen()} />
          <RoutePickerButton layout={{ width: 44, height: 44, marginTop: 8 }} />
        </Row>
        <Row>
          {rates.map((rate) => (
            <Button key={rate} text={`${rate}x`} selected={rate === playbackRate} onTap={() => setPlaybackRate(rate)} />
          ))}
        </Row>
        <Row>
          {fits.map((fit) => (
            <Button key={fit} text={fit} selected={fit === contentFit} onTap={() => setContentFit(fit)} />
          ))}
        </Row>
        <Text fontSize={17} layout={{ marginTop: 16 }}>Tracks</Text>
        <Row>
          {audioTracks.map((track) => (
            <Button
              key={track.id}
              text={`Audio: ${track.label ?? track.language ?? track.id}`}
              selected={track.id === selectedAudioTrack?.id}
              onTap={() => player.selectAudioTrack(track.id)}
            />
          ))}
        </Row>
        <Row>
          <Button text="Subtitles off" selected={selectedSubtitleTrack === undefined} onTap={() => player.selectSubtitleTrack(undefined)} />
          {subtitleTracks.map((track) => (
            <Button
              key={track.id}
              text={track.label ?? track.language ?? track.id}
              selected={track.id === selectedSubtitleTrack?.id}
              onTap={() => player.selectSubtitleTrack(track.id)}
            />
          ))}
        </Row>
        <Row>
          {[0, 480, 720].map((height) => (
            <Button
              key={height}
              text={height === 0 ? 'Any quality' : `Up to ${height}p`}
              selected={height === maxHeight}
              onTap={() => setMaxHeight(height)}
            />
          ))}
        </Row>
        <Text fontSize={13} layout={{ marginTop: 4 }}>
          {`${videoTracks.length} quality levels`}
        </Text>
        <Text fontSize={17} layout={{ marginTop: 16 }}>Sources</Text>
        {samples.map((entry, index) => (
          <Button key={entry.name} text={entry.name} selected={index === sampleIndex} onTap={() => setSampleIndex(index)} />
        ))}
        <Text fontSize={17} layout={{ marginTop: 16 }}>Events</Text>
        {events.map((event, index) => (
          <Text key={`${index}-${event}`} fontSize={13} layout={{ marginTop: 2 }}>{event}</Text>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}
