import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { signBundle } from './sign'

const usage = 'Usage: nitro-ui-mf sign <bundle> --private-key <key.pem> [--output <file>]'

async function sign(input: string, privateKeyPath: string, output: string | undefined): Promise<void> {
  const inputPath = resolve(input)
  const outputPath = resolve(output ?? input)

  const bundle = Buffer.from(await Bun.file(inputPath).arrayBuffer())
  const privateKey = await Bun.file(resolve(privateKeyPath)).text()
  const signed = signBundle(bundle, privateKey)

  await Bun.write(outputPath, signed)
  console.log(`Signed ${outputPath}.`)
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    args: process.argv.slice(2),
    allowPositionals: true,
    options: {
      'private-key': { type: 'string' },
      output: { type: 'string' },
      help: { type: 'boolean', default: false },
    },
  })

  if (values.help) {
    console.log(usage)
    return
  }

  const [command, input] = positionals
  const privateKeyPath = values['private-key']

  if (command !== 'sign' || input === undefined || privateKeyPath === undefined) {
    throw new Error('Pass a bundle and its private key.')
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
