import { useLayoutEffect, useState } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Text, useWindowScene, View } from 'nitro-ui-renderer'
import type { DriveInteraction } from './interactionTypes'

// Keep in step with BenchmarkInteraction.kt.
const links = 24

function LinkScreen(props: { received: (url: string) => void }) {
  const { received } = props
  const scene = useWindowScene()
  const [url, setURL] = useState('none')
  // Subscribes during the commit, so the listener is in place when render() resolves.
  useLayoutEffect(() => {
    const subscription = scene.addOnOpenURLListener((next) => {
      setURL(next)
      received(next)
    })
    return subscription.remove
  }, [received, scene])
  return (
    <View layout={{ flex: 1 }}>
      <Text>{url}</Text>
    </View>
  )
}

export async function prepareLinks(drive: DriveInteraction) {
  const urls: string[] = []
  function received(url: string) {
    urls.push(url)
  }
  await render(<LinkScreen received={received} />)
  return {
    run: () => drive('links'),
    verify: () => {
      expect(urls.length).toBe(links)
      expect(urls.at(-1)).toBe(`nitroui-example://items/${links}`)
    },
  }
}
