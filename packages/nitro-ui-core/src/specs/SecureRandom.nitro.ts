import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/SecureRandom'

/**
 * Generates random bytes with the operating system's cryptographically secure generator.
 * @see {@link SecureRandom.fill}
 */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridSecureRandom' },
})
@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridSecureRandom',
  },
})
export declare class SecureRandom extends HybridObject {
  /**
   * Overwrites `byteLength` bytes of `buffer` with random bytes, starting at `byteOffset`.
   * Throws if the range does not fit in the buffer or the system generator fails.
   */
  static fill(buffer: ArrayBuffer, byteOffset: number, byteLength: number): void
}
