import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'

if (typeof document === 'undefined') GlobalRegistrator.register({ url: 'http://localhost:8081/' })
const { DevErrors, DevMenu } = await import('../src/web/dev')
const { details, isSymbolication, summary } = await import('../src/web/errorSheet')

const message = 'React Nitro Renderer Error: Error: Count hit four\n    at Counter (http://localhost:8081/app.js?platform=web:120:9)\n    at renderWithHooks (http://localhost:8081/app.js?platform=web:6432:19)'
const warning = 'Warning: Each child in a list should have a unique "key" prop.'

const symbolication = {
  message: 'React Nitro Renderer Error: Error: Count hit four\n    at Counter (src/Counter.tsx:8:26)\n    at renderWithHooks (react-dom/cjs/react-dom-client.development.js:8030:22)',
  frames: [
    { name: 'Counter', file: 'src/Counter.tsx', line: 8, column: 26, internal: false, editorLocation: 'counter-location' },
    { name: 'renderWithHooks', file: 'react-dom/cjs/react-dom-client.development.js', line: 8030, column: 22, internal: true, editorLocation: null },
  ],
  source: {
    fileName: 'src/Counter.tsx',
    line: 8,
    column: 26,
    firstLine: 7,
    code: 'const [count, setCount] = useState(0)\nif (count === 4) throw new Error("Count hit four")\nreturn (',
    editorLocation: 'counter-location',
    tokens: [
      [{ text: 'const', light: 0x8839ef, dark: 0xcba6f7 }, { text: ' [count, setCount] = useState(0)', light: 0x4c4f69, dark: 0xcdd6f4 }],
      [{ text: 'if (count === 4) throw new Error("Count hit four")', light: 0x4c4f69, dark: 0xcdd6f4 }],
      [{ text: 'return (', light: 0x8839ef, dark: 0xcba6f7 }],
    ],
  },
}

type Sent = { url: string; body: string }
let requests: Sent[] = []
let reply: (request: Sent) => Response | Promise<Response> = () => Response.json(symbolication)

function sheet(): HTMLElement | undefined {
  return document.querySelector<HTMLElement>('[role="dialog"]') ?? undefined
}

function badge(): HTMLElement | undefined {
  const node = document.querySelector<HTMLElement>('button[data-react-nitro-dev]')
  return node === null || node.style.display === 'none' ? undefined : node
}

function required<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error('Expected a value.')
  return value
}

async function until(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (condition()) return
    await Bun.sleep(1)
  }
  throw new Error('Timed out waiting for the error sheet.')
}

function button(label: string): HTMLButtonElement {
  const match = Array.from(required(sheet()).querySelectorAll('button')).find((node) => node.getAttribute('aria-label') === label || node.textContent === label)
  return required(match)
}

function press(key: string, shiftKey = false): void {
  const target = document.activeElement ?? required(sheet())
  target.dispatchEvent(new KeyboardEvent('keydown', { key: key, shiftKey: shiftKey, bubbles: true, cancelable: true }))
}

async function openSheet(): Promise<HTMLElement> {
  required(badge()).click()
  await until(() => sheet()?.textContent?.includes('Call Stack') === true)
  return required(sheet())
}

beforeEach(() => {
  requests = []
  reply = () => Response.json(symbolication)
  DevErrors.configure('http://localhost:8081')
  const fetch = async (...[input, init]: Parameters<typeof globalThis.fetch>) => {
    const request = { url: String(input), body: typeof init?.body === 'string' ? init.body : '' }
    requests.push(request)
    return reply(request)
  }
  spyOn(globalThis, 'fetch').mockImplementation(Object.assign(fetch, { preconnect: () => {} }))
})

afterEach(() => {
  DevMenu.hide()
  DevErrors.hideBuildError()
  DevErrors.hide()
  DevErrors.setOnReload(undefined)
  document.body.replaceChildren()
})

