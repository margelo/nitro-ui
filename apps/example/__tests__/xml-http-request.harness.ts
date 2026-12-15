import { describe, expect, fn, it, waitFor } from 'nitro-ui-harness'
import { BASE } from './testServer'

// XMLHttpRequest on native networking, for libraries without a fetch transport such as Firebase's WebChannel and
// axios's default adapter. The tests follow the XMLHttpRequest standard: states, event order, response types,
// request bodies, and how abort(), timeouts and network errors end a request. Only asynchronous requests exist.

const progressEvents = ['loadstart', 'progress', 'load', 'loadend', 'abort', 'error', 'timeout'] as const

interface Recorded {
  xhr: XMLHttpRequest
  /** `rs<readyState>` for readystatechange, the type for request events and `upload:<type>` for upload events. */
  events: string[]
  /** loaded/total of each request and upload progress event, in order. */
  progress: string[]
}

function record(xhr: XMLHttpRequest): Recorded {
  const recorded: Recorded = { xhr: xhr, events: [], progress: [] }
  xhr.addEventListener('readystatechange', () => recorded.events.push(`rs${xhr.readyState}`))
  for (const type of progressEvents) {
    xhr.addEventListener(type, (event) => {
      recorded.events.push(type)
      recorded.progress.push(`${type} ${event.loaded}/${event.total}`)
    })
    xhr.upload.addEventListener(type, (event) => {
      recorded.events.push(`upload:${type}`)
      recorded.progress.push(`upload:${type} ${event.loaded}/${event.total}`)
    })
  }
  return recorded
}

/** Records a request from open() to loadend. */
function request(setup: (xhr: XMLHttpRequest) => void): Promise<Recorded> {
  return new Promise((resolve) => {
    const recorded = record(new XMLHttpRequest())
    recorded.xhr.addEventListener('loadend', () => resolve(recorded))
    setup(recorded.xhr)
  })
}

function errorName(action: () => void): string {
  try {
    action()
  } catch (error) {
    return error instanceof Error ? error.name : String(error)
  }
  return 'no error'
}

function echoOf(xhr: XMLHttpRequest): unknown {
  return JSON.parse(xhr.responseText)
}

describe('XMLHttpRequest - states', () => {
  it('has the state constants on the class and on instances', () => {
    const xhr = new XMLHttpRequest()
    expect([XMLHttpRequest.UNSENT, XMLHttpRequest.OPENED, XMLHttpRequest.HEADERS_RECEIVED, XMLHttpRequest.LOADING, XMLHttpRequest.DONE]).toEqual([0, 1, 2, 3, 4])
    expect(xhr.DONE).toBe(4)
  })

  it('starts unsent with an empty response', () => {
    const xhr = new XMLHttpRequest()
    expect(xhr.readyState).toBe(XMLHttpRequest.UNSENT)
    expect(xhr.status).toBe(0)
    expect(xhr.statusText).toBe('')
    expect(xhr.responseText).toBe('')
    expect(xhr.responseURL).toBe('')
    expect(xhr.responseXML).toBeNull()
    expect(xhr.getResponseHeader('content-type')).toBeNull()
    expect(xhr.getAllResponseHeaders()).toBe('')
    expect(Object.prototype.toString.call(xhr)).toBe('[object XMLHttpRequest]')
  })

  it('open() moves to OPENED with one readystatechange, even when called again', () => {
    const recorded = record(new XMLHttpRequest())
    recorded.xhr.open('GET', `${BASE}/get`)
    recorded.xhr.open('GET', `${BASE}/get`)
    expect(recorded.xhr.readyState).toBe(XMLHttpRequest.OPENED)
    expect(recorded.events).toEqual(['rs1'])
  })

  it('has an upload object that scripts cannot create', () => {
    expect(new XMLHttpRequest().upload).toBeInstanceOf(XMLHttpRequestUpload)
    // @ts-expect-error Only XMLHttpRequest creates one.
    expect(() => new XMLHttpRequestUpload()).toThrow(TypeError)
  })

  it('identifies the runtime through navigator', () => {
    expect(navigator.product).toBe('NitroUI')
    expect(navigator.userAgent).toBe('NitroUI')
  })
})

