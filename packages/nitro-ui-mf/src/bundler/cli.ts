import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { startDevServer } from './devServer'
import { signBundle } from './sign'

const usage = [
  'Usage:',
  '  nitro-ui-mf sign <bundle> --private-key <key.pem> [--output <file>]',
  '  nitro-ui-mf start [--port <port>] [--private-key <key.pem>] [--release]',
].join('\n')

async function sign(input: string, privateKeyPath: string, output: string | undefined): Promise<void> {
  const inputPath = resolve(input)
  const outputPath = resolve(output ?? input)

  const bundle = Buffer.from(await Bun.file(inputPath).arrayBuffer())
  const privateKey = await Bun.file(resolve(privateKeyPath)).text()
  const signed = signBundle(bundle, privateKey)

  await Bun.write(outputPath, signed)
  console.log(`Signed ${outputPath}.`)
}

async function start(port: string, privateKeyPath: string | undefined, release: boolean): Promise<void> {
  const portNumber = Number(port)
  if (!Number.isInteger(portNumber) || portNumber <= 0) {
    throw new Error(`${port} is not a port number.`)
  }

  let privateKey: string | undefined
  if (privateKeyPath !== undefined) {
    privateKey = await Bun.file(resolve(privateKeyPath)).text()
  }

  startDevServer({ root: process.cwd(), port: portNumber, release: release, privateKey: privateKey })
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      'private-key': { type: 'string' },
      output: { type: 'string' },
      port: { type: 'string', default: '8082' },
      release: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  })

  if (values.help) {
    console.log(usage)
    return
  }

  const [command, input] = positionals
  const privateKeyPath = values['private-key']

  if (command === 'start') {
    await start(values.port, privateKeyPath, values.release)
    return
  }

  if (command !== 'sign' || input === undefined || privateKeyPath === undefined) {
    throw new Error('Pass a command and its arguments.')
  }

  await sign(input, privateKeyPath, values.output)
}

// Reports unknown options, missing files and unusable keys without a stack trace.
try {
  await main()
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`${message}\n${usage}`)
  process.exitCode = 1
}
