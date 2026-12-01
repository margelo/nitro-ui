import { useNavigation, type StackNavigationProp } from 'react-nitro-navigation'
import { ScrollView, ScrollViewContent, View } from 'react-nitro-renderer'
import { Text } from '../Text'
import { Button } from './MediaControls'

export type MediaRoutes = {
  Media: undefined
  MediaPlayback: undefined
  MediaQueue: undefined
  MediaReels: undefined
  MediaThumbnails: undefined
  MediaDownloads: undefined
}

type MediaExample = {
  title: string
  description: string
  route: Exclude<keyof MediaRoutes, 'Media'>
}

const examples: MediaExample[] = [
  { title: 'Playback', description: 'Sources, controls, state and content fit', route: 'MediaPlayback' },
  { title: 'Queue', description: 'A playlist that keeps playing in the background, with lock screen controls', route: 'MediaQueue' },
  { title: 'Reels', description: 'A swipeable feed that reuses three players and preloads ahead', route: 'MediaReels' },
  { title: 'Thumbnails', description: 'Frames from a video file without a player', route: 'MediaThumbnails' },
  { title: 'Downloads', description: 'Download a file and an HLS stream, then play them offline', route: 'MediaDownloads' },
]

export function MediaScreen() {
  const navigation = useNavigation<StackNavigationProp<MediaRoutes, 'Media'>>()
  return (
    <ScrollView layout={{ flex: 1 }}>
      <ScrollViewContent layout={{ padding: 16 }}>
        {examples.map((example) => (
          <View key={example.route} layout={{ marginBottom: 12, alignItems: 'flex-start' }}>
            <Button text={example.title} onTap={() => navigation.push(example.route)} />
            <Text fontSize={13} layout={{ marginTop: 4 }}>{example.description}</Text>
          </View>
        ))}
      </ScrollViewContent>
    </ScrollView>
  )
}