describe('XMLHttpRequest - open() and setRequestHeader() validation', () => {
  it('rejects an invalid method with a SyntaxError', () => {
    expect(errorName(() => new XMLHttpRequest().open('bad method', `${BASE}/get`))).toBe('SyntaxError')
  })

  for (const method of ['CONNECT', 'trace', 'TRACK']) {
    it(`rejects the forbidden method ${method} with a SecurityError`, () => {
      expect(errorName(() => new XMLHttpRequest().open(method, `${BASE}/get`))).toBe('SecurityError')
    })
  }

  it('rejects a URL it cannot parse with a SyntaxError', () => {
    expect(errorName(() => new XMLHttpRequest().open('GET', 'not a url'))).toBe('SyntaxError')
  })

  it('rejects a synchronous request with an InvalidAccessError', () => {
    expect(errorName(() => new XMLHttpRequest().open('GET', `${BASE}/get`, false))).toBe('InvalidAccessError')
  })

  it('rejects setRequestHeader() before open()', () => {
    expect(errorName(() => new XMLHttpRequest().setRequestHeader('X-A', '1'))).toBe('InvalidStateError')
  })

  it('rejects an invalid header name or value with a SyntaxError', () => {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', `${BASE}/get`)
    expect(errorName(() => xhr.setRequestHeader('bad name', '1'))).toBe('SyntaxError')
    expect(errorName(() => xhr.setRequestHeader('X-A', 'a\r\nX-Injected: 1'))).toBe('SyntaxError')
  })

  it('rejects send() before open() and a second send()', () => {
    expect(errorName(() => new XMLHttpRequest().send())).toBe('InvalidStateError')
    const xhr = new XMLHttpRequest()
    xhr.open('GET', `${BASE}/delay/10`)
    xhr.send()
    expect(errorName(() => xhr.send())).toBe('InvalidStateError')
    expect(errorName(() => xhr.setRequestHeader('X-A', '1'))).toBe('InvalidStateError')
    expect(errorName(() => { xhr.withCredentials = true })).toBe('InvalidStateError')
    xhr.abort()
  })
})

describe('XMLHttpRequest - a successful request', () => {
  it('fires the standard events in order', async () => {
    const { events } = await request((xhr) => {
      xhr.open('GET', `${BASE}/get`)
      xhr.send()
    })
    expect(events.slice(0, 3)).toEqual(['rs1', 'loadstart', 'rs2'])
    expect(events.slice(-4)).toEqual(['progress', 'rs4', 'load', 'loadend'])
    expect(events.filter((event) => event.startsWith('upload:'))).toEqual([])
  })

  it('exposes status, URL and headers', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('GET', `${BASE}/get?a=1`)
      xhr.send()
    })
    expect(xhr.readyState).toBe(XMLHttpRequest.DONE)
    expect(xhr.status).toBe(200)
    expect(xhr.responseURL).toBe(`${BASE}/get?a=1`)
    expect(xhr.getResponseHeader('Content-Type')).toContain('application/json')
    expect(xhr.getResponseHeader('X-Missing')).toBeNull()
    expect(xhr.getAllResponseHeaders()).toMatch(/^(?:[a-z0-9-]+: [^\r\n]*\r\n)+$/)
    expect(xhr.getAllResponseHeaders()).toContain('content-type: application/json')
    expect(echoOf(xhr)).toMatchObject({ args: { a: '1' } })
  })

  it('reports the final URL after a redirect', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('GET', `${BASE}/redirect/2`)
      xhr.send()
    })
    expect(xhr.status).toBe(200)
    expect(xhr.responseURL).toBe(`${BASE}/get`)
  })

  it('reports progress with the Content-Length as total', async () => {
    const { progress } = await request((xhr) => {
      xhr.open('GET', `${BASE}/bytes/4096`)
      xhr.send()
    })
    expect(progress.at(0)).toBe('loadstart 0/0')
    expect(progress.slice(-2)).toEqual(['load 4096/4096', 'loadend 4096/4096'])
  })

  it('treats an HTTP error status as a load, not an error', async () => {
    const { xhr, events } = await request((xhr) => {
      xhr.open('GET', `${BASE}/status/404`)
      xhr.send()
    })
    expect(xhr.status).toBe(404)
    expect(events.slice(-2)).toEqual(['load', 'loadend'])
  })

  it('reads no body for HEAD', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('HEAD', `${BASE}/get`)
      xhr.send()
    })
    expect(xhr.status).toBe(200)
    expect(xhr.responseText).toBe('')
  })

  it('calls on<event> handlers as well as listeners', async () => {
    const onload = fn()
    const onreadystatechange = fn()
    await request((xhr) => {
      xhr.onload = onload
      xhr.onreadystatechange = onreadystatechange
      xhr.open('GET', `${BASE}/get`)
      xhr.send()
    })
    expect(onload).toHaveBeenCalledTimes(1)
    expect(onreadystatechange).toHaveBeenCalled()
  })

  it('can be opened again after it is done', async () => {
    const xhr = new XMLHttpRequest()
    const first = new Promise((resolve) => xhr.addEventListener('loadend', resolve, { once: true }))
    xhr.open('GET', `${BASE}/get?n=1`)
    xhr.send()
    await first
    const second = new Promise((resolve) => xhr.addEventListener('loadend', resolve, { once: true }))
    xhr.open('GET', `${BASE}/get?n=2`)
    expect(xhr.status).toBe(0)
    xhr.send()
    await second
    expect(echoOf(xhr)).toMatchObject({ args: { n: '2' } })
  })
})

