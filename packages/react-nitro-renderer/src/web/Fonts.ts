import { WebHybridObject } from 'react-nitro-core/web'
import type { Fonts as FontsSpec } from '../specs/Fonts.nitro'

function addFace(face: FontFace): void {
  document.fonts.add(face)
  face.load().catch((error: unknown) => console.error(error))
}

export class Fonts extends WebHybridObject {
  /** Makes a TrueType or OpenType font available to `Text` as {@linkcode name}. */
  static registerFont(name: string, data: ArrayBuffer): void {
    addFace(new FontFace(name, data))
  }

  /** Makes a font served at {@linkcode url} available to `Text` as {@linkcode name}. Used for bundled font assets. */
  static registerFontURL(name: string, url: string): void {
    addFace(new FontFace(name, `url(${JSON.stringify(url)})`, { display: 'block' }))
  }
}

Fonts satisfies Pick<typeof FontsSpec, 'registerFont'>
