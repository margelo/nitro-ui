import { BundleSignature } from './specs/BundleSignature.nitro'

// Signed bundles use Re.Pack's layout: the code, then this mark and a JWT, padded with zero bytes
// so that the mark starts exactly `signatureSize` bytes before the end.
const signatureMark = '/* RCSSB */'
const signatureSize = 1280

const base64URLAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** A downloaded bundle split into its code and the token that signs it, if it has one. */
export interface SignedBundle {
  code: ArrayBuffer
  token: string | undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function decodeBase64URL(value: string): Uint8Array {
  const bytes: number[] = []
  let buffer = 0
  let bits = 0

  for (const character of value) {
    const index = base64URLAlphabet.indexOf(character)
    if (index === -1) {
      throw new Error('The signature token is not base64url.')
    }

    buffer = (buffer << 6) | index
    bits += 6

    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 0xff)
      buffer &= (1 << bits) - 1
    }
  }

  return new Uint8Array(bytes)
}

/** Decodes a part of the JWT, naming the remote when the part is malformed. */
function decodeJSON(part: string, remote: string): unknown {
  try {
    const text = new TextDecoder().decode(decodeBase64URL(part))
    const value: unknown = JSON.parse(text)
    return value
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`The signature of remote ${remote} is malformed: ${reason}`)
  }
}

/** Splits a bundle into its code and its signature token. Bundles without the signature mark are unsigned. */
export function splitSignature(bytes: ArrayBuffer): SignedBundle {
  if (bytes.byteLength < signatureSize) {
    return { code: bytes, token: undefined }
  }

  const tail = new Uint8Array(bytes, bytes.byteLength - signatureSize)
  const text = new TextDecoder().decode(tail)
  if (!text.startsWith(signatureMark)) {
    return { code: bytes, token: undefined }
  }

  const token = text.slice(signatureMark.length).split('\0').join('').trim()
  const code = bytes.slice(0, bytes.byteLength - signatureSize)
  return { code: code, token: token }
}

/**
 * Checks that `token` is an RS256 JWT that `publicKey` signed, and that its `hash` is the SHA-256 of `code`.
 * Throws when either check fails.
 */
export function verifySignature(code: ArrayBuffer, token: string, publicKey: string, remote: string): void {
  const [header, payload, signature, ...rest] = token.split('.')
  if (header === undefined || payload === undefined || signature === undefined || rest.length > 0) {
    throw new Error(`The signature of remote ${remote} is not a JWT.`)
  }

  const headerValue = decodeJSON(header, remote)
  if (!isRecord(headerValue) || headerValue.alg !== 'RS256') {
    throw new Error(`Remote ${remote} is not signed with RS256.`)
  }

  const crypto = new BundleSignature()
  if (!crypto.verifyRS256(`${header}.${payload}`, signature, publicKey)) {
    throw new Error(`The signature of remote ${remote} does not match the host's public key.`)
  }

  const payloadValue = decodeJSON(payload, remote)
  const hash = isRecord(payloadValue) ? payloadValue.hash : undefined
  if (typeof hash !== 'string') {
    throw new Error(`The signature of remote ${remote} has no bundle hash.`)
  }

  if (hash !== crypto.sha256(code)) {
    throw new Error(`Remote ${remote} changed after it was signed.`)
  }
}