describe('XMLHttpRequest - responseText', () => {
  it('grows while the body streams in', async () => {
    const lengths: number[] = []
    const { xhr } = await request((xhr) => {
      xhr.addEventListener('readystatechange', () => {
        if (xhr.readyState === XMLHttpRequest.LOADING) lengths.push(xhr.responseText.length)
      })
      // Five 4-byte lines, 200 ms apart, so each arrives in its own chunk.
      xhr.open('GET', `${BASE}/drip?count=5&interval=200&size=4`)
      xhr.send()
    })
    expect(xhr.responseText).toBe('000\n001\n002\n003\n004\n')
    expect(lengths.length).toBeGreaterThanOrEqual(3)
    expect(lengths[0]).toBeLessThan(20)
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b))
  })

  it('decodes characters split across chunks', async () => {
    const text = 'naïve €5 🙂 ok'
    const { xhr } = await request((xhr) => {
      xhr.open('GET', `${BASE}/trickle?step=1&interval=5&text=${encodeURIComponent(text)}`)
      xhr.send()
    })
    expect(xhr.responseText).toBe(text)
    expect(xhr.response).toBe(text)
  })
})

describe('XMLHttpRequest - responseType', () => {
  it('"arraybuffer" returns the exact bytes', async () => {
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'arraybuffer'
      xhr.open('GET', `${BASE}/bytes/300000`)
      xhr.send()
    })
    const response: unknown = xhr.response
    expect(response).toBeInstanceOf(ArrayBuffer)
    if (!(response instanceof ArrayBuffer)) return
    const bytes = new Uint8Array(response)
    expect(bytes.byteLength).toBe(300000)
    expect([bytes[0], bytes[255], bytes[256], bytes[299999]]).toEqual([0, 255, 0, 299999 % 256])
  })

  it('"blob" returns a Blob with the response type', async () => {
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'blob'
      xhr.open('GET', `${BASE}/image/png`)
      xhr.send()
    })
    const response: unknown = xhr.response
    expect(response).toBeInstanceOf(Blob)
    if (!(response instanceof Blob)) return
    expect(response.type).toBe('image/png')
    expect(Array.from((await response.bytes()).slice(0, 4))).toEqual([0x89, 0x50, 0x4e, 0x47])
  })

  it('overrideMimeType() sets the type of a blob response', async () => {
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'blob'
      xhr.open('GET', `${BASE}/image/png`)
      xhr.overrideMimeType('application/octet-stream')
      xhr.send()
    })
    const response: unknown = xhr.response
    expect(response instanceof Blob ? response.type : response).toBe('application/octet-stream')
  })

  it('"json" parses the body', async () => {
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'json'
      xhr.open('GET', `${BASE}/get?a=1`)
      xhr.send()
    })
    expect(xhr.response).toMatchObject({ args: { a: '1' } })
  })

  it('"json" returns null for a body that is not JSON', async () => {
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'json'
      xhr.open('GET', `${BASE}/text?phrase=not%20json`)
      xhr.send()
    })
    expect(xhr.response).toBeNull()
  })

  it('returns null from response until a typed response is done', () => {
    const xhr = new XMLHttpRequest()
    xhr.responseType = 'arraybuffer'
    xhr.open('GET', `${BASE}/delay/10`)
    xhr.send()
    expect(xhr.response).toBeNull()
    xhr.abort()
  })

  it('makes responseText unavailable for other types', () => {
    const xhr = new XMLHttpRequest()
    xhr.responseType = 'json'
    expect(errorName(() => xhr.responseText)).toBe('InvalidStateError')
    expect(errorName(() => xhr.responseXML)).toBe('InvalidStateError')
  })

  it('ignores "document" and unknown types', () => {
    const xhr = new XMLHttpRequest()
    xhr.responseType = 'json'
    xhr.responseType = 'document'
    expect(xhr.responseType).toBe('json')
    // @ts-expect-error JavaScript callers can pass any string.
    xhr.responseType = 'stream'
    expect(xhr.responseType).toBe('json')
  })

  it('rejects changing the type or MIME type once the response is done', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('GET', `${BASE}/get`)
      xhr.send()
    })
    expect(errorName(() => { xhr.responseType = 'json' })).toBe('InvalidStateError')
    expect(errorName(() => xhr.overrideMimeType('text/plain'))).toBe('InvalidStateError')
  })
})

