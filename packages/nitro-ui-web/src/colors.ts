/**
 * Converts a packed `0xRRGGBBAA` sRGB color to a CSS color.
 * @throws If {@linkcode color} is not an integer between `0` and `0xffffffff`, matching the native views.
 */
export function cssColor(color: number): string {
  if (Number.isInteger(color) === false || color < 0 || color > 0xffffffff) {
    throw new Error(`Invalid color ${color}: expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.`)
  }
  const red = Math.floor(color / 0x1000000) & 0xff
  const green = (color >>> 16) & 0xff
  const blue = (color >>> 8) & 0xff
  const alpha = color & 0xff
  return `rgb(${red} ${green} ${blue} / ${alpha / 255})`
}

/** Reads a CSS color as a packed `0xRRGGBBAA` number, or undefined when the browser can't represent it as sRGB. */
export function packedColor(css: string): number | undefined {
  const match = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/.exec(css)
  if (match === null) return undefined
  const [, red = '0', green = '0', blue = '0', alphaText = '1'] = match
  const alpha = alphaText.endsWith('%') ? Number.parseFloat(alphaText) / 100 : Number.parseFloat(alphaText)
  const bytes = [Number(red), Number(green), Number(blue), Math.round(alpha * 255)]
  return bytes.reduce((packed, byte) => packed * 256 + byte, 0)
}
