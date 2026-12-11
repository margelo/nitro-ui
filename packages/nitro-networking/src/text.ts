declare class TextEncoder {
  encode(input?: string): Uint8Array<ArrayBuffer>
}

declare class TextDecoder {
  decode(input?: ArrayBuffer | ArrayBufferView): string
}

let encoder: TextEncoder | undefined
let decoder: TextDecoder | undefined

/** Encodes text as UTF-8 with one shared encoder. */
export function encodeText(text: string): Uint8Array<ArrayBuffer> {
  encoder ??= new TextEncoder()
  return encoder.encode(text)
}

/** Decodes UTF-8 bytes with one shared decoder, replacing malformed sequences with U+FFFD. */
export function decodeText(bytes: ArrayBuffer | ArrayBufferView): string {
  decoder ??= new TextDecoder()
  return decoder.decode(bytes)
}