describe('XMLHttpRequest - request bodies', () => {
  it('sends a string as UTF-8 text with upload events for its byte length', async () => {
    const { xhr, progress } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.send('é')
    })
    expect(echoOf(xhr)).toMatchObject({ data: 'é', headers: { 'Content-Type': 'text/plain;charset=UTF-8' } })
    expect(progress.filter((event) => event.startsWith('upload:'))).toEqual([
      'upload:loadstart 0/2',
      'upload:progress 2/2',
      'upload:load 2/2',
      'upload:loadend 2/2',
    ])
  })

  it('fires the upload events before the response arrives', async () => {
    const { events } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.send('x')
    })
    expect(events.indexOf('upload:loadend')).toBeLessThan(events.indexOf('rs2'))
  })

  it('keeps a Content-Type that was set and corrects its charset to UTF-8', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.setRequestHeader('Content-Type', 'application/json; charset=latin1')
      xhr.send('{"a":1}')
    })
    expect(echoOf(xhr)).toMatchObject({ json: { a: 1 }, headers: { 'Content-Type': 'application/json;charset=UTF-8' } })
  })

  it('sends bytes exactly', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.send(new Uint8Array([9, 0, 1, 255, 9]).subarray(1, 4))
    })
    expect(echoOf(xhr)).toMatchObject({ dataLength: 3, dataBase64: 'AAH/' })
  })

  it('sends a Blob with its type', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.send(new Blob(['blob body'], { type: 'text/csv' }))
    })
    expect(echoOf(xhr)).toMatchObject({ data: 'blob body', headers: { 'Content-Type': 'text/csv' } })
  })

  it('sends URLSearchParams as a urlencoded form', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('POST', `${BASE}/post`)
      xhr.send(new URLSearchParams('q=two+words'))
    })
    expect(echoOf(xhr)).toMatchObject({ form: { q: 'two words' } })
  })

  it('sends FormData as multipart, fields and files intact', async () => {
    const form = new FormData()
    form.append('name', 'value')
    form.append('file', new File(['hello'], 'a.txt', { type: 'text/plain' }))
    const { xhr } = await request((xhr) => {
      xhr.responseType = 'blob'
      // /echo answers with the body and the Content-Type native networking sent.
      xhr.open('POST', `${BASE}/echo`)
      xhr.send(form)
    })
    const response: unknown = xhr.response
    if (!(response instanceof Blob)) throw new Error('Expected a Blob response.')
    const received = await new Response(response, { headers: { 'Content-Type': xhr.getResponseHeader('content-type') ?? '' } }).formData()
    expect(received.get('name')).toBe('value')
    const file = received.get('file')
    expect(file instanceof File ? [file.name, file.type, await file.text()] : file).toEqual(['a.txt', 'text/plain', 'hello'])
  })

  it('uppercases standard methods and sends others as written', async () => {
    const post = await request((xhr) => {
      xhr.open('post', `${BASE}/anything`)
      xhr.send('x')
    })
    expect(echoOf(post.xhr)).toMatchObject({ method: 'POST' })
    const patch = await request((xhr) => {
      xhr.open('patch', `${BASE}/anything`)
      xhr.send('x')
    })
    expect(echoOf(patch.xhr)).toMatchObject({ method: 'PATCH', data: 'x' })
  })

  it('ignores a body for GET', async () => {
    const { xhr, events } = await request((xhr) => {
      xhr.open('GET', `${BASE}/anything`)
      xhr.send('ignored')
    })
    expect(echoOf(xhr)).toMatchObject({ method: 'GET', data: '' })
    expect(events.filter((event) => event.startsWith('upload:'))).toEqual([])
  })

  it('sends set headers, joining repeated ones and trimming whitespace', async () => {
    const { xhr } = await request((xhr) => {
      xhr.open('GET', `${BASE}/headers`)
      xhr.setRequestHeader('X-Test', ' a ')
      xhr.setRequestHeader('x-test', 'b')
      xhr.send()
    })
    expect(echoOf(xhr)).toMatchObject({ headers: { 'X-Test': 'a, b' } })
  })
})

