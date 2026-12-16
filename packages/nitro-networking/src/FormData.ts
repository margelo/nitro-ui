import { Blob, File } from './Blob'

/**
 * A file on the device that React Native code appends to a form, e.g. `{ uri: 'file:///…', name: 'a.jpg', type: 'image/jpeg' }`.
 * Native networking reads it when the request is sent.
 */
export type FormDataFileReference = ({ uri: string; fileUri?: string } | { uri?: string; fileUri: string }) & {
  name?: string
  fileName?: string
  type?: string
  mimeType?: string
}

export type FormDataEntryValue = string | File | FormDataFileReference

type Entry = [name: string, value: FormDataEntryValue]

function isFileReference(value: unknown): value is FormDataFileReference {
  if (typeof value !== 'object' || value === null || value instanceof Blob) return false
  return typeof Reflect.get(value, 'uri') === 'string' || typeof Reflect.get(value, 'fileUri') === 'string'
}

function entryValue(value: unknown, filename: string | undefined): FormDataEntryValue {
  if (value instanceof Blob) {
    if (value instanceof File && filename === undefined) return value
    const name = filename ?? (value instanceof File ? value.name : 'blob')
    const lastModified = value instanceof File ? value.lastModified : undefined
    return new File([value], name, { type: value.type, lastModified: lastModified })
  }
  if (isFileReference(value)) {
    if (filename === undefined) return value
    // A reference can name its file in either property, so both take the new name.
    return { ...value, name: filename, fileName: filename }
  }
  return String(value)
}

function requireArguments(count: number, required: number, method: string): void {
  if (count < required) throw new TypeError(`FormData.${method} requires ${required} argument${required === 1 ? '' : 's'}.`)
}

/** Form fields in insertion order, sent as `multipart/form-data`. */
export class FormData {
  #entries: Entry[] = []

  constructor(form?: undefined) {
    if (form !== undefined) throw new TypeError('FormData cannot be created from a form element.')
  }

  append(name: string, value: string | Blob | FormDataFileReference, filename?: string): void {
    requireArguments(arguments.length, 2, 'append')
    this.#entries.push([String(name), entryValue(value, filename)])
  }

  set(name: string, value: string | Blob | FormDataFileReference, filename?: string): void {
    requireArguments(arguments.length, 2, 'set')
    const key = String(name)
    const replacement: Entry = [key, entryValue(value, filename)]
    let replaced = false
    // The first entry with the name takes the new value in place and later ones are removed.
    this.#entries = this.#entries.flatMap((entry): Entry[] => {
      if (entry[0] !== key) return [entry]
      if (replaced) return []
      replaced = true
      return [replacement]
    })
    if (!replaced) this.#entries.push(replacement)
  }

  delete(name: string): void {
    requireArguments(arguments.length, 1, 'delete')
    const key = String(name)
    this.#entries = this.#entries.filter(([entryName]) => entryName !== key)
  }

  get(name: string): FormDataEntryValue | null {
    requireArguments(arguments.length, 1, 'get')
    const key = String(name)
    const entry = this.#entries.find(([entryName]) => entryName === key)
    return entry === undefined ? null : entry[1]
  }

  getAll(name: string): FormDataEntryValue[] {
    requireArguments(arguments.length, 1, 'getAll')
    const key = String(name)
    return this.#entries.filter(([entryName]) => entryName === key).map(([, value]) => value)
  }

  has(name: string): boolean {
    requireArguments(arguments.length, 1, 'has')
    const key = String(name)
    return this.#entries.some(([entryName]) => entryName === key)
  }

  *entries(): IterableIterator<[string, FormDataEntryValue]> {
    // Indexing each step keeps the iterator valid while the callback changes the form, as browsers do.
    for (let index = 0; ; index++) {
      const entry = this.#entries[index]
      if (entry === undefined) return
      yield [entry[0], entry[1]]
    }
  }

  *keys(): IterableIterator<string> {
    for (const [name] of this.entries()) yield name
  }

  *values(): IterableIterator<FormDataEntryValue> {
    for (const [, value] of this.entries()) yield value
  }

  forEach(callback: (value: FormDataEntryValue, name: string, form: FormData) => void, thisArg?: unknown): void {
    for (const [name, value] of this.entries()) callback.call(thisArg, value, name, this)
  }

  [Symbol.iterator](): IterableIterator<[string, FormDataEntryValue]> {
    return this.entries()
  }

  get [Symbol.toStringTag](): string {
    return 'FormData'
  }
}
