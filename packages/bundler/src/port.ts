import { createInterface } from 'node:readline/promises'
import { basename, join } from 'node:path'

function isAddressInUse(error: unknown): boolean {
  return error instanceof Error && (error as { code?: string }).code === 'EADDRINUSE'
}

async function isPortFree(port: number): Promise<boolean> {
  try {
    const probe = Bun.serve({ port, fetch: () => new Response(null, { status: 204 }) })
    await probe.stop(true)
    return true
  } catch (error) {
    if (isAddressInUse(error)) return false
    throw error
  }
}

function lsofField(output: string, field: string): string | undefined {
  return output.split('\n').find((line) => line.startsWith(field))?.slice(1)
}

async function describePort(port: number) {
  let output = ''
  let pid: string | undefined
  try {
    output = Bun.spawnSync(['lsof', '-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-Fpc'], {
      stdout: 'pipe', stderr: 'ignore',
    }).stdout?.toString() ?? ''
    pid = lsofField(output, 'p')
  } catch {
    // lsof is optional.
  }
  if (pid === undefined) {
    console.log(`\n› Port ${port} is already in use`)
    return
  }

  let cwd: string | undefined
  try {
    cwd = lsofField(Bun.spawnSync(['lsof', '-a', '-p', pid, '-d', 'cwd', '-Fn'], {
      stdout: 'pipe', stderr: 'ignore',
    }).stdout?.toString() ?? '', 'n')
  } catch {
    // Keep the pid when the working directory is unavailable.
  }

  let name = lsofField(output, 'c')
  if (cwd !== undefined) {
    const manifest = Bun.file(join(cwd, 'package.json'))
    if (await manifest.exists()) {
      try {
        const contents: unknown = await manifest.json()
        if (contents !== null && typeof contents === 'object' && 'name' in contents && typeof contents.name === 'string' && contents.name.length > 0) {
          name = contents.name
        }
      } catch {
        // Ignore a malformed package.json.
      }
    }
    name ??= basename(cwd)
  }

  const location = cwd === undefined ? `pid ${pid}` : `${cwd} (pid ${pid})`
  console.log(`\n› Port ${port} is running ${name ?? 'another process'} in another window`)
  console.log(`  ${location}`)
}

async function confirmNextPort(nextPort: number): Promise<boolean> {
  const readline = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = (await readline.question(`? Use port ${nextPort} instead? › (Y/n) `)).trim().toLowerCase()
    return answer === '' || answer === 'y' || answer === 'yes'
  } catch (error) {
    if (error instanceof Error && (error as { code?: string }).code === 'ABORT_ERR') {
      console.log()
      process.exit(130)
    }
    throw error
  } finally {
    readline.close()
  }
}

/** Returns the configured port when it is free, otherwise the first free port after it. */
export async function chooseDevServerPort(startPort: number): Promise<number> {
  if (await isPortFree(startPort)) return startPort

  let port = startPort
  while (true) {
    port += 1
    if (port >= startPort + 20) {
      console.error(`No free port found after ${startPort}. Set NITRO_DEV_SERVER_URL to a free port.`)
      process.exit(1)
    }
    if (await isPortFree(port)) break
  }

  await describePort(startPort)
  if (process.stdin.isTTY !== true) {
    console.error(`Port ${startPort} is in use. Stop the process using it or set NITRO_DEV_SERVER_URL to a free port.`)
    process.exit(1)
  }
  if ((await confirmNextPort(port)) === false) {
    console.error(`Dev server not started. Port ${startPort} is still in use.`)
    process.exit(1)
  }
  return port
}
