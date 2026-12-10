import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { SharedElement, useNavigation, type StackNavigationProp } from 'nitro-ui-navigation'
import { GestureRecognizerState, Image, PinchGestureRecognizer, ScrollView, ScrollViewContent, TapGestureRecognizer, View, useSafeAreaInsets, type ImageProps, type ViewSpec } from 'nitro-ui-renderer'
import type { ImageLoader } from 'nitro-ui-renderer/hybrids'
import { Text } from './Text'
import nitroIcon from './assets/nitro.svg'
import homeIcon from './assets/icons/home.svg'
import landscape from './assets/images/landscape.png'
import landscapeJpg from './assets/images/landscape.jpg'
import portraitJpeg from './assets/images/portrait.jpeg'
import { createWebImageLoader } from './createWebImageLoader'

const remoteImage = createWebImageLoader('https://raw.githubusercontent.com/github/explore/main/topics/swift/swift.png')

const bundledImages = [
  { id: 'nitro-icon', title: 'SVG', description: 'Vector image', image: nitroIcon },
  { id: 'landscape-png', title: 'PNG', description: 'Transparency and 1x / 2x / 3x variants', image: landscape },
  { id: 'landscape-jpg', title: 'JPEG (.jpg)', description: 'Bundled landscape', image: landscapeJpg },
  { id: 'portrait-jpeg', title: 'JPEG (.jpeg)', description: 'Bundled portrait', image: portraitJpeg },
] as const satisfies readonly { id: string; title: string; description: string; image: ImageLoader }[]

type BundledImageId = (typeof bundledImages)[number]['id']
type LoadedImage = Awaited<ReturnType<ImageLoader['loadImage']>>
type BundledImage = {
  id: BundledImageId
  title: string
  description: string
  image: LoadedImage
}
type GalleryLoadResult = { images: readonly BundledImage[] } | { error: unknown }

const BundledImagesContext = createContext<readonly BundledImage[] | undefined>(undefined)

export function BundledImagesProvider({ children }: PropsWithChildren) {
  const [result, setResult] = useState<GalleryLoadResult>()
  useEffect(() => {
    let active = true
    const requests = bundledImages.map(async (item): Promise<BundledImage> => {
      const image = await item.image.loadImage()
      return { ...item, image: image }
    })
    const loaded = Promise.all(requests)
    void loaded.then(
      images => { if (active) setResult({ images: images }) },
      (error: unknown) => { if (active) setResult({ error: error }) },
    )
    return () => { active = false }
  }, [])
  if (result && 'error' in result) {
    throw result.error
  }
  return <BundledImagesContext.Provider value={result?.images}>{children}</BundledImagesContext.Provider>
}

export type ImageRoutes = {
  Images: undefined
  ImageDetail: { imageId: BundledImageId }
}

const resizeModes: { mode: NonNullable<ImageProps['resizeMode']>; description: string }[] = [
  { mode: 'contain', description: 'Fits the whole image' },
  { mode: 'cover', description: 'Fills the frame and crops the edges' },
  { mode: 'stretch', description: 'Stretches to fill the frame' },
  { mode: 'center', description: 'Centers the image at its native size' },
]

function ImageExample({ title, description, image, resizeMode = 'contain', androidEnableHardwareBitmap = false, imageId, onTap }: {
  title: string
  description: string
  image: LoadedImage | ImageLoader
  resizeMode?: ImageProps['resizeMode']
  androidEnableHardwareBitmap?: boolean
  imageId?: BundledImageId
  onTap?: () => void
}) {
  const gestures = useMemo(() => {
    if (onTap === undefined) return undefined
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onTap
    return [gesture]
  }, [onTap])
  const thumbnail = (
    <Image
      image={image}
      resizeMode={resizeMode}
      androidEnableHardwareBitmap={androidEnableHardwareBitmap}
      layout={{ width: 128, height: 128, overflow: 'hidden' }}
      style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 4 }}
    />
  )

  return (
    <View
      layout={{ flexDirection: 'row', alignItems: 'center', padding: 12, marginBottom: 12 }}
      style={{ background: 'rgba(120, 120, 128, 0.08)', cornerRadius: 8 }}
      gestureRecognizers={gestures}
    >
      {imageId ? <SharedElement id={imageId}>{thumbnail}</SharedElement> : thumbnail}
      <View layout={{ flex: 1, marginLeft: 12 }}>
        <Text>{title}</Text>
        <Text layout={{ marginTop: 4 }}>{description}</Text>
      </View>
    </View>
  )
}

