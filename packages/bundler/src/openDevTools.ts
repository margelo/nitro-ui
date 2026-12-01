import { devToolsPath } from 'react-nitro-devtools/protocol'
import { devServerURL } from './config'

const url = `${devServerURL}${devToolsPath}/`

async function succeeds(command: string[]) {
  try {
    const child = Bun.spawn(command, { stdout: 'ignore', stderr: 'ignore' })
    return (await child.exited) === 0
  } catch {
    return false
  }
}

// Switches to a Chrome tab that already shows DevTools instead of opening another one. macOS asks
// once before the terminal may control Chrome; without that permission, a new tab opens instead.
async function focusChromeTab() {
  // Telling Chrome anything would launch it, so check that it is running first.
  if ((await succeeds(['pgrep', '-x', 'Google Chrome'])) === false) return false
  const script = `
tell application "Google Chrome"
  repeat with chromeWindow in windows
    set tabIndex to 0
    repeat with chromeTab in tabs of chromeWindow
      set tabIndex to tabIndex + 1
      if URL of chromeTab starts with "${url}" then
        set active tab index of chromeWindow to tabIndex
        set index of chromeWindow to 1
        activate
        return "found"
      end if
    end repeat
  end repeat
end tell
return "missing"`
  try {
    const child = Bun.spawn(['osascript', '-e', script], { stdout: 'pipe', stderr: 'ignore' })
    // The permission prompt can wait forever.
    const timer = setTimeout(() => child.kill(), 10_000)
    const output = await new Response(child.stdout).text()
    clearTimeout(timer)
    return (await child.exited) === 0 && output.trim() === 'found'
  } catch {
    return false
  }
}

/** Opens the DevTools dashboard in the default browser. */
export async function openDevTools() {
  let opened: boolean
  if (process.platform === 'darwin') opened = (await focusChromeTab()) || (await succeeds(['open', url]))
  else if (process.platform === 'win32') opened = await succeeds(['cmd', '/c', 'start', '', url])
  else opened = await succeeds(['xdg-open', url])
  console.log(opened === true ? `Opened DevTools at ${url}` : `Open DevTools at ${url}`)
}
