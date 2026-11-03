import { useCallback, useState } from 'react'
import { Image, ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View, useSafeAreaInsets, type ImageProps } from 'react-nitro-renderer'
import type { ImageLoader } from 'react-nitro-renderer/hybrids'
import nitroIcon from './assets/nitro.svg'
import landscape from './assets/images/landscape.png'
import landscapeJpg from './assets/images/landscape.jpg'
import portraitJpeg from './assets/images/portrait.jpeg'
import { createWebImageLoader } from './createWebImageLoader'

const remoteImage = createWebImageLoader('https://raw.githubusercontent.com/github/explore/main/topics/swift/swift.png')

const bundledImages: { title: string; description: string; image: ImageLoader }[] = [
  { title: 'SVG', description: 'Vector image', image: nitroIcon },
  { title: 'PNG', description: 'Transparency and 1x / 2x / 3x variants', image: landscape },
  { title: 'JPEG (.jpg)', description: 'Bundled landscape', image: landscapeJpg },
  { title: 'JPEG (.jpeg)', description: 'Bundled portrait', image: portraitJpeg },
]

const resizeModes: { mode: NonNullable<ImageProps['resizeMode']>; description: string }[] = [
  { mode: 'contain', description: 'Fits the whole image' },
  { mode: 'cover', description: 'Fills the frame and crops the edges' },
  { mode: 'stretch', description: 'Stretches to fill the frame' },
  { mode: 'center', description: 'Centers the image at its native size' },
]

function ImageExample({ title, description, image, resizeMode = 'contain' }: {
  title: string
  description: string
  image: ImageLoader
  resizeMode?: ImageProps['resizeMode']
}) {
  return (
    <View
      layout={{ flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 12 }}
      style={{ backgroundColor: 0xf3f4f8ff, cornerRadius: 8 }}
    >
      <Image
        image={image}
        resizeMode={resizeMode}
        layout={{ width: 128, height: 128, overflow: 'hidden' }}
        style={{ backgroundColor: 0xe3e6efff, cornerRadius: 4 }}
      />
      <View layout={{ flex: 1, marginLeft: 12 }}>
        <Text>{title}</Text>
        <Text layout={{ marginTop: 4 }}>{description}</Text>
      </View>
    </View>
  )
}

function SharedImagePreviews({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <View layout={{ flexDirection: 'row', marginTop: 12 }}>
        <Image image={landscape} resizeMode="contain" layout={{ width: 128, height: 80, marginRight: 12 }} />
        <Image image={landscape} resizeMode="contain" layout={{ width: 128, height: 80 }} />
      </View>
    )
  }
  return <Text layout={{ marginTop: 12 }}>Previews hidden</Text>
}

export function ImagesScreen() {
  const insets = useSafeAreaInsets()
  const [showPreviews, setShowPreviews] = useState(true)
  const togglePreviews = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = () => {
      setShowPreviews(visible => !visible)
    }
    return [gesture]
  }, [])
  const toggleLabel = showPreviews ? 'Hide previews' : 'Show previews'

  return (
    <View layout={{ flex: 1, paddingTop: insets.top, paddingRight: insets.right, paddingBottom: insets.bottom, paddingLeft: insets.left }}>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent layout={{ padding: 16 }}>
          <Text layout={{ marginBottom: 12 }}>Bundled images</Text>
          {bundledImages.map(item => <ImageExample key={item.title} title={item.title} description={item.description} image={item.image} />)}

          <Text layout={{ marginTop: 12, marginBottom: 12 }}>Resize modes</Text>
          {resizeModes.map(item => <ImageExample key={item.mode} title={item.mode} description={item.description} image={landscape} resizeMode={item.mode} />)}

          <View layout={{ marginTop: 12, marginBottom: 24 }}>
            <Text>Shared image</Text>
            <Text layout={{ marginTop: 8 }}>Both previews share one image. Hide and show them to test reuse.</Text>
            <View
              layout={{ padding: 12, marginTop: 12, alignSelf: 'flex-start' }}
              style={{ backgroundColor: 0xe3e6efff, cornerRadius: 6 }}
              gestureRecognizers={togglePreviews}
            >
              <Text>{toggleLabel}</Text>
            </View>
            <SharedImagePreviews visible={showPreviews} />
          </View>

          <Text layout={{ marginBottom: 12 }}>Remote image</Text>
          <ImageExample title="Remote PNG" description="Loaded over HTTPS" image={remoteImage} />
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
