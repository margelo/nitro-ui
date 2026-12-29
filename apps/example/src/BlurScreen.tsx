import { useMemo, useState } from 'react'
import { Platform } from 'nitro-ui-core'
import {
  Blur, Image, ScrollView, ScrollViewContent, TapGestureRecognizer, Text, View, useSafeAreaInsets,
  type BlurGradient,
} from 'nitro-ui-renderer'
import meadow from './assets/images/blur-meadow.jpg'

const android = Platform.OS === 'android'
// Android draws other system font weights only from API 28, and this screen also runs on API 26.
const bold = android ? 'regular' : 'bold'
const semibold = android ? 'regular' : 'semibold'
const colors = ['#2455d9', '#d12563', '#6636bd', '#047c85', '#ba5424']
const photoBlur: BlurGradient = { axis: 'vertical', startRadius: 0, endRadius: 24 }

export function BlurScreen() {
  const [enabled, setEnabled] = useState(true)
  const [showPhoto, setShowPhoto] = useState(false)
  const insets = useSafeAreaInsets()
  const toggleBlur = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => setEnabled((current) => !current)
    return recognizer
  }, [])
  const toggleExample = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => setShowPhoto((current) => !current)
    return recognizer
  }, [])
  return (
    <View
      layout={{
        flex: 1,
        paddingHorizontal: 16,
        paddingTop: 12 + (android ? 0 : insets.top),
        paddingBottom: android ? 0 : insets.bottom,
        gap: 10,
      }}
      style={{ background: '#f4f6fe' }}
    >
      <View layout={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text layout={{ flexShrink: 1 }} fontSize={20} fontWeight={bold} color="#142450">
          {showPhoto ? 'Blur over a photo' : 'Scroll behind the tab bar'}
        </Text>
        <Text
          gestureRecognizers={[toggleBlur]}
          layout={{ paddingVertical: 9, paddingHorizontal: 12, overflow: 'hidden' }}
          style={{ background: enabled ? '#2250cc' : '#e5eaff', cornerRadius: 9 }}
          color={enabled ? '#ffffff' : '#193384'}
          fontSize={13}
          fontWeight={semibold}
        >
          {enabled ? 'Blur on' : 'Blur off'}
        </Text>
      </View>
      {android && (
        <Text
          gestureRecognizers={[toggleExample]}
          layout={{ alignSelf: 'flex-start', paddingVertical: 7 }}
          color="#2250cc"
          fontSize={14}
          fontWeight={semibold}
        >
          {showPhoto ? 'Show scroll example' : 'Show photo example'}
        </Text>
      )}
      {showPhoto ? <PhotoExample enabled={enabled} /> : <ScrollExample enabled={enabled} />}
    </View>
  )
}

function ScrollExample({ enabled }: { enabled: boolean }) {
  return (
    <Blur.Root layout={{ flex: 1, overflow: 'hidden' }} style={{ background: '#e5eaff', cornerRadius: 16 }}>
      <Blur.Background style={{ background: '#e5eaff' }}>
        <ScrollView layout={{ flex: 1 }} showsVerticalScrollIndicator={false}>
          <ScrollViewContent layout={{ gap: 7, padding: 8, paddingBottom: 92 }}>
            {Array.from({ length: 32 }, (_, index) => (
              <View
                key={index}
                layout={{ height: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, overflow: 'hidden' }}
                style={{ background: colors[index % colors.length], cornerRadius: 10 }}
              >
                <Text color="#ffffff" fontWeight={bold} fontSize={20}>{String(index + 1).padStart(2, '0')}</Text>
                <Text color="#ffffff" fontSize={15}>Moving content</Text>
              </View>
            ))}
          </ScrollViewContent>
        </ScrollView>
      </Blur.Background>
      <Blur.Foreground
        isUserInteractionEnabled={false}
        material={enabled ? 'systemChromeMaterialDark' : 'none'}
        android={{ radius: enabled ? 20 : 0 }}
        layout={{
          position: 'absolute', left: 8, right: 8, bottom: 8, height: 62,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', overflow: 'hidden',
        }}
        style={{ background: '#121d4870', cornerRadius: 13 }}
      >
        <Text color="#ffffff" fontWeight={semibold} fontSize={14}>FEED</Text>
        <Text color="#ffffff" fontWeight={semibold} fontSize={14}>SAVED</Text>
        <Text color="#ffffff" fontWeight={semibold} fontSize={14}>PROFILE</Text>
      </Blur.Foreground>
    </Blur.Root>
  )
}

function PhotoExample({ enabled }: { enabled: boolean }) {
  const [progressive, setProgressive] = useState(true)
  const toggleProgressive = useMemo(() => {
    const recognizer = new TapGestureRecognizer()
    recognizer.onTap = () => setProgressive((current) => !current)
    return recognizer
  }, [])
  const radius = progressive ? photoBlur : 20

  return (
    <>
      <Blur.Root
        layout={{ width: '100%', aspectRatio: 1.15, overflow: 'hidden' }}
        style={{ cornerRadius: 16 }}
      >
        <Blur.Background>
          <Image image={meadow} resizeMode="cover" layout={{ flex: 1 }} />
        </Blur.Background>
        <Blur.Foreground
          isUserInteractionEnabled={false}
          android={{ radius: enabled ? radius : 0 }}
          layout={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
        />
      </Blur.Root>
      <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <Text layout={{ flexShrink: 1 }} color="#25356c" fontSize={14}>
          {progressive ? '0 dp at the top, 24 dp at the bottom' : '20 dp across the photo'}
        </Text>
        <Text
          gestureRecognizers={[toggleProgressive]}
          layout={{ paddingVertical: 7, paddingHorizontal: 10, overflow: 'hidden' }}
          style={{ background: '#e5eaff', cornerRadius: 9 }}
          color="#193384"
          fontSize={13}
          fontWeight={semibold}
        >
          {progressive ? 'Progressive' : 'Uniform'}
        </Text>
      </View>
    </>
  )
}
