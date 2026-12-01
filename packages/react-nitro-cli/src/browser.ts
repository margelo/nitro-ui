import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const candidates: Record<string, string[]> = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ],
  linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'],
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ],
}

/** Finds a Chromium-based browser, preferring `CHROME_PATH`. */
export function findChrome(): string {
  const configured = process.env.CHROME_PATH
  if (configured !== undefined && configured !== '') return configured
  for (const candidate of candidates[process.platform] ?? []) {
    if (candidate.includes('/') || candidate.includes('\\')) {
      if (existsSync(candidate)) return candidate
    } else {
      const found = Bun.which(candidate)
      if (found !== null) return found
    }
  }
  throw new Error('No Chrome or Chromium was found. Install Chrome or set CHROME_PATH.')
}

/** A headless browser showing one page, with its own temporary profile. */
export interface HeadlessBrowser {
  close(): Promise<void>
}

export async function openHeadless(url: string, headed = process.env.REACT_NITRO_HEADED === '1'): Promise<HeadlessBrowser> {
  const profile = await mkdtemp(join(tmpdir(), 'react-nitro-chrome-'))
  const flags = ['--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${profile}`]
  if (headed === false) flags.push('--headless=new', '--disable-gpu', '--window-size=430,932')
  // Chrome refuses to start its sandbox as root, which is common in Linux containers and CI.
  if (process.platform === 'linux' && process.getuid?.() === 0) flags.push('--no-sandbox')
  const child = Bun.spawn([findChrome(), ...flags, url], { stdin: 'ignore', stdout: 'ignore', stderr: 'pipe' })
  child.exited.then(async (status) => {
    if (status === 0 || child.killed) return
    const output = await new Response(child.stderr).text()
    console.error(`Chrome exited with status ${status}.\n${output.trim()}`)
  }, () => {})
  return {
    async close() {
      child.kill()
      await child.exited
      await rm(profile, { recursive: true, force: true })
    },
  }
}
