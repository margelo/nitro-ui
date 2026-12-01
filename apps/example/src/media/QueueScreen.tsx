import { useEffect, useState } from 'react'
import { RoutePickerButton, useMediaPlayer, usePlayerState, type MediaSource } from 'react-nitro-media'
import { ScrollView, ScrollViewContent } from 'react-nitro-renderer'
import { Text } from '../Text'
import { Button, Progress, Row } from './MediaControls'

type Track = {
  title: string
  source: MediaSource
}

const tracks: Track[] = [1, 2, 3].map((number) => ({
  title: `SoundHelix Song ${number}`,
  source: {
    uri: `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${number}.mp3`,
    metadata: {
      title: `SoundHelix Song ${number}`,
      artist: 'T. Schürger',
      albumTitle: 'SoundHelix Examples',
      artworkUri: `https://picsum.photos/seed/nitro-${number}/600`,
    },
  },
}))

const queue = tracks.map((track) => track.source)
const rates = [1, 1.5, 2]

export function QueueScreen() {
  const [playbackRate, setPlaybackRate] = useState(1)
  const [events, setEvents] = useState<string[]>([])
  // The example app declares the background audio mode and MediaPlaybackService for these.
  const player = useMediaPlayer(queue, {
    playbackRate: playbackRate,
    staysActiveInBackground: true,
    showNowPlayingNotification: true,
  })
  const { status, error, isPlaying, isBuffering, currentIndex } = usePlayerState(player)

  useEffect(() => {
    const subscription = player.addOnStateChangedListener((state, previous) => {
      if (state.currentIndex !== previous.currentIndex) {
        const title = tracks[state.currentIndex]?.title ?? 'nothing'
        setEvents((logged) => [`now playing ${title}`, ...logged].slice(0, 6))
      }
      if (state.status === 'ended' && previous.status !== 'ended') {
        setEvents((logged) => ['end of queue', ...logged].slice(0, 6))
      }
    })
    return () => subscription.remove()
  }, [player])

  const track = tracks[currentIndex]
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        <Text fontSize={22}>{track?.title ?? 'Nothing queued'}</Text>
        <Text fontSize={15} layout={{ marginTop: 4 }}>
          {`Track ${currentIndex + 1} of ${tracks.length} · ${status}${isBuffering ? ' · buffering' : ''}`}
        </Text>
        <Progress player={player} />
        {error !== undefined && (
          <Text fontSize={13} color="red" layout={{ marginTop: 4 }}>{`${error.code}: ${error.message}`}</Text>
        )}
        <Row>
          <Button text="Previous" onTap={() => player.previous()} />
          <Button text={isPlaying ? 'Pause' : 'Play'} onTap={() => (isPlaying ? player.pause() : player.play())} />
          <Button text="Next" onTap={() => player.next()} />
          <RoutePickerButton layout={{ width: 44, height: 44, marginTop: 8 }} />
        </Row>
        <Row>
          <Button text="-15s" onTap={() => player.seekBy(-15)} />
          <Button text="+30s" onTap={() => player.seekBy(30)} />
          {rates.map((rate) => (
            <Button key={rate} text={`${rate}x`} selected={rate === playbackRate} onTap={() => setPlaybackRate(rate)} />
          ))}
        </Row>
        <Text fontSize={17} layout={{ marginTop: 16 }}>Queue</Text>
        {tracks.map((entry, index) => (
          <Button key={entry.title} text={entry.title} selected={index === currentIndex} onTap={() => player.skipTo(index)} />
        ))}
        <Text fontSize={17} layout={{ marginTop: 16 }}>Events</Text>
        {events.map((event, index) => (
          <Text key={`${index}-${event}`} fontSize={13} layout={{ marginTop: 2 }}>{event}</Text>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}