describe('the web error badge', () => {
  test('collects errors behind a badge instead of covering the app, as on native', () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    DevErrors.show(message, 'Console Error')
    DevErrors.show(warning, 'Console Warning')
    expect(sheet()).toBeUndefined()
    expect(document.activeElement).toBe(input)
    expect(badge()?.textContent).toBe('1 Error1 Warning')
    expect(badge()?.getAttribute('aria-label')).toBe('1 error, 1 warning')
    expect(requests.map((request) => request.url)).toEqual(['http://localhost:8081/symbolicate', 'http://localhost:8081/symbolicate'])
  })

  test('opens the sheet with the original source and call stack, and Escape returns to the badge', async () => {
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    expect(badge()).toBeUndefined()
    expect(opened.getAttribute('aria-label')).toBe('Console Error')
    expect(opened.contains(document.activeElement)).toBe(true)
    expect(opened.textContent).toContain('Counter.tsx')
    expect(opened.textContent).toContain('Line 8')
    expect(opened.textContent).not.toContain('app.js?platform=web')
    expect(opened.querySelector('[aria-current="true"]')?.textContent).toBe('8if (count === 4) throw new Error("Count hit four")')
    const framework = required(opened.querySelector('details'))
    expect(framework.open).toBe(false)
    expect(framework.querySelector('summary')?.textContent).toBe('Framework frames (1)')
    press('Escape')
    expect(sheet()).toBeUndefined()
    expect(document.activeElement).toBe(required(badge()))
  })

  test('opens the original location in the editor from the source and from app frames', async () => {
    DevErrors.show(message, 'Console Error')
    await openSheet()
    requests = []
    reply = () => new Response(null, { status: 204 })
    button('Open src/Counter.tsx, line 8 in editor').click()
    button('Open Counter at src/Counter.tsx:8:26 in editor').click()
    expect(requests).toEqual([
      { url: 'http://localhost:8081/open-in-editor', body: '{"location":"counter-location"}' },
      { url: 'http://localhost:8081/open-in-editor', body: '{"location":"counter-location"}' },
    ])
    expect(Array.from(required(sheet()).querySelectorAll('details button'))).toHaveLength(0)
  })
})

