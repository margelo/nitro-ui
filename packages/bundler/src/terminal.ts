import { stdin } from 'node:process'
import { emitKeypressEvents, type Key } from 'node:readline'
import { buildIOS, lastIOSBuild } from './ios/build'
import { installIOS, openIOS } from './ios/open'

const devServerURL = 'http://localhost:8081'

export function startTerminal(entry: string, reload: () => void, close: () => Promise<void>) {
  const controller = new AbortController()
  let building = false

  function help() {
    console.log(`
                         __           _ __
   ________  ____ ______/ /_   ____  (_) /__________
  / ___/ _ \\/ __ \`/ ___/ __/  / __ \\/ / __/ ___/ __ \\
 / /  /  __/ /_/ / /__/ /_   / / / / / /_/ /  / /_/ /
/_/   \\___/\\__,_/\\___/\\__/  /_/ /_/_/\\__/_/   \\____/

  › React Nitro waiting on ${devServerURL}

  i        Build and open iOS
  shift+i  Open iOS without building
  r        Reload apps
  c        Clear terminal
  ?        Show help
  q        Quit (or Ctrl+C)
`)
  }

  // Quit stops the build and log readers, then restores terminal input.
  async function stop() {
    if (controller.signal.aborted === true) return
    controller.abort()
    stdin.off('keypress', onKey)
    if (stdin.isTTY === true) stdin.setRawMode(false)
    stdin.pause()
    await close()
    process.exit(0)
  }

  async function onKey(text: string, key: Key) {
    if (text === 'q' || (key.ctrl === true && key.name === 'c')) return stop()
    if (text === 'c') console.clear()
    if (text === '?' || text === 'c') return help()
    if (text === 'r') {
      reload()
      console.log('Reload requested.')
    }
    if (['i', 'I'].includes(text) === false || building === true) return
    building = true
    try {
      if (text === 'i') {
        const build = await buildIOS(entry, controller.signal)
        await installIOS(build, controller.signal)
        await openIOS(build, controller.signal)
      } else if (text === 'I') await openIOS(await lastIOSBuild(entry, controller.signal), controller.signal)
    } catch (error) {
      if (controller.signal.aborted === false) console.error(error)
    } finally {
      building = false
    }
  }

  if (stdin.isTTY === true) {
    emitKeypressEvents(stdin)
    stdin.setRawMode(true)
    stdin.on('keypress', onKey)
    stdin.resume()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  help()
}