describe('XMLHttpRequest - abort, timeout and errors', () => {
  it('abort() during the response fires abort and resets the request', async () => {
    const id = `xhr-abort-${Date.now()}`
    const { xhr, events } = await request((xhr) => {
      xhr.onprogress = () => xhr.abort()
      xhr.open('GET', `${BASE}/drip?count=50&interval=100&id=${id}`)
      xhr.send()
    })
    expect(events.slice(-3)).toEqual(['rs4', 'abort', 'loadend'])
    expect(xhr.readyState).toBe(XMLHttpRequest.UNSENT)
    expect(xhr.status).toBe(0)
    expect(xhr.responseText).toBe('')
    // The native request stops, so the server sees the client leave.
    await waitFor(async () => {
      const response = await fetch(`${BASE}/drip/aborted?id=${id}`)
      expect(await response.json()).toEqual({ aborted: true })
    }, { timeout: 3000 })
  })

  it('abort() from a loadstart listener ends the request before it starts', async () => {
    const { xhr, events } = await request((xhr) => {
      xhr.onloadstart = () => xhr.abort()
      xhr.open('POST', `${BASE}/post`)
      xhr.send('x')
    })
    expect(events).toEqual(['rs1', 'loadstart', 'rs4', 'upload:abort', 'upload:loadend', 'abort', 'loadend'])
    expect(xhr.readyState).toBe(XMLHttpRequest.UNSENT)
  })

  it('open() from a loadstart listener cancels the upload without upload events', async () => {
    const recorded = record(new XMLHttpRequest())
    const { xhr, events } = recorded
    xhr.onloadstart = () => {
      xhr.onloadstart = null
      xhr.open('GET', `${BASE}/get`)
    }
    xhr.open('POST', `${BASE}/post`)
    xhr.send('x')
    expect(events).toEqual(['rs1', 'loadstart'])
    expect(xhr.readyState).toBe(XMLHttpRequest.OPENED)
  })

  it('open() and send() from a loadstart listener report only the new upload', async () => {
    const { xhr, progress } = await request((xhr) => {
      xhr.onloadstart = () => {
        xhr.onloadstart = null
        xhr.open('POST', `${BASE}/post`)
        xhr.send('second')
      }
      xhr.open('POST', `${BASE}/post`)
      xhr.send('x')
    })
    expect(progress.filter((event) => event.startsWith('upload:'))).toEqual([
      'upload:loadstart 0/6',
      'upload:progress 6/6',
      'upload:load 6/6',
      'upload:loadend 6/6',
    ])
    expect(echoOf(xhr)).toMatchObject({ data: 'second' })
  })

  it('abort() before send() fires nothing', () => {
    const recorded = record(new XMLHttpRequest())
    recorded.xhr.open('GET', `${BASE}/get`)
    recorded.xhr.abort()
    expect(recorded.events).toEqual(['rs1'])
    expect(recorded.xhr.readyState).toBe(XMLHttpRequest.OPENED)
  })

  it('open() during a request cancels it without events and starts over', async () => {
    const recorded = record(new XMLHttpRequest())
    const { xhr } = recorded
    xhr.open('GET', `${BASE}/delay/10`)
    xhr.send()
    const done = new Promise((resolve) => xhr.addEventListener('loadend', resolve))
    xhr.open('GET', `${BASE}/get?second=1`)
    xhr.send()
    await done
    expect(recorded.events.filter((event) => event === 'abort' || event === 'loadend')).toEqual(['loadend'])
    expect(echoOf(xhr)).toMatchObject({ args: { second: '1' } })
  })

  it('times out with timeout and loadend events', async () => {
    const { xhr, events } = await request((xhr) => {
      xhr.timeout = 200
      xhr.open('GET', `${BASE}/delay/10`)
      xhr.send()
    })
    expect(events.slice(-3)).toEqual(['rs4', 'timeout', 'loadend'])
    expect(xhr.status).toBe(0)
    expect(xhr.readyState).toBe(XMLHttpRequest.DONE)
  })

  it('applies a timeout set after send(), counted from send()', async () => {
    const { events } = await request((xhr) => {
      xhr.open('GET', `${BASE}/delay/10`)
      xhr.send()
      xhr.timeout = 100
    })
    expect(events.slice(-2)).toEqual(['timeout', 'loadend'])
  })

  it('reports a connection failure as an error', async () => {
    // Nothing listens on port 1.
    const { xhr, events } = await request((xhr) => {
      xhr.open('GET', 'http://127.0.0.1:1/')
      xhr.send()
    })
    expect(events.slice(-3)).toEqual(['rs4', 'error', 'loadend'])
    expect(xhr.status).toBe(0)
  })
})
