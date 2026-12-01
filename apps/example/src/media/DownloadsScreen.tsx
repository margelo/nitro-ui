import { useMemo, useState } from 'react'
import {
  MediaDownloads,
  useDownloads,
  useMediaPlayer,
  VideoView,
  type Download,
  type DownloadOptions,
  type MediaSource,
} from 'react-nitro-media'
import { ScrollView, ScrollViewContent, View } from 'react-nitro-renderer'
import { Text } from '../Text'
import { Button, Progress, Row } from './MediaControls'

type Item = {
  id: string
  name: string
  source: MediaSource
  options?: DownloadOptions
}

const items: Item[] = [
  {
    id: 'bunny-mp4',
    name: 'Big Buck Bunny, 30 MB MP4 file',
    source: {
      uri: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/1080/Big_Buck_Bunny_1080_10s_30MB.mp4',
      metadata: { title: 'Big Buck Bunny' },
    },
  },
  {
    id: 'bipbop-hls',
    name: 'Apple bipbop, HLS up to 1 Mbps',
    source: {
      uri: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
      metadata: { title: 'bipbop' },
    },
    options: { maxBitrate: 1_000_000 },
  },
]

function describe(download: Download | undefined): string {
  if (download === undefined) return 'Not downloaded'
  const megabytes = (download.bytesDownloaded / 1_000_000).toFixed(1)
  const percent = Math.round(download.progress * 100)
  switch (download.state) {
    case 'queued':
      return 'Queued'
    case 'downloading':
      return `Downloading, ${percent}% (${megabytes} MB)`
    case 'paused':
      return `Paused at ${percent}%`
    case 'completed':
      return `Downloaded, ${megabytes} MB`
    case 'failed':
      return `Failed: ${download.error ?? 'unknown error'}`
  }
}

/** Downloads a file and an HLS stream, then plays them from disk. */
export function DownloadsScreen() {
  const [manager] = useState(() => new MediaDownloads())
  const downloads = useDownloads(manager)
  const [playingId, setPlayingId] = useState<string | undefined>(undefined)
  const playing = useMemo(
    () => (playingId === undefined ? undefined : manager.getLocalSource(playingId)),
    [manager, playingId],
  )
  const player = useMediaPlayer(playing, { autoPlay: true })

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        <VideoView player={player} layout={{ width: '100%', aspectRatio: 16 / 9 }} style={{ background: 'black' }} />
        <Text fontSize={13} layout={{ marginTop: 8 }}>
          {playing === undefined ? 'Play a download to watch it offline.' : playing.uri}
        </Text>
        {playing !== undefined && <Progress player={player} />}
        {items.map((item) => {
          const download = downloads.find((entry) => entry.id === item.id)
          return (
            <View key={item.id} layout={{ marginTop: 20 }}>
              <Text fontSize={17}>{item.name}</Text>
              <Text fontSize={13} layout={{ marginTop: 4 }}>{describe(download)}</Text>
              <Row>
                {download === undefined && (
                  <Button text="Download" onTap={() => manager.download(item.id, item.source, item.options)} />
                )}
                {(download?.state === 'queued' || download?.state === 'downloading') && (
                  <Button text="Pause" onTap={() => manager.pause(item.id)} />
                )}
                {download?.state === 'paused' && <Button text="Resume" onTap={() => manager.resume(item.id)} />}
                {download?.state === 'failed' && <Button text="Retry" onTap={() => manager.resume(item.id)} />}
                {download?.state === 'completed' && (
                  <Button text="Play offline" onTap={() => setPlayingId(item.id)} />
                )}
                {download !== undefined && (
                  <Button
                    text="Remove"
                    onTap={() => {
                      if (playingId === item.id) setPlayingId(undefined)
                      manager.remove(item.id)
                    }}
                  />
                )}
              </Row>
            </View>
          )
        })}
      </ScrollViewContent>
    </ScrollView>
  )
}
