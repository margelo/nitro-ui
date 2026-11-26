import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/MMKV'

/** Options for opening an {@linkcode MMKV} store. */
export interface Configuration {
  /** A nonempty ID. Reopening this ID reads the same data. Defaults to `mmkv.default`. */
  id?: string
}

/** A synchronous MMKV store in the app's private data directory. */
@Android({
  language: 'c++',
  implementation: {
    className: 'HybridMMKV',
    include: '<NitroStorage/HybridMMKV.hpp>',
  },
})
@iOS({
  language: 'c++',
  implementation: {
    className: 'HybridMMKV',
    include: '<NitroStorage/HybridMMKV.hpp>',
  },
})
export declare class MMKV extends HybridObject {
  /** Opens a store. Throws if the ID is empty or the store cannot be opened. */
  public constructor(configuration?: Configuration)

  /** The ID used to open this store. */
  readonly id: string

  /** The number of stored keys. */
  readonly length: number

  /** The number of bytes currently used by the store. */
  readonly byteSize: number

  /** Writes a value. Throws if the key is empty or the write fails. */
  set(key: string, value: string | number | boolean | ArrayBuffer): void

  /** Returns the string at this key, or `undefined` if the key is absent. */
  getString(key: string): string | undefined

  /** Returns the number at this key, or `undefined` if the key is absent. */
  getNumber(key: string): number | undefined

  /** Returns the boolean at this key, or `undefined` if the key is absent. */
  getBoolean(key: string): boolean | undefined

  /** Returns a copy of the bytes at this key, or `undefined` if the key is absent. */
  getBuffer(key: string): ArrayBuffer | undefined

  /** Checks whether this store contains the key. */
  contains(key: string): boolean

  /** Removes the key and returns whether it was present. */
  remove(key: string): boolean

  /** Returns the keys in this store in unspecified order. */
  getAllKeys(): string[]

  /** Removes every key in this store. */
  clearAll(): void

  /** Reclaims unused storage space after deleting values. */
  trim(): void
}
