import { useLayoutEffect, useState } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Image, View } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import { NavigationContainer, createBottomTabNavigator, useNavigation, type TabNavigationProp } from 'nitro-ui-navigation'

type Routes = { Photo: undefined; Other: undefined }
const Tab = createBottomTabNavigator<Routes>()
const transitionTime = 1000

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}

function makeImage(value: number) {
  const size = 8
  return ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(size * size * 4).fill(value).buffer,
    width: size,
    height: size,
    pixelFormat: 'BGRA',
  })
}

function createCountingLoader() {
  const image = makeImage(255)
  const counter = { requests: 0 }
  const loader = new ImageLoader(async () => {
    counter.requests++
    return image
  }, { allowCaching: false })
  return { counter: counter, loader: loader }
}

describe('Image prop changed while its screen is hidden', () => {
  it('requests the loader that replaced a native image while the tab was hidden', async () => {
    const photo = createCountingLoader()
    const other = createCountingLoader()
    const still = makeImage(0)
    let navigation: TabNavigationProp<Routes> | undefined
    let showLoader: ((value: boolean) => void) | undefined
    function Photo() {
      const current = useNavigation<TabNavigationProp<Routes>>()
      const [useLoader, setUseLoader] = useState(false)
      useLayoutEffect(() => {
        navigation = current
        showLoader = setUseLoader
      }, [current, setUseLoader])
      return (
        <View layout={{ flex: 1 }}>
          <Image image={useLoader ? photo.loader : still} layout={{ width: 64, height: 64 }} />
        </View>
      )
    }
    function Other() {
      return (
        <View layout={{ flex: 1 }}>
          <Image image={other.loader} layout={{ width: 64, height: 64 }} />
        </View>
      )
    }
    await render(
      <NavigationContainer>
        <Tab.Navigator>
          <Tab.Screen name="Photo" component={Photo} />
          <Tab.Screen name="Other" component={Other} />
        </Tab.Navigator>
      </NavigationContainer>,
    )
    await waitFor(() => expect(navigation !== undefined && showLoader !== undefined).toBe(true), { timeout: 3000 })
    await wait(transitionTime)

    navigation?.jumpTo('Other')
    await waitFor(() => expect(other.counter.requests).toBe(1), { timeout: 3000 })
    await wait(transitionTime)

    // Swap the native image for a loader while the Photo tab is out of the window.
    showLoader?.(true)
    await wait(transitionTime)
    console.log(`requests while hidden: ${photo.counter.requests}`)
    expect(photo.counter.requests).toBe(0)

    navigation?.jumpTo('Photo')
    await wait(transitionTime)
    console.log(`requests after return: ${photo.counter.requests}`)
    await waitFor(() => expect(photo.counter.requests).toBe(1), { timeout: 3000 })
  }, 15000)
})
