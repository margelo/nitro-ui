const base64Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// The value of each base64 character by its character code. Other characters map to 255.
const base64Values = new Uint8Array(128).fill(255)
for (const [index, character] of [...base64Alphabet].entries()) {
  base64Values[character.charCodeAt(0)] = index
}

function base64Value(text: string, index: number): number {
  const code = text.charCodeAt(index)
  const value = code < 128 ? base64Values[code] : undefined
  if (value === undefined || value === 255) {
    throw new Error('nitro-ui-mf found an embedded asset that is not base64.')
  }

  return value
}

/**
 * Decodes an image or font that the nitro-ui-mf plugin embedded in a remote's bundle as padded base64.
 * The remote's modules call it, so it runs in the host's runtime.
 */
export function decodeInlineAsset(text: string): ArrayBuffer {
  let padding = 0
  if (text.endsWith('==')) {
    padding = 2
  } else if (text.endsWith('=')) {
    padding = 1
  }

  const bytes = new Uint8Array((text.length / 4) * 3 - padding)

  let written = 0
  for (let index = 0; index < text.length; index += 4) {
    const first = base64Value(text, index)
    const second = base64Value(text, index + 1)
    bytes[written] = (first << 2) | (second >> 4)
    written += 1

    if (written < bytes.length) {
      const third = base64Value(text, index + 2)
      bytes[written] = ((second & 0x0f) << 4) | (third >> 2)
      written += 1

      if (written < bytes.length) {
        const fourth = base64Value(text, index + 3)
        bytes[written] = ((third & 0x03) << 6) | fourth
        written += 1
      }
    }
  }

  return bytes.buffer
}
