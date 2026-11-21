import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/SecureStorage'

/** Synchronous storage for small device-local credentials. Keys must be nonempty. */
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridSecureStorage' },
})
@iOS({
  language: 'swift',
  implementation: { className: 'HybridSecureStorage' },
})
export declare class SecureStorage extends HybridObject {
  /** Returns undefined if the key is absent. Throws if the value cannot be read. */
  static getString(key: string): string | undefined
  /** Replaces the value at key. Throws if the write fails. */
  static setString(key: string, value: string): void
  /** Removes the value at key. Succeeds if it is already absent. */
  static remove(key: string): void
}