describe('the web error sheet', () => {
  test('counts a repeat in place and pages like native, stopping at the ends', async () => {
    let reloads = 0
    DevErrors.setOnReload(() => reloads++)
    DevErrors.show(message, 'Console Error')
    DevErrors.show(warning, 'Console Warning')
    required(badge()).click()
    expect(sheet()?.getAttribute('aria-label')).toBe('Console Warning')
    expect(sheet()?.textContent).toContain('2 of 2')
    expect(button('Next').disabled).toBe(true)
    button('Previous').click()
    expect(sheet()?.getAttribute('aria-label')).toBe('Console Error')
    expect(button('Previous').disabled).toBe(true)
    DevErrors.show(warning, 'Console Warning')
    expect(sheet()?.getAttribute('aria-label')).toBe('Console Warning')
    expect(sheet()?.textContent).toContain('2 of 2')
    expect(sheet()?.textContent).toContain('×2')
    button('Reload').click()
    expect(reloads).toBe(1)
    button('Delete').click()
    expect(sheet()?.getAttribute('aria-label')).toBe('Console Error')
    expect(sheet()?.textContent).not.toContain('of 2')
    button('Hide').click()
    expect(sheet()).toBeUndefined()
    expect(badge()?.textContent).toBe('1 Error')
    DevErrors.hide()
    expect(badge()).toBeUndefined()
  })

  test('keeps the reader’s place, open sections and focus when the shown report updates', async () => {
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    required(opened.querySelector('details')).open = true
    button('Copy').focus()
    DevErrors.show(message, 'Console Error')
    expect(sheet()).toBe(opened)
    expect(opened.textContent).toContain('×2')
    expect(opened.querySelector('details')?.open).toBe(true)
    expect(document.activeElement?.textContent).toBe('Copy')
  })

  test('keeps Tab inside the sheet', async () => {
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    const focusable = Array.from(opened.querySelectorAll<HTMLElement>('button:not([disabled]),summary'))
    required(focusable.at(-1)).focus()
    press('Tab')
    expect(document.activeElement).toBe(required(focusable[0]))
    press('Tab', true)
    expect(document.activeElement).toBe(required(focusable.at(-1)))
  })

  test('shows a build error at once above everything until the next successful build', async () => {
    DevErrors.show(message, 'Console Error')
    const buildMessage = '[PARSE_ERROR] Expected `,` or `)` but found `return`\n    at compile (nitro:///0d6f.js:1:1)'
    reply = () => Response.json({ ...symbolication, message: buildMessage.replace('nitro:///0d6f.js:1:1', 'src/Counter.tsx:8:3'), frames: [{ ...symbolication.frames[0], name: 'compile' }] })
    DevErrors.showBuildError('Syntax Error', buildMessage)
    await until(() => sheet()?.textContent?.includes('Call Stack') === true)
    expect(badge()).toBeUndefined()
    expect(sheet()?.getAttribute('aria-label')).toBe('Syntax Error')
    expect(sheet()?.textContent).toContain('[PARSE_ERROR] Expected `,` or `)` but found `return`')
    expect(Array.from(required(sheet()).querySelectorAll('[data-action]'), (node) => node.textContent)).toEqual(['Copy'])
    press('Escape')
    expect(sheet()?.getAttribute('aria-label')).toBe('Syntax Error')
    DevErrors.hideBuildError()
    expect(sheet()).toBeUndefined()
    expect(badge()?.textContent).toBe('1 Error')
  })

  test('ignores replies for reports that were deleted or replaced', async () => {
    const pending: (() => void)[] = []
    reply = (request) => new Promise((resolve) => pending.push(() => resolve(Response.json({ message: request.body, frames: [], source: null }))))
    DevErrors.showBuildError('Syntax Error', 'first\n    at compile (nitro:///a.js:1:1)')
    DevErrors.showBuildError('Syntax Error', 'second\n    at compile (nitro:///b.js:1:1)')
    DevErrors.show(message, 'Console Error')
    DevErrors.hide()
    for (const resolve of pending) resolve()
    await until(() => sheet()?.textContent?.includes('No call stack available.') === true)
    expect(sheet()?.textContent).toContain('second')
    expect(sheet()?.textContent).not.toContain('first')
    expect(sheet()?.textContent).not.toContain('Count hit four')
    DevErrors.hideBuildError()
    expect(sheet()).toBeUndefined()
    expect(badge()).toBeUndefined()
  })

  test('renders again only for a reply to the report on screen', async () => {
    const pending = new Map<string, () => void>()
    reply = (request) => new Promise((resolve) => pending.set(request.body, () => resolve(Response.json({ ...symbolication, message: request.body }))))
    DevErrors.show('First failure\n    at a (nitro:///a.js:1:1)', 'Console Error')
    DevErrors.show(message, 'Console Error')
    required(badge()).click()
    const content = required(sheet()).firstElementChild
    required(pending.get('First failure\n    at a (nitro:///a.js:1:1)'))()
    await Bun.sleep(0)
    await Bun.sleep(0)
    expect(required(sheet()).firstElementChild).toBe(content)
    required(pending.get(message))()
    await until(() => sheet()?.textContent?.includes('Call Stack') === true)
    expect(required(sheet()).firstElementChild).not.toBe(content)
  })

  test('keeps the newest 100 reports', () => {
    for (let index = 0; index < 105; index++) DevErrors.show(`Failure ${index}`, 'Console Error')
    expect(badge()?.textContent).toBe('100 Errors')
    required(badge()).click()
    expect(sheet()?.textContent).toContain('100 of 100')
    expect(sheet()?.textContent).toContain('Failure 104')
  })

  test('returns focus to the app after a build error is fixed', () => {
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    DevErrors.showBuildError('Syntax Error', 'Unexpected token')
    expect(required(sheet()).contains(document.activeElement)).toBe(true)
    DevErrors.hideBuildError()
    expect(document.activeElement).toBe(input)
  })

  test('keeps focus and keys while the app moves focus behind it', async () => {
    const input = document.createElement('input')
    document.body.append(input)
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    input.focus()
    expect(opened.contains(document.activeElement)).toBe(true)
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    expect(sheet()).toBeUndefined()
  })

  test('returns focus to the same frame when frames share a label', async () => {
    const walk = { name: 'walk', file: 'src/tree.ts', line: 3, column: 5, internal: false, editorLocation: 'walk' }
    reply = () => Response.json({ ...symbolication, frames: [walk, walk, walk] })
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    const frames = Array.from(opened.querySelectorAll<HTMLElement>('button[aria-label="Open walk at src/tree.ts:3:5 in editor"]'))
    expect(frames).toHaveLength(3)
    required(frames[2]).focus()
    DevErrors.show(message, 'Console Error')
    const again = Array.from(opened.querySelectorAll<HTMLElement>('button[aria-label="Open walk at src/tree.ts:3:5 in editor"]'))
    expect(document.activeElement).toBe(required(again[2]))
  })

  test('keeps Escape from the app behind the sheet', async () => {
    let appEscapes = 0
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') appEscapes++
    }
    document.addEventListener('keydown', onKey)
    DevErrors.show(message, 'Console Error')
    await openSheet()
    press('Escape')
    document.removeEventListener('keydown', onKey)
    expect(sheet()).toBeUndefined()
    expect(appEscapes).toBe(0)
  })

  test('lets the dev menu take keys and focus over the sheet, then returns focus', async () => {
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    button('Copy').focus()
    DevMenu.toggle()
    const menu = required(document.querySelector<HTMLElement>('[aria-label="Developer menu"]'))
    expect(document.activeElement?.textContent).toBe('Reload')
    expect(menu.contains(document.activeElement)).toBe(true)
    press('Escape')
    expect(document.querySelector('[aria-label="Developer menu"]')).toBeNull()
    expect(sheet()).toBe(opened)
    expect(document.activeElement?.textContent).toBe('Copy')
  })

  test('stops handling keys once something else removes the sheet', async () => {
    DevErrors.show(message, 'Console Error')
    const opened = await openSheet()
    opened.remove()
    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  test('shows the focused paging button after moving to another report', () => {
    const scrolled: string[] = []
    const scrollIntoView = spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (this: HTMLElement) {
      scrolled.push(this.textContent ?? '')
    })
    DevErrors.show('First failure', 'Console Error')
    DevErrors.show('Second failure', 'Console Error')
    DevErrors.show('Third failure', 'Console Error')
    required(badge()).click()
    button('Previous').focus()
    button('Previous').click()
    scrollIntoView.mockRestore()
    expect(sheet()?.textContent).toContain('2 of 3')
    expect(document.activeElement?.textContent).toBe('Previous')
    expect(scrolled).toEqual(['Previous'])
  })

  test('keeps the raw message when the dev server cannot map it', async () => {
    let failed = () => {}
    const replied = new Promise<void>((resolve) => {
      failed = resolve
    })
    reply = () => {
      failed()
      return new Response('Internal error', { status: 500 })
    }
    DevErrors.show(message, 'Console Error')
    required(badge()).click()
    await replied
    await Bun.sleep(0)
    expect(sheet()?.textContent).toContain('at Counter (http://localhost:8081/app.js?platform=web:120:9)')
    expect(sheet()?.textContent).not.toContain('Call Stack')
  })
})

