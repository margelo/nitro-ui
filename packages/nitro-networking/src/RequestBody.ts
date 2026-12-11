import type { FormDataPart } from './specs/Networking.nitro'

interface RequestBlob {
  readonly type: string
  readonly size: number
  slice(start?: number, end?: number, contentType?: string): RequestBlob
  arrayBuffer?(): Promise<ArrayBuffer>
}

interface RequestFile extends RequestBlob {
  readonly name?: string
}

interface RequestFormData {
  append(name: string, value: string): void
  forEach(callback: (value: string | RequestFile | FileReference, name: string) => void): void
}

type FileReference = ({ uri: string, fileUri?: string } | { uri?: string, fileUri: string }) & {
  name?: string
  fileName?: string
  type?: string
  mimeType?: string
}

type NativeFormPart = { fieldName?: string } & ({ string: string } | FileReference)

interface NativeFormData {
  getParts(): NativeFormPart[]
}

interface RequestSearchParams {
  append(name: string, value: string): void
  sort(): void
  toString(): string
}

interface RequestStream {
  getReader(): {
    read(): Promise<{ done: true, value?: unknown } | { done: false, value: unknown }>
    releaseLock(): void
  }
}

export type RequestBody = string | ArrayBuffer | ArrayBufferView | RequestBlob | RequestSearchParams | RequestFormData | NativeFormData | RequestStream | null

export interface NormalizedRequestBody {
  body?: string | ArrayBuffer
  contentType?: string
  bodyFormData?: FormDataPart[]
}

declare class FileReader {
  readonly result: ArrayBuffer | string | null
  readonly error: Error | null
  onload: (() => void) | null
  onerror: (() => void) | null
  readAsArrayBuffer(blob: RequestBlob): void
}

function readBlob(blob: RequestBlob): Promise<ArrayBuffer> {
  if (blob.arrayBuffer != null) return blob.arrayBuffer()
  // React Native's Blob provides its bytes through FileReader.
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const bytes = reader.result
      if (bytes instanceof ArrayBuffer) resolve(bytes)
      else reject(new TypeError('FileReader did not return an ArrayBuffer.'))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(blob)
  })
}

/** Native networking sends a complete body, so a stream is read to its end first. */
async function readStream(stream: RequestStream): Promise<ArrayBuffer> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    for (;;) {
      const result = await reader.read()
      if (result.done) break
      const chunk = result.value
      if (!(chunk instanceof Uint8Array)) throw new TypeError('A body stream chunk must be a Uint8Array.')
      chunks.push(chunk)
      length += chunk.byteLength
    }
  } finally {
    reader.releaseLock()
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes.buffer
}

function normalizeLines(value: string): string {
  return value.replace(/\r\n|\r|\n/g, '\r\n')
}

function escapeParameter(value: string): string {
  return value.replace(/[\r\n"]/g, (character) => {
    if (character === '\r') return '%0D'
    if (character === '\n') return '%0A'
    return '%22'
  })
}

function normalizeFormData(form: RequestFormData | NativeFormData): NormalizedRequestBody | Promise<NormalizedRequestBody> {
  const parts: FormDataPart[] = []
  const blobs: { part: FormDataPart, blob: RequestBlob }[] = []
  function append(value: string | RequestFile | FileReference, field: string): void {
    const normalized = normalizeLines(field)
    const name = escapeParameter(normalized)
    if (typeof value === 'string') {
      const text = normalizeLines(value)
      parts.push({ name: name, value: text })
      return
    }

    const type = 'mimeType' in value ? value.type ?? value.mimeType : value.type
    const mimeType = type || 'application/octet-stream'
    if (/[^\x20-\x7e]/.test(mimeType)) throw new TypeError('Invalid multipart file content type.')
    if ('uri' in value || 'fileUri' in value) {
      const fileUri = value.uri ?? value.fileUri
      const filename = value.fileName ?? value.name ?? 'file'
      const escaped = escapeParameter(filename)
      parts.push({ name: name, fileName: escaped, mimeType: mimeType, fileUri: fileUri })
    } else {
      const filename = value.name ?? 'blob'
      const escaped = escapeParameter(filename)
      const part: FormDataPart = { name: name, fileName: escaped, mimeType: mimeType }
      parts.push(part)
      blobs.push({ part: part, blob: value })
    }
  }

  if ('getParts' in form) {
    for (const part of form.getParts()) {
      // React Native includes fieldName at runtime but omits it from its FormDataPart declaration.
      if (typeof part.fieldName !== 'string') throw new TypeError('Missing multipart field name.')
      const value = 'string' in part ? part.string : part
      append(value, part.fieldName)
    }
  } else {
    form.forEach(append)
  }

  const result = { bodyFormData: parts }
  if (blobs.length === 0) return result
  const reads = blobs.map(async ({ part, blob }) => {
    part.bytes = await readBlob(blob)
  })
  const complete = Promise.all(reads)
  return complete.then(() => result)
}

export function normalizeRequestBody(body: RequestBody): NormalizedRequestBody | Promise<NormalizedRequestBody> {
  if (body == null) return {}
  if (typeof body === 'string' || body instanceof ArrayBuffer) return { body: body }
  if (ArrayBuffer.isView(body)) {
    const { buffer, byteOffset, byteLength } = body
    if (buffer instanceof ArrayBuffer && byteOffset === 0 && byteLength === buffer.byteLength) return { body: buffer }
    const view = new Uint8Array(buffer, byteOffset, byteLength)
    const bytes = view.slice()
    return { body: bytes.buffer }
  }
  if ('sort' in body && 'append' in body) {
    const text = body.toString()
    return { body: text, contentType: 'application/x-www-form-urlencoded;charset=UTF-8' }
  }
  if ('getReader' in body) return readStream(body).then((buffer) => ({ body: buffer }))
  if ('getParts' in body || ('forEach' in body && 'append' in body)) return normalizeFormData(body)
  if ('slice' in body && 'size' in body && 'type' in body) {
    const contentType = body.type || 'application/octet-stream'
    const bytes = readBlob(body)
    return bytes.then((buffer) => ({ body: buffer, contentType: contentType }))
  }
  throw new TypeError('Unsupported fetch body type.')
}
