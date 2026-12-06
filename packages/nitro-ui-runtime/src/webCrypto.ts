import { SecureRandom } from 'nitro-ui-core'

export type IntegerArray =
  | Int8Array | Uint8Array | Uint8ClampedArray
  | Int16Array | Uint16Array
  | Int32Array | Uint32Array
  | BigInt64Array | BigUint64Array

// The Web Crypto limit for one getRandomValues call.
const maxByteLength = 65536

function isIntegerArray(value: unknown): value is IntegerArray {
  return value instanceof Int8Array || value instanceof Uint8Array || value instanceof Uint8ClampedArray ||
    value instanceof Int16Array || value instanceof Uint16Array ||
    value instanceof Int32Array || value instanceof Uint32Array ||
    value instanceof BigInt64Array || value instanceof BigUint64Array
}

function namedError(name: string, message: string): Error {
  const error = new Error(message)
  error.name = name
  return error
}

/** Fills an integer typed array with cryptographically secure random values and returns it. */
export function getRandomValues<T extends IntegerArray>(array: T): T {
  if (!isIntegerArray(array)) throw namedError('TypeMismatchError', 'getRandomValues requires an integer typed array.')
  const { buffer, byteOffset, byteLength } = array
  if (byteLength > maxByteLength) {
    throw namedError('QuotaExceededError', `getRandomValues can fill at most ${maxByteLength} bytes, not ${byteLength}.`)
  }
  if (!(buffer instanceof ArrayBuffer)) throw new TypeError('getRandomValues requires an ArrayBuffer-backed array.')
  if (byteLength > 0) SecureRandom.fill(buffer, byteOffset, byteLength)
  return array
}

/** Returns a random version 4 UUID. */
export function randomUUID(): string {
  const bytes = new Uint8Array(16)
  SecureRandom.fill(bytes.buffer, 0, 16)
  let uuid = ''
  for (const [index, byte] of bytes.entries()) {
    let value = byte
    // The version and variant bits of RFC 9562.
    if (index === 6) value = (byte & 0x0f) | 0x40
    else if (index === 8) value = (byte & 0x3f) | 0x80
    if (index === 4 || index === 6 || index === 8 || index === 10) uuid += '-'
    const hex = value.toString(16)
    uuid += hex.padStart(2, '0')
  }
  return uuid
}
