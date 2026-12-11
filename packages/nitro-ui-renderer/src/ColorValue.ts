import { normalizeColor } from "./normalizeColor";

export { normalizeColor };

/**
 * A color: a 0xRRGGBBAA number, or a CSS color string such as `'red'`, `'#ff0000'`,
 * `'rgba(255, 0, 0, 0.5)'` or `'hsl(0, 100%, 50%)'`.
 */
export type ColorValue = number | string;

/**
 * Converts a {@linkcode ColorValue} to the 0xRRGGBBAA number that native views take.
 * @throws If the value is not a valid color.
 */
export function processColor(color: ColorValue): number {
  const rgba = normalizeColor(color);
  if (rgba === null) {
    throw new Error(`Invalid color "${color}".`);
  }
  return rgba;
}
