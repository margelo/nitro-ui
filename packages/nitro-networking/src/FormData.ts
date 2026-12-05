import { Blob, File } from './Blob'
import type { FileReference } from './RequestBody'

export type FormDataEntryValue = string | File | FileReference

function fieldName(name: string): string {
  const key = String(name)
  return key.toWellFormed()
}

function entryValue(value: string | Blob | FileReference, fileName?: string): FormDataEntryValue {
  if (value instanceof Blob) {
    if (fileName === undefined && value instanceof File) return value
    const name = fileName ?? 'blob'
    const lastModified = value instanceof File ? value.lastModified : undefined
    return new File([value], name, { type: value.type, lastModified: lastModified })
  }
  if (fileName !== undefined) throw new TypeError('Only a Blob value can have a file name.')
  if (typeof value === 'object' && value !== null && ('uri' in value || 'fileUri' in value)) return value
  const text = String(value)
  return text.toWellFormed()
}

/**
 * Fields for a `multipart/form-data` request body. Besides strings and blobs, a value can be a
 * {@linkcode FileReference} such as `{ uri: 'file:///photo.jpg', name: 'photo.jpg', type: 'image/jpeg' }`.
 */
export class FormData {
  #fields: [name: string, value: FormDataEntryValue][] = []

  get [Symbol.toStringTag](): string { return 'FormData' }

  append(name: string, value: string | Blob | FileReference, fileName?: string): void {
    this.#fields.push([fieldName(name), entryValue(value, fileName)])
  }

  /** Replaces every field called `name` with this one, at the position of the first. */
  set(name: string, value: string | Blob | FileReference, fileName?: string): void {
    const key = fieldName(name)
    const field: [string, FormDataEntryValue] = [key, entryValue(value, fileName)]
    const index = this.#fields.findIndex(([existing]) => existing === key)
    if (index === -1) {
      this.#fields.push(field)
      return
    }
    this.#fields = this.#fields.filter(([existing]) => existing !== key)
    this.#fields.splice(index, 0, field)
  }

  delete(name: string): void {
    const key = fieldName(name)
    this.#fields = this.#fields.filter(([existing]) => existing !== key)
  }

  get(name: string): FormDataEntryValue | null {
    const key = fieldName(name)
    const field = this.#fields.find(([existing]) => existing === key)
    return field === undefined ? null : field[1]
  }

  getAll(name: string): FormDataEntryValue[] {
    const key = fieldName(name)
    const matches = this.#fields.filter(([existing]) => existing === key)
    return matches.map(([, value]) => value)
  }

  has(name: string): boolean {
    const key = fieldName(name)
    return this.#fields.some(([existing]) => existing === key)
  }

  *entries(): IterableIterator<[string, FormDataEntryValue]> {
    for (let index = 0; ; index++) {
      const field = this.#fields[index]
      if (field === undefined) return
      yield [field[0], field[1]]
    }
  }

  *keys(): IterableIterator<string> {
    for (const [key] of this) yield key
  }

  *values(): IterableIterator<FormDataEntryValue> {
    for (const [, value] of this) yield value
  }

  forEach(callback: (value: FormDataEntryValue, key: string, form: FormData) => void, thisArg?: unknown): void {
    for (const [key, value] of this) callback.call(thisArg, value, key, this)
  }

  [Symbol.iterator](): IterableIterator<[string, FormDataEntryValue]> {
    return this.entries()
  }
}
