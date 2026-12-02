import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/BundleSignature'

/** The platform cryptography that checks a remote bundle's code signature. */
@iOS({ language: 'swift', implementation: { className: 'HybridBundleSignature' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridBundleSignature' } })
export declare class BundleSignature extends HybridObject {
  public constructor()

  /** Returns the SHA-256 digest of `data` as lowercase hex. */
  sha256(data: ArrayBuffer): string

  /**
   * Whether `signature` is a valid RS256 signature of `message`.
   * @param message The JWT signing input, encoded as UTF-8.
   * @param signature The signature, encoded as base64url.
   * @param publicKey An RSA public key in PEM format (`-----BEGIN PUBLIC KEY-----`).
   */
  verifyRS256(message: string, signature: string, publicKey: string): boolean
}