function MagnifiedImage({ image }: { image: ImageProps['image'] }) {
  const picture = useRef<ViewSpec | null>(null)
  const gestures = useMemo(() => {
    const pinch = new PinchGestureRecognizer()
    let startingScale = 1
    let anchor = { x: 0, y: 0 }
    let initialPosition = { x: 0, y: 0 }
    pinch.onPinch = (event, viewport) => {
      const target = picture.current
      if (target === null) return
      if (event.state === GestureRecognizerState.Began) {
        startingScale = target.scale.x
        initialPosition = target.translation
        anchor = event.location
      }
      if (event.state === GestureRecognizerState.Changed) {
        const size = viewport.getFrame()
        const limitedScale = Math.min(4, startingScale * event.scale)
        const scale = Math.max(1, limitedScale)
        const factor = scale / startingScale
        const current = event.location
        const x = current.x - size.width / 2 - factor * (anchor.x - size.width / 2 - initialPosition.x)
        const y = current.y - size.height / 2 - factor * (anchor.y - size.height / 2 - initialPosition.y)
        target.setScale(scale, scale, 1)
        target.setTranslation(x, y, 0)
      }
    }
    const reset = new TapGestureRecognizer()
    reset.numberOfTapsRequired = 2
    reset.onTap = () => {
      const target = picture.current
      target?.setScale(1, 1, 1)
      target?.setTranslation(0, 0, 0)
    }
    return [pinch, reset]
  }, [])
  return (
    <View
      gestureRecognizers={gestures}
      layout={{ height: 320, overflow: 'hidden' }}
      style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 4 }}
    >
      <Image
        ref={view => { picture.current = view }}
        image={image}
        decodeSize="original"
        resizeMode="contain"
        layout={{ flex: 1 }}
      />
    </View>
  )
}

export function ImageDetailScreen({ route }: { route: { params: ImageRoutes['ImageDetail'] } }) {
  const insets = useSafeAreaInsets()
  const images = useContext(BundledImagesContext)
  const { imageId } = route.params
  const item = images?.find(image => image.id === imageId)
  if (item === undefined) {
    throw new Error(`Unknown bundled image: ${imageId}`)
  }
  return (
    <View layout={{ flex: 1, paddingTop: insets.top + 16, paddingHorizontal: 16 }}>
      <SharedElement id={item.id}>
        <MagnifiedImage image={item.image} />
      </SharedElement>
      <Text layout={{ marginTop: 16 }}>{item.title}</Text>
      <Text layout={{ marginTop: 4 }}>{item.description}</Text>
    </View>
  )
}

function SharedImagePreviews({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <View layout={{ flexDirection: 'row', marginTop: 12 }}>
        <Image image={landscape} resizeMode="contain" layout={{ width: 128, aspectRatio: 1.6, marginRight: 12 }} />
        <Image image={landscape} resizeMode="contain" layout={{ width: 128, aspectRatio: 1.6 }} />
      </View>
    )
  }
  return <Text layout={{ marginTop: 12 }}>Previews hidden</Text>
}

export function ImagesScreen() {
  const navigation = useNavigation<StackNavigationProp<ImageRoutes, 'Images'>>()
  const insets = useSafeAreaInsets()
  const images = useContext(BundledImagesContext)
  const [showPreviews, setShowPreviews] = useState(true)
  const togglePreviews = useMemo(() => {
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
          {images?.map(item => (
            <ImageExample
              key={item.id}
              imageId={item.id}
              title={item.title}
              description={item.description}
              image={item.image}
              onTap={() => navigation.push('ImageDetail', { imageId: item.id })}
            />
          ))}

          <Text layout={{ marginTop: 12, marginBottom: 12 }}>Resize modes</Text>
          {resizeModes.map(item => <ImageExample key={item.mode} title={item.mode} description={item.description} image={landscape} resizeMode={item.mode} />)}

          <View layout={{ marginTop: 12, marginBottom: 24 }}>
            <Text>Shared image</Text>
            <Text layout={{ marginTop: 8 }}>Both previews share one image. Hide and show them to test reuse.</Text>
            <View
              layout={{ padding: 12, marginTop: 12, alignSelf: 'flex-start' }}
              style={{ background: 'rgba(120, 120, 128, 0.16)', cornerRadius: 6 }}
              gestureRecognizers={togglePreviews}
            >
              <Text>{toggleLabel}</Text>
            </View>
            <SharedImagePreviews visible={showPreviews} />
          </View>

          <Text layout={{ marginBottom: 12 }}>Tint</Text>
          <View layout={{ flexDirection: 'row', marginBottom: 24 }}>
            <Image image={homeIcon} resizeMode="contain" layout={{ width: 48, height: 48, marginRight: 12 }} style={{ tintColor: '#ff3b30' }} />
            <Image image={homeIcon} resizeMode="contain" layout={{ width: 48, height: 48 }} style={{ tintColor: '#007aff' }} />
          </View>

          <Text layout={{ marginBottom: 12 }}>Hardware bitmap</Text>
          <ImageExample
            title="Graphics memory"
            description="Android keeps this decode in graphics memory instead of on the heap"
            image={portraitJpeg}
            resizeMode="cover"
            androidEnableHardwareBitmap
          />

          <Text layout={{ marginTop: 12, marginBottom: 12 }}>Remote image</Text>
          <ImageExample title="Remote PNG" description="Loaded over HTTPS" image={remoteImage} />
        </ScrollViewContent>
      </ScrollView>
    </View>
  )
}
