import { DevBundles } from 'nitro-ui-dev'
import { Fonts } from 'nitro-ui-renderer/hybrids'
import assetName from 'nitro:asset-name'

// Names hash the font's contents, so a copy in the app build is never stale.
if (Fonts.hasResource(assetName) === false) {
  // Text shows the system font until the download finishes, instead of failing.
  Fonts.expectFont(assetName)
  const url = `${DevBundles.getServerURL()}/assets/${assetName}`
  fetch(url)
    .then(async response => {
      if (response.ok === false) {
        const message = await response.text()
        throw new Error(`${url} returned HTTP ${response.status}: ${message}`)
      }
      Fonts.registerFont(assetName, await response.arrayBuffer())
    })
    .catch((error: unknown) => console.error(error))
}

export default assetName
