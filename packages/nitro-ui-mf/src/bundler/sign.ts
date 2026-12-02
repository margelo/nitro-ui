import { createHash, createPrivateKey, createSign, type KeyObject } from 'node:crypto'

// Re.Pack's layout: the code, then this mark and a JWT, padded with zero bytes
// so that the mark starts exactly `signatureSize` bytes before the end.
const signatureMark = Buffer.from('/* RCSSB */')
const signatureSize = 1280

function base64URL(value: string): string {
  return Buffer.from(value).toString('base64url')
}

/** Returns a bundle without its signature, so that signing twice replaces the first signature. */
function unsignedCode(bundle: Buffer): Buffer {
  if (bundle.length < signatureSize) {
    return bundle
  }

  const tail = bundle.subarray(bundle.length - signatureSize)
  const mark = tail.subarray(0, signatureMark.length)
  if (!mark.equals(signatureMark)) {
    return bundle
  }

  return bundle.subarray(0, bundle.length - signatureSize)
}

/** Reads the private key, which hosts can only verify signatures from when it is an RSA key of 2048 bits or more. */
function rsaPrivateKey(pem: string): KeyObject {
  const key = createPrivateKey(pem)
  if (key.asymmetricKeyType !== 'rsa') {
    throw new Error(`Sign remotes with an RSA key. This key is ${key.asymmetricKeyType ?? 'not an asymmetric key'}.`)
  }

  const bits = key.asymmetricKeyDetails?.modulusLength ?? 0
  if (bits < 2048) {
    throw new Error(`Sign remotes with an RSA key of at least 2048 bits. This key has ${bits}.`)
  }

  return key
}

/**
 * Appends a code signature that Re.Pack and nitro-ui-mf hosts verify:
 * an RS256 JWT whose `hash` is the SHA-256 of the bundle.
 * @param privateKey An RSA private key in PEM format.
 */
export function signBundle(bundle: Buffer, privateKey: string): Buffer {
  const code = unsignedCode(bundle)
  const hash = createHash('sha256').update(code).digest('hex')

  const header = base64URL(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = base64URL(JSON.stringify({ hash: hash, iat: Math.floor(Date.now() / 1000) }))
  const signingInput = `${header}.${payload}`

  const signer = createSign('RSA-SHA256')
  signer.update(signingInput)
  const signature = signer.sign(rsaPrivateKey(privateKey)).toString('base64url')

  const section = Buffer.concat([signatureMark, Buffer.from(`${signingInput}.${signature}`)])
  if (section.length > signatureSize) {
    throw new Error(`The signature takes ${section.length} bytes, but signed bundles reserve ${signatureSize}. Use a 2048 or 4096-bit RSA key.`)
  }

  // Buffer.concat pads the rest of the reserved bytes with zeros.
  return Buffer.concat([code, section], code.length + signatureSize)
}