describe('messages', () => {
  test('accepts the dev server format and rejects malformed replies', () => {
    expect(isSymbolication(symbolication)).toBe(true)
    expect(isSymbolication({ ...symbolication, source: null })).toBe(true)
    expect(isSymbolication({ message: 'x', source: null })).toBe(false)
    expect(isSymbolication({ ...symbolication, frames: [{ name: 'Counter' }] })).toBe(false)
    expect(isSymbolication({ ...symbolication, source: { ...symbolication.source, tokens: [[{ text: 'x', light: '#fff', dark: 0 }]] } })).toBe(false)
  })

  test('summarise without the stack in V8, Safari and Firefox formats', () => {
    expect(summary(message)).toBe('React Nitro Renderer Error: Error: Count hit four')
    expect(summary('TypeError: x is undefined\nCounter@http://localhost:8081/app.js:1:2\nglobal code@http://localhost:8081/app.js:9:1')).toBe('TypeError: x is undefined')
    expect(summary('First line\n  Second line\n    at frame (file.js:1:1)')).toBe('First line\n  Second line')
  })

  test('keep text after the stack that is not a frame, such as the component stack', () => {
    expect(details(`${message}\n{"componentStack":"\\n    in Counter"}`)).toBe('{"componentStack":"\\n    in Counter"}')
    expect(details(message)).toBe('')
  })
})
