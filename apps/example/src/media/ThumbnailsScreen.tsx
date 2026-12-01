import { useState } from 'react'
import { useVideoThumbnails, type MediaSource } from 'react-nitro-media'
import { Image, ScrollView, ScrollViewContent, View } from 'react-nitro-renderer'
import { Text } from '../Text'
import { Button, formatTime } from './MediaControls'

type Clip = {
  name: string
  source: MediaSource
  duration: number
}

const clips: Clip[] = [
  {
    name: 'Big Buck Bunny',
    source: { uri: 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_5MB.mp4' },
    duration: 10,
  },
  {
    name: 'Sintel',
    source: { uri: 'https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_5MB.mp4' },
    duration: 10,
  },
]

const count = 6

/** Generates a strip of thumbnails from a video file without creating a player. */
export function ThumbnailsScreen() {
  const [clipIndex, setClipIndex] = useState(0)
  const [exact, setExact] = useState(true)
  const clip = clips[clipIndex]
  const times = Array.from({ length: count }, (_, index) => ((clip?.duration ?? 0) * index) / count)
  const { images, error } = useVideoThumbnails(clip?.source, times, { maxWidth: 320, exact: exact })

  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        <Text fontSize={15}>{images === undefined && error === undefined ? 'Generating…' : `${count} frames`}</Text>
        {error !== undefined && (
          <Text fontSize={13} color="red" layout={{ marginTop: 4 }}>{error.message}</Text>
        )}
        <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
          {images?.map((image, index) => (
            <View key={index} layout={{ width: '50%', padding: 4 }}>
              <Image image={image} resizeMode="cover" layout={{ width: '100%', aspectRatio: 16 / 9 }} />
              <Text fontSize={13} layout={{ marginTop: 2 }}>{formatTime(times[index] ?? 0)}</Text>
            </View>
          ))}
        </View>
        <View layout={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>
          {clips.map((entry, index) => (
            <Button key={entry.name} text={entry.name} selected={index === clipIndex} onTap={() => setClipIndex(index)} />
          ))}
          <Button text={exact ? 'Exact frames' : 'Keyframes'} onTap={() => setExact(!exact)} />
        </View>
      </ScrollViewContent>
    </ScrollView>
  )
}
