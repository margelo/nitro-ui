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
  forEach(callback: (value: string | RequestFile, name: string) => void): void
}

interface FileReference {
  uri: string
  name?: string
  fileName?: string
  type?: string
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

export type RequestBody = string | ArrayBuffer | ArrayBufferView | RequestBlob | RequestSearchParams | RequestFormData | NativeFormData | null

export interface NormalizedRequestBody {
  body?: string | ArrayBuffer
  contentType?: string
  multipart?: true
}

type ReadFile = (uri: string) => Promise<ArrayBuffer>

declare class FileReader {
  readonly result: ArrayBuffer | string | null
  readonly error: Error | null
  onload: (() => void) | null
  onerror: (() => void) | null
  readAsArrayBuffer(blob: RequestBlob): void
}

// The bundled Hermes runtime installs the standard TextEncoder extension.
declare class TextEncoder {
  encode(text: string): Uint8Array<ArrayBuffer>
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

function randomBoundaryToken(): string {
  const random = Math.random()
  const token = random.toString(36)
  return token.slice(2)
}

async function encodeFormData(form: RequestFormData | NativeFormData, readFile: ReadFile): Promise<NormalizedRequestBody> {
  const parts: { name: string, value: string | RequestFile | FileReference }[] = []
  if ('getParts' in form) {
    for (const part of form.getParts()) {
      // React Native includes fieldName at runtime but omits it from its FormDataPart declaration.
      if (typeof part.fieldName !== 'string') throw new TypeError('Missing multipart field name.')
      const value = 'string' in part ? part.string : part
      parts.push({ name: part.fieldName, value: value })
    }
  } else {
    form.forEach((value, name) => {
      parts.push({ name: name, value: value })
    })
  }

  const first = randomBoundaryToken()
  const second = randomBoundaryToken()
  const boundary = `----ReactNitroFormBoundary${first}${second}`
  const chunks: Uint8Array[] = []
  const encoder = new TextEncoder()
  for (const { name, value } of parts) {
    const field = normalizeLines(name)
    const escaped = escapeParameter(field)
    const header = `--${boundary}\r\nContent-Disposition: form-data; name="${escaped}"`
    if (typeof value === 'string') {
      const text = normalizeLines(value)
      const bytes = encoder.encode(`${header}\r\n\r\n${text}\r\n`)
      chunks.push(bytes)
    } else {
      let filename: string
      let buffer: ArrayBuffer
      if ('uri' in value) {
        filename = value.fileName ?? value.name ?? 'file'
        buffer = await readFile(value.uri)
      } else {
        filename = value.name ?? 'blob'
        buffer = await readBlob(value)
      }
      const escapedFilename = escapeParameter(filename)
      const mimeType = value.type || 'application/octet-stream'
      if (/[^\x20-\x7e]/.test(mimeType)) throw new TypeError('Invalid multipart file content type.')
      const heading = encoder.encode(`${header}; filename="${escapedFilename}"\r\nContent-Type: ${mimeType}\r\n\r\n`)
      const bytes = new Uint8Array(buffer)
      const newline = encoder.encode('\r\n')
      chunks.push(heading, bytes, newline)
    }
  }
  const ending = encoder.encode(`--${boundary}--\r\n`)
  chunks.push(ending)
  const length = chunks.reduce((total, chunk) => total + chunk.byteLength, 0)
  const result = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    result.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { body: result.buffer, contentType: `multipart/form-data; boundary=${boundary}`, multipart: true }
}

export function normalizeRequestBody(body: RequestBody, readFile: ReadFile): NormalizedRequestBody | Promise<NormalizedRequestBody> {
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
  if ('getParts' in body || ('forEach' in body && 'append' in body)) return encodeFormData(body, readFile)
  if ('slice' in body && 'size' in body && 'type' in body) {
    const contentType = body.type || 'application/octet-stream'
    const bytes = readBlob(body)
    return bytes.then((buffer) => ({ body: buffer, contentType: contentType }))
  }
  throw new TypeError('Unsupported fetch body type.')
}
