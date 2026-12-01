import { spawn } from 'bun'

/** Opens {@linkcode url} in the default browser. */
export async function openWeb(url: string, signal?: AbortSignal): Promise<void> {
  let command: string[]
  if (process.platform === 'darwin') command = ['open', url]
  else if (process.platform === 'win32') command = ['cmd', '/c', 'start', '', url]
  else command = ['xdg-open', url]
  const child = spawn(command, { stdout: 'ignore', stderr: 'inherit', signal: signal })
  const status = await child.exited
  if (status !== 0 && signal?.aborted !== true) throw new Error(`Could not open ${url} in a browser.`)
}
