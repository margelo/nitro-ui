import { browser, reportUIError, webHostConfig } from 'nitro-ui-web'
import { relayoutAll } from './relayout'

const faces = new Map<string, FontFace>()
const pending = new Set<() => void>()

function track(face: FontFace) {
  document.fonts.add(face)
  face.load().then(() => {
    for (const invalidate of [...pending]) invalidate()
    pending.clear()
    relayoutAll()
  }, (error: unknown) => reportUIError(error))
}

/** Adds a font from its file data under {@linkcode name}. */
export function registerFont(name: string, data: ArrayBuffer): void {
  if (data.byteLength === 0) throw new Error(`The font data for ${name} is empty.`)
  const previous = faces.get(name)
  if (previous !== undefined) document.fonts.delete(previous)
  const face = new FontFace(name, data)
  faces.set(name, face)
  track(face)
}

/**
 * Returns the CSS family for a font asset, loading a packaged font on first use.
 * {@linkcode invalidate} runs when the font finishes loading so text can be measured again.
 * @throws If no font was registered or packaged under {@linkcode name}.
 */
export function fontFamily(name: string, invalidate: () => void): string {
  let face = faces.get(name)
  if (face === undefined) {
    const config = webHostConfig()
    const file = config.resources.get(name)?.[0]
    if (file === undefined) throw new Error(`Unknown font asset ${name}. Import the .ttf or .otf file so the app packages it.`)
    face = new FontFace(name, `url(${JSON.stringify(new browser.URL(file, config.assetsURL).href)})`)
    faces.set(name, face)
    track(face)
  }
  if (face.status !== 'loaded') pending.add(invalidate)
  return JSON.stringify(name)
}
